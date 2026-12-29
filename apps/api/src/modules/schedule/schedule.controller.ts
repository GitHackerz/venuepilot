import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequirePermissions } from "../auth/permissions.decorator";
import { PermissionsGuard } from "../auth/permissions.guard";
import { SameOriginGuard } from "../auth/same-origin.guard";
import { SessionGuard, type StaffRequest } from "../auth/session.guard";
import { StaffScheduleQueryDto } from "../staff-operations/staff-operations.dto";
import {
  GenerateSlotsDto,
  ScheduleDateDto,
  SetDayAvailabilityDto,
  SetSlotAvailabilityDto,
  UpdateSlotTimeDto,
} from "./schedule.dto";
import { ScheduleService } from "./schedule.service";

@ApiTags("staff schedule")
@Controller("staff/schedule")
@UseGuards(SameOriginGuard, SessionGuard, PermissionsGuard)
@RequirePermissions("schedule:write")
export class ScheduleController {
  constructor(private readonly schedule: ScheduleService) {}

  @Get()
  @RequirePermissions("schedule:read")
  @ApiOperation({ summary: "Read one operational day grouped by room" })
  list(@Query() query: StaffScheduleQueryDto) {
    return this.schedule.list(query.date, query.roomId);
  }

  @Get("impact")
  @RequirePermissions("schedule:read")
  @ApiOperation({ summary: "Preview a day operation's scope and protected booking history" })
  impact(@Query() query: StaffScheduleQueryDto) {
    return this.schedule.impact(query.date, query.roomId);
  }

  @Post("slots/generate")
  @ApiOperation({ summary: "Generate fixed 90-minute slots over an inclusive date range" })
  generate(@Body() body: GenerateSlotsDto, @Req() request: StaffRequest) {
    return this.schedule.generate(body, request.staffUser.id, this.requestId(request));
  }

  @Patch("slots/:slotId/availability")
  @ApiOperation({ summary: "Enable or disable one unowned slot" })
  setSlotAvailability(
    @Param("slotId") slotId: string,
    @Body() body: SetSlotAvailabilityDto,
    @Req() request: StaffRequest
  ) {
    return this.schedule.setSlotAvailability(
      slotId,
      body.available,
      request.staffUser.id,
      this.requestId(request)
    );
  }

  @Patch("slots/:slotId/time")
  @ApiOperation({ summary: "Edit one unowned slot's local date and time" })
  updateSlotTime(
    @Param("slotId") slotId: string,
    @Body() body: UpdateSlotTimeDto,
    @Req() request: StaffRequest
  ) {
    return this.schedule.updateSlotTime(
      slotId,
      body,
      request.staffUser.id,
      this.requestId(request)
    );
  }

  @Patch("rooms/:roomId/day/availability")
  @ApiOperation({ summary: "Enable or disable open slots for one business day" })
  setDayAvailability(
    @Param("roomId") roomId: string,
    @Body() body: SetDayAvailabilityDto,
    @Req() request: StaffRequest
  ) {
    return this.schedule.setDayAvailability(
      roomId,
      body.date,
      body.available,
      request.staffUser.id,
      this.requestId(request)
    );
  }

  @Delete("slots/:slotId")
  @ApiOperation({ summary: "Delete one slot only when it has no booking history" })
  deleteSlot(@Param("slotId") slotId: string, @Req() request: StaffRequest) {
    return this.schedule.deleteSlot(slotId, request.staffUser.id, this.requestId(request));
  }

  @Delete("rooms/:roomId/day")
  @ApiOperation({ summary: "Clear unreferenced slots for one business day" })
  clearDay(
    @Param("roomId") roomId: string,
    @Body() body: ScheduleDateDto,
    @Req() request: StaffRequest
  ) {
    return this.schedule.clearRoom(
      roomId,
      body.date,
      request.staffUser.id,
      this.requestId(request)
    );
  }

  @Delete("rooms/:roomId/slots")
  @ApiOperation({ summary: "Clear every unreferenced slot for a room" })
  clearRoom(@Param("roomId") roomId: string, @Req() request: StaffRequest) {
    return this.schedule.clearRoom(roomId, null, request.staffUser.id, this.requestId(request));
  }

  private requestId(request: StaffRequest): string | null {
    return String(request.res?.locals.requestId ?? "") || null;
  }
}
