import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { BookingsModule } from "../bookings/bookings.module";
import { StaffAccessController } from "./access/staff-access.controller";
import { StaffAccessService } from "./access/staff-access.service";
import { StaffAdministrationController } from "./administration/staff-administration.controller";
import { StaffAdministrationService } from "./administration/staff-administration.service";
import { StaffCustomersController } from "./customers/staff-customers.controller";
import { StaffCustomersService } from "./customers/staff-customers.service";
import { LocalMediaStorageService } from "./media/local-media-storage.service";
import { PublicMediaController } from "./media/public-media.controller";
import { StaffNotificationsController } from "./notifications/staff-notifications.controller";
import { StaffNotificationsService } from "./notifications/staff-notifications.service";
import { StaffPricingController } from "./pricing/staff-pricing.controller";
import { StaffPricingService } from "./pricing/staff-pricing.service";
import { StaffReportsController } from "./reports/staff-reports.controller";
import { StaffReportsService } from "./reports/staff-reports.service";
import { StaffRoomsController } from "./rooms/staff-rooms.controller";
import { StaffRoomsService } from "./rooms/staff-rooms.service";
import { StaffTeamBuildingController } from "./team-building/staff-team-building.controller";
import { StaffTeamBuildingService } from "./team-building/staff-team-building.service";
import { StaffTodayController } from "./today/staff-today.controller";
import { StaffTodayService } from "./today/staff-today.service";

@Module({
  imports: [AuthModule, BookingsModule],
  controllers: [
    StaffTodayController,
    PublicMediaController,
    StaffRoomsController,
    StaffCustomersController,
    StaffTeamBuildingController,
    StaffPricingController,
    StaffNotificationsController,
    StaffReportsController,
    StaffAccessController,
    StaffAdministrationController,
  ],
  providers: [
    StaffTodayService,
    StaffRoomsService,
    StaffCustomersService,
    StaffTeamBuildingService,
    StaffPricingService,
    StaffNotificationsService,
    StaffReportsService,
    StaffAccessService,
    StaffAdministrationService,
    LocalMediaStorageService,
  ],
})
export class StaffOperationsModule {}
