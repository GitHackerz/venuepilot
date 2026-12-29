import { Module } from "@nestjs/common";
import { LocalNotificationProvider } from "./local-notification.provider";
import { NOTIFICATION_PROVIDER } from "./notification-provider";
import { OutboxProcessorService } from "./outbox-processor.service";

@Module({
  providers: [
    LocalNotificationProvider,
    OutboxProcessorService,
    { provide: NOTIFICATION_PROVIDER, useExisting: LocalNotificationProvider },
  ],
  exports: [OutboxProcessorService, NOTIFICATION_PROVIDER],
})
export class NotificationsModule {}
