import { Body, Controller, Get, Patch, Query, Req, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { RequirePermissions } from "../../auth/permissions.decorator";
import { PermissionsGuard } from "../../auth/permissions.guard";
import { SameOriginGuard } from "../../auth/same-origin.guard";
import { SessionGuard, type StaffRequest } from "../../auth/session.guard";
import { AuditQueryDto, UpdateVenueSettingsDto } from "../staff-operations.dto";
import { StaffAdministrationService } from "./staff-administration.service";

@ApiTags("staff administration")
@Controller("staff")
@UseGuards(SameOriginGuard, SessionGuard, PermissionsGuard)
export class StaffAdministrationController {
  constructor(private readonly administration: StaffAdministrationService) {}

  @Get("integrations")
  @RequirePermissions("integrations:read")
  integrations() {
    return this.administration.integrations();
  }

  @Get("audit")
  @RequirePermissions("audit:read")
  audit(@Query() query: AuditQueryDto) {
    return this.administration.audit(query);
  }

  @Get("settings/venue")
  @RequirePermissions("settings:read")
  venue() {
    return this.administration.venue();
  }

  @Patch("settings/venue")
  @RequirePermissions("settings:write")
  updateVenue(@Body() body: UpdateVenueSettingsDto, @Req() request: StaffRequest) {
    return this.administration.updateVenue(
      body,
      request.staffUser.id,
      String(request.res?.locals.requestId ?? "") || null
    );
  }
}
