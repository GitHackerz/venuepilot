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
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequirePermissions } from "../../auth/permissions.decorator";
import { PermissionsGuard } from "../../auth/permissions.guard";
import { SameOriginGuard } from "../../auth/same-origin.guard";
import { SessionGuard, type StaffRequest } from "../../auth/session.guard";
import type { UploadedMediaFile } from "../media/local-media-storage.service";
import {
  CreateStaffMediaDto,
  StaffRoomsQueryDto,
  UpdateStaffMediaDto,
  UpdateStaffRoomContentDto,
  UploadStaffMediaDto,
} from "../staff-operations.dto";
import { StaffRoomsService } from "./staff-rooms.service";

@ApiTags("staff rooms")
@Controller("staff/rooms")
@UseGuards(SameOriginGuard, SessionGuard, PermissionsGuard)
export class StaffRoomsController {
  constructor(private readonly rooms: StaffRoomsService) {}

  @Get()
  @RequirePermissions("catalogue:read")
  list(@Query() query: StaffRoomsQueryDto) {
    return this.rooms.list(query);
  }

  @Get(":id")
  @RequirePermissions("catalogue:read")
  detail(@Param("id") id: string) {
    return this.rooms.detail(id);
  }

  @Patch(":id")
  @RequirePermissions("catalogue:write")
  @ApiOperation({ summary: "Update approved public room content with optimistic concurrency" })
  update(
    @Param("id") id: string,
    @Body() body: UpdateStaffRoomContentDto,
    @Req() request: StaffRequest
  ) {
    return this.rooms.update(id, body, request.staffUser.id, requestId(request));
  }

  @Post(":id/media")
  @RequirePermissions("catalogue:write")
  @ApiOperation({ summary: "Attach validated media metadata to a room" })
  createMedia(
    @Param("id") id: string,
    @Body() body: CreateStaffMediaDto,
    @Req() request: StaffRequest
  ) {
    return this.rooms.createMedia(id, body, request.staffUser.id, requestId(request));
  }

  @Post(":id/media/upload")
  @RequirePermissions("catalogue:write")
  @UseInterceptors(FileInterceptor("file", { limits: { files: 1, fileSize: 25 * 1024 * 1024 } }))
  @ApiOperation({ summary: "Upload one validated media file through the local storage adapter" })
  uploadMedia(
    @Param("id") id: string,
    @UploadedFile() file: UploadedMediaFile | undefined,
    @Body() body: UploadStaffMediaDto,
    @Req() request: StaffRequest
  ) {
    return this.rooms.uploadMedia(id, file, body, request.staffUser.id, requestId(request));
  }

  @Patch(":roomId/media/:mediaId")
  @RequirePermissions("catalogue:write")
  updateMedia(
    @Param("roomId") roomId: string,
    @Param("mediaId") mediaId: string,
    @Body() body: UpdateStaffMediaDto,
    @Req() request: StaffRequest
  ) {
    return this.rooms.updateMedia(roomId, mediaId, body, request.staffUser.id, requestId(request));
  }

  @Delete(":roomId/media/:mediaId")
  @RequirePermissions("catalogue:write")
  deleteMedia(
    @Param("roomId") roomId: string,
    @Param("mediaId") mediaId: string,
    @Req() request: StaffRequest
  ) {
    return this.rooms.deleteMedia(roomId, mediaId, request.staffUser.id, requestId(request));
  }
}

function requestId(request: StaffRequest): string | null {
  return String(request.res?.locals.requestId ?? "") || null;
}
