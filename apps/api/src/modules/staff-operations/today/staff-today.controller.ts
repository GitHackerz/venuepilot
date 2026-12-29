import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequirePermissions } from "../../auth/permissions.decorator";
import { PermissionsGuard } from "../../auth/permissions.guard";
import { SameOriginGuard } from "../../auth/same-origin.guard";
import { SessionGuard } from "../../auth/session.guard";
import { StaffTodayQueryDto } from "../staff-operations.dto";
import { StaffTodayService } from "./staff-today.service";

@ApiTags("staff dashboard")
@Controller("staff/dashboard")
@UseGuards(SameOriginGuard, SessionGuard, PermissionsGuard)
export class StaffTodayController {
  constructor(private readonly today: StaffTodayService) {}

  @Get("today")
  @RequirePermissions("dashboard:read")
  @ApiOperation({ summary: "Get the redacted Africa/Tunis operational day" })
  get(@Query() query: StaffTodayQueryDto) {
    return this.today.get(query.date);
  }
}
