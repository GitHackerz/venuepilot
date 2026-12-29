import { Body, Controller, Get, Post, Req, UseGuards } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequirePermissions } from "../../auth/permissions.decorator";
import { PermissionsGuard } from "../../auth/permissions.guard";
import { SameOriginGuard } from "../../auth/same-origin.guard";
import { SessionGuard, type StaffRequest } from "../../auth/session.guard";
import { CreatePriceVersionDto } from "../staff-operations.dto";
import { StaffPricingService } from "./staff-pricing.service";

@ApiTags("staff pricing")
@Controller("staff/pricing")
@UseGuards(SameOriginGuard, SessionGuard, PermissionsGuard)
export class StaffPricingController {
  constructor(private readonly pricing: StaffPricingService) {}

  @Get()
  @RequirePermissions("pricing:read")
  get() {
    return this.pricing.get();
  }

  @Post("versions")
  @RequirePermissions("pricing:write")
  @ApiOperation({
    summary: "Create a future-effective amount version without changing tier boundaries",
  })
  createVersion(@Body() body: CreatePriceVersionDto, @Req() request: StaffRequest) {
    return this.pricing.createVersion(
      body,
      request.staffUser.id,
      String(request.res?.locals.requestId ?? "") || null
    );
  }
}
