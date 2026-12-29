import { Body, Controller, Get, Headers, Param, Post, Query } from "@nestjs/common";
import { ApiHeader, ApiOperation, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { BookingConfirmationQueryDto, CreateBookingDto } from "./bookings.dto";
import { BookingsService } from "./bookings.service";

@ApiTags("public bookings")
@Controller("public/bookings")
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiHeader({ name: "Idempotency-Key", required: true })
  @ApiOperation({ summary: "Atomically request a booking for an open slot" })
  create(@Body() body: CreateBookingDto, @Headers("idempotency-key") idempotencyKey = "") {
    return this.bookingsService.create(body, idempotencyKey);
  }

  @Get(":reference")
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: "Read a booking through its scoped management token" })
  confirmation(@Param("reference") reference: string, @Query() query: BookingConfirmationQueryDto) {
    return this.bookingsService.confirmation(reference, query.token);
  }
}
