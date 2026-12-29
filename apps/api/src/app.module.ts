import { type MiddlewareConsumer, Module, type NestModule, RequestMethod } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { StaffPrivateCacheMiddleware } from "./common/staff-private-cache.middleware";
import { validateEnvironment } from "./infrastructure/config/environment";
import { PrismaModule } from "./infrastructure/prisma/prisma.module";
import { AuthModule } from "./modules/auth/auth.module";
import { AvailabilityModule } from "./modules/availability/availability.module";
import { BookingsModule } from "./modules/bookings/bookings.module";
import { CatalogModule } from "./modules/catalog/catalog.module";
import { HealthModule } from "./modules/health/health.module";
import { NotificationsModule } from "./modules/notifications/notifications.module";
import { PricingModule } from "./modules/pricing/pricing.module";
import { ScheduleModule } from "./modules/schedule/schedule.module";
import { StaffOperationsModule } from "./modules/staff-operations/staff-operations.module";
import { TeamBuildingModule } from "./modules/team-building/team-building.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnvironment,
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    PrismaModule,
    HealthModule,
    CatalogModule,
    PricingModule,
    AvailabilityModule,
    AuthModule,
    BookingsModule,
    NotificationsModule,
    ScheduleModule,
    StaffOperationsModule,
    TeamBuildingModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(StaffPrivateCacheMiddleware)
      .forRoutes({ path: "{*path}", method: RequestMethod.ALL });
  }
}
