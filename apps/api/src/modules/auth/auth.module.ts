import { Module } from "@nestjs/common";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { PermissionsGuard } from "./permissions.guard";
import { SameOriginGuard } from "./same-origin.guard";
import { SessionGuard } from "./session.guard";

@Module({
  controllers: [AuthController],
  providers: [AuthService, SessionGuard, PermissionsGuard, SameOriginGuard],
  exports: [AuthService, SessionGuard, PermissionsGuard, SameOriginGuard],
})
export class AuthModule {}
