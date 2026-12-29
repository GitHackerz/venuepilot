import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import { ApiHeader, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import { RequirePermissions } from "../auth/permissions.decorator";
import { PermissionsGuard } from "../auth/permissions.guard";
import { SameOriginGuard } from "../auth/same-origin.guard";
import { SessionGuard, type StaffRequest } from "../auth/session.guard";
import {
  CreateStaffNoteDto,
  StaffBookingsQueryDto,
} from "../staff-operations/staff-operations.dto";
import { CreateBookingDto, TransitionBookingDto } from "./bookings.dto";
import { BookingsService } from "./bookings.service";
import { StaffBookingsService } from "./staff-bookings.service";

@ApiTags("staff bookings")
@Controller("staff/bookings")
@UseGuards(SameOriginGuard, SessionGuard, PermissionsGuard)
export class StaffBookingsController {
  constructor(
    private readonly bookingsService: BookingsService,
    private readonly staffBookings: StaffBookingsService
  ) {}

  @Get()
  @RequirePermissions("booking:read")
  @ApiOperation({ summary: "List canonical bookings with operational filters" })
  list(@Query() query: StaffBookingsQueryDto) {
    return this.staffBookings.list(query);
  }

  @Get("export.csv")
  @RequirePermissions("booking:export")
  @ApiOperation({ summary: "Export filtered canonical booking snapshots as CSV" })
  async export(
    @Query() query: StaffBookingsQueryDto,
    @Req() request: StaffRequest,
    @Res({ passthrough: true }) response: Response
  ) {
    const csv = await this.staffBookings.exportCsv(
      query,
      request.staffUser.id,
      this.requestId(request)
    );
    response.type("text/csv; charset=utf-8");
    response.setHeader("Content-Disposition", 'attachment; filename="the-room-bookings.csv"');
    response.setHeader("Cache-Control", "private, no-store");
    return `\uFEFF${csv}`;
  }

  @Get(":reference")
  @RequirePermissions("booking:read")
  @ApiOperation({ summary: "Get one booking with immutable price, notes and history" })
  detail(@Param("reference") reference: string) {
    return this.staffBookings.detail(reference);
  }

  @Post()
  @RequirePermissions("booking:write")
  @ApiHeader({ name: "Idempotency-Key", required: true })
  @ApiOperation({ summary: "Create a manual booking under the same legacy business rules" })
  create(
    @Body() body: CreateBookingDto,
    @Headers("idempotency-key") idempotencyKey: string,
    @Req() request: StaffRequest
  ) {
    return this.bookingsService.create(body, idempotencyKey, {
      sourceChannel: "STAFF",
      actorId: request.staffUser.id,
      requestId: String(request.res?.locals.requestId ?? "") || null,
    });
  }

  @Patch(":reference/status")
  @RequirePermissions("booking:write")
  @ApiOperation({ summary: "Transition a booking through an allowed state" })
  transition(
    @Param("reference") reference: string,
    @Body() body: TransitionBookingDto,
    @Req() request: StaffRequest
  ) {
    return this.bookingsService.transition(
      reference,
      body,
      request.staffUser.id,
      String(request.res?.locals.requestId ?? "") || null
    );
  }

  @Post(":reference/notes")
  @RequirePermissions("booking:write")
  @ApiOperation({ summary: "Add an internal operational note to a booking" })
  addNote(
    @Param("reference") reference: string,
    @Body() body: CreateStaffNoteDto,
    @Req() request: StaffRequest
  ) {
    return this.staffBookings.addNote(
      reference,
      body,
      request.staffUser.id,
      this.requestId(request)
    );
  }

  private requestId(request: StaffRequest): string | null {
    return String(request.res?.locals.requestId ?? "") || null;
  }
}
