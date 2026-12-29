import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { RequirePermissions } from "../../auth/permissions.decorator";
import { PermissionsGuard } from "../../auth/permissions.guard";
import { SameOriginGuard } from "../../auth/same-origin.guard";
import { SessionGuard, type StaffRequest } from "../../auth/session.guard";
import { CreateStaffNoteDto, StaffCustomersQueryDto } from "../staff-operations.dto";
import { StaffCustomersService } from "./staff-customers.service";

@ApiTags("staff customers")
@Controller("staff/customers")
@UseGuards(SameOriginGuard, SessionGuard, PermissionsGuard)
export class StaffCustomersController {
  constructor(private readonly customers: StaffCustomersService) {}

  @Get()
  @RequirePermissions("customer:read")
  list(@Query() query: StaffCustomersQueryDto) {
    return this.customers.list(query);
  }

  @Get(":id")
  @RequirePermissions("customer:read")
  detail(@Param("id") id: string) {
    return this.customers.detail(id);
  }

  @Post(":id/notes")
  @RequirePermissions("customer:write")
  addNote(@Param("id") id: string, @Body() body: CreateStaffNoteDto, @Req() request: StaffRequest) {
    return this.customers.addNote(
      id,
      body,
      request.staffUser.id,
      String(request.res?.locals.requestId ?? "") || null
    );
  }
}
