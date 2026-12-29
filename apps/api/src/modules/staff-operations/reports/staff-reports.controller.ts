import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequirePermissions } from "../../auth/permissions.decorator";
import { PermissionsGuard } from "../../auth/permissions.guard";
import { SameOriginGuard } from "../../auth/same-origin.guard";
import { SessionGuard } from "../../auth/session.guard";
import { ReportsQueryDto } from "../staff-operations.dto";
import { StaffReportsService } from "./staff-reports.service";

@ApiTags("staff reports")
@Controller("staff/reports")
@UseGuards(SameOriginGuard, SessionGuard, PermissionsGuard)
export class StaffReportsController {
  constructor(private readonly reports: StaffReportsService) {}

  @Get("operations")
  @RequirePermissions("reports:read")
  @ApiOperation({ summary: "Aggregate canonical bookings, snapshots, slots and leads" })
  operations(@Query() query: ReportsQueryDto) {
    return this.reports.operations(query);
  }
}
