import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { RequirePermissions } from "../../auth/permissions.decorator";
import { PermissionsGuard } from "../../auth/permissions.guard";
import { SameOriginGuard } from "../../auth/same-origin.guard";
import { SessionGuard, type StaffRequest } from "../../auth/session.guard";
import {
  CreateStaffNoteDto,
  StaffTeamBuildingQueryDto,
  UpdateStaffTeamBuildingDto,
} from "../staff-operations.dto";
import { StaffTeamBuildingService } from "./staff-team-building.service";

@ApiTags("staff team building")
@Controller("staff/team-building")
@UseGuards(SameOriginGuard, SessionGuard, PermissionsGuard)
export class StaffTeamBuildingController {
  constructor(private readonly leads: StaffTeamBuildingService) {}

  @Get()
  @RequirePermissions("team-building:read")
  list(@Query() query: StaffTeamBuildingQueryDto) {
    return this.leads.list(query);
  }

  @Get(":id")
  @RequirePermissions("team-building:read")
  detail(@Param("id") id: string) {
    return this.leads.detail(id);
  }

  @Patch(":id")
  @RequirePermissions("team-building:write")
  update(
    @Param("id") id: string,
    @Body() body: UpdateStaffTeamBuildingDto,
    @Req() request: StaffRequest
  ) {
    return this.leads.update(id, body, request.staffUser.id, requestId(request));
  }

  @Post(":id/notes")
  @RequirePermissions("team-building:write")
  addNote(@Param("id") id: string, @Body() body: CreateStaffNoteDto, @Req() request: StaffRequest) {
    return this.leads.addNote(id, body, request.staffUser.id, requestId(request));
  }
}

function requestId(request: StaffRequest): string | null {
  return String(request.res?.locals.requestId ?? "") || null;
}
