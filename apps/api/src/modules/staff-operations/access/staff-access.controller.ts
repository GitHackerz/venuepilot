import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequirePermissions } from "../../auth/permissions.decorator";
import { PermissionsGuard } from "../../auth/permissions.guard";
import { SameOriginGuard } from "../../auth/same-origin.guard";
import { SessionGuard, type StaffRequest } from "../../auth/session.guard";
import {
  CreateStaffUserDto,
  StaffUsersQueryDto,
  UpdateStaffUserDto,
} from "../staff-operations.dto";
import { StaffAccessService } from "./staff-access.service";

@ApiTags("staff access")
@Controller("staff")
@UseGuards(SameOriginGuard, SessionGuard, PermissionsGuard)
export class StaffAccessController {
  constructor(private readonly access: StaffAccessService) {}

  @Get("users")
  @RequirePermissions("staff:read")
  list(@Query() query: StaffUsersQueryDto) {
    return this.access.list(query);
  }

  @Get("roles")
  @RequirePermissions("staff:read")
  roles() {
    return this.access.roles();
  }

  @Post("users")
  @RequirePermissions("staff:write")
  @ApiOperation({ summary: "Create an inactive-password staff account and send recovery intent" })
  create(@Body() body: CreateStaffUserDto, @Req() request: StaffRequest) {
    return this.access.create(body, request.staffUser.id, requestId(request));
  }

  @Patch("users/:id")
  @RequirePermissions("staff:write")
  update(@Param("id") id: string, @Body() body: UpdateStaffUserDto, @Req() request: StaffRequest) {
    return this.access.update(id, body, request.staffUser.id, requestId(request));
  }

  @Post("users/:id/password-reset")
  @RequirePermissions("staff:write")
  requestReset(@Param("id") id: string, @Req() request: StaffRequest) {
    return this.access.requestReset(id, request.staffUser.id, requestId(request));
  }
}

function requestId(request: StaffRequest): string | null {
  return String(request.res?.locals.requestId ?? "") || null;
}
