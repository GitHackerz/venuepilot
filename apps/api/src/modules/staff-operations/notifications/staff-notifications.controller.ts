import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { RequirePermissions } from "../../auth/permissions.decorator";
import { PermissionsGuard } from "../../auth/permissions.guard";
import { SameOriginGuard } from "../../auth/same-origin.guard";
import { SessionGuard, type StaffRequest } from "../../auth/session.guard";
import {
  CreatePushSubscriptionDto,
  StaffNotificationsQueryDto,
  UpdateNotificationPreferencesDto,
} from "../staff-operations.dto";
import { StaffNotificationsService } from "./staff-notifications.service";

@ApiTags("staff notifications")
@Controller("staff/notifications")
@UseGuards(SameOriginGuard, SessionGuard, PermissionsGuard)
export class StaffNotificationsController {
  constructor(private readonly notifications: StaffNotificationsService) {}

  @Get()
  @RequirePermissions("notifications:read")
  list(@Query() query: StaffNotificationsQueryDto, @Req() request: StaffRequest) {
    return this.notifications.list(request.staffUser.id, query);
  }

  @Post("read-all")
  @RequirePermissions("notifications:write")
  markAllRead(@Req() request: StaffRequest) {
    return this.notifications.markAllRead(request.staffUser.id);
  }

  @Get("preferences")
  @RequirePermissions("notifications:read")
  preferences(@Req() request: StaffRequest) {
    return this.notifications.preferences(request.staffUser.id);
  }

  @Put("preferences")
  @RequirePermissions("notifications:write")
  updatePreferences(@Body() body: UpdateNotificationPreferencesDto, @Req() request: StaffRequest) {
    return this.notifications.updatePreferences(request.staffUser.id, body);
  }

  @Get("push-subscriptions")
  @RequirePermissions("notifications:read")
  subscriptions(@Req() request: StaffRequest) {
    return this.notifications.subscriptions(request.staffUser.id);
  }

  @Post("push-subscriptions")
  @RequirePermissions("notifications:write")
  subscribe(@Body() body: CreatePushSubscriptionDto, @Req() request: StaffRequest) {
    return this.notifications.subscribe(request.staffUser.id, body, request.header("user-agent"));
  }

  @Delete("push-subscriptions/:id")
  @RequirePermissions("notifications:write")
  unsubscribe(@Param("id") id: string, @Req() request: StaffRequest) {
    return this.notifications.unsubscribe(request.staffUser.id, id);
  }

  @Patch(":id/read")
  @RequirePermissions("notifications:write")
  markRead(@Param("id") id: string, @Req() request: StaffRequest) {
    return this.notifications.markRead(request.staffUser.id, id);
  }
}
