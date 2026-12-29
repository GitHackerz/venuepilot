import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { PricingModule } from "../pricing/pricing.module";
import { BookingTokenService } from "./booking-token.service";
import { BookingsController } from "./bookings.controller";
import { BookingsService } from "./bookings.service";
import { StaffBookingsController } from "./staff-bookings.controller";
import { StaffBookingsService } from "./staff-bookings.service";

@Module({
  imports: [PricingModule, AuthModule],
  controllers: [BookingsController, StaffBookingsController],
  providers: [BookingsService, BookingTokenService, StaffBookingsService],
  exports: [BookingsService, StaffBookingsService],
})
export class BookingsModule {}
