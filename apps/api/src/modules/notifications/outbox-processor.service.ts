import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { BookingStatus, DeliveryStatus, type OutboxEvent, Prisma } from "@prisma/client";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";
import {
  createPasswordResetToken,
  hashPasswordResetToken,
  type StaffCredentialPurpose,
} from "../auth/staff-credential";
import {
  NOTIFICATION_PROVIDER,
  type NotificationChannel,
  type NotificationDelivery,
  type NotificationProvider,
} from "./notification-provider";

interface DeliveryPlan {
  channel: NotificationChannel;
  template: string;
  recipient: string | null;
}

export interface OutboxBatchResult {
  claimed: number;
  processed: number;
  failed: number;
}

@Injectable()
export class OutboxProcessorService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxProcessorService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    @Inject(NOTIFICATION_PROVIDER) private readonly provider: NotificationProvider
  ) {}

  onModuleInit(): void {
    if (!this.config.get<boolean>("OUTBOX_WORKER_ENABLED")) return;
    const interval = this.config.get<number>("OUTBOX_POLL_INTERVAL_MS") ?? 5_000;
    this.timer = setInterval(() => {
      void this.processBatch().catch((error) => {
        this.logger.error(error instanceof Error ? error.message : "Outbox batch failed");
      });
    }, interval);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async processBatch(limit = 20): Promise<OutboxBatchResult> {
    const ids = await this.claim(limit);
    let processed = 0;
    let failed = 0;
    for (const id of ids) {
      try {
        await this.processOne(id);
        processed += 1;
      } catch {
        failed += 1;
        await this.prisma.outboxEvent.updateMany({
          where: { id, processedAt: null },
          data: {
            lastErrorCode: "DELIVERY_FAILED",
            availableAt: new Date(Date.now() + 60_000),
          },
        });
        this.logger.warn(`Outbox event ${id} delivery failed; retry scheduled`);
      }
    }
    return { claimed: ids.length, processed, failed };
  }

  private claim(limit: number): Promise<string[]> {
    const safeLimit = Math.max(1, Math.min(100, Math.trunc(limit)));
    const leaseUntil = new Date(Date.now() + 5 * 60_000);
    const staffCredentialDeliveryEnabled =
      this.config.get<boolean>("LOCAL_STAFF_CREDENTIAL_DELIVERY_ENABLED") ?? false;
    const claimableTypes = ["booking.requested", "booking.status-changed"];
    if (staffCredentialDeliveryEnabled) {
      claimableTypes.push("staff.password-reset-requested");
    }
    return this.prisma.$transaction(async (transaction) => {
      const candidates = await transaction.$queryRaw<{ id: string }[]>`
        SELECT id
        FROM outbox_events
        WHERE processed_at IS NULL
          AND available_at <= NOW()
          AND type IN (${Prisma.join(claimableTypes)})
        ORDER BY created_at ASC
        FOR UPDATE SKIP LOCKED
        LIMIT ${safeLimit}
      `;
      if (candidates.length === 0) return [];
      const ids = candidates.map(({ id }) => id);
      await transaction.outboxEvent.updateMany({
        where: { id: { in: ids }, processedAt: null },
        data: { attempts: { increment: 1 }, availableAt: leaseUntil, lastErrorCode: null },
      });
      return ids;
    });
  }

  private async processOne(id: string): Promise<void> {
    const event = await this.prisma.outboxEvent.findUnique({ where: { id } });
    if (!event || event.processedAt) return;
    if (event.type === "staff.password-reset-requested") {
      await this.processStaffCredential(event);
    } else {
      await this.processBooking(event);
    }
    await this.prisma.outboxEvent.updateMany({
      where: { id: event.id, processedAt: null },
      data: { processedAt: new Date(), lastErrorCode: null },
    });
  }

  private async processBooking(event: OutboxEvent): Promise<void> {
    const booking = await this.prisma.booking.findUnique({ where: { id: event.aggregateId } });
    if (!booking) throw new Error("booking_not_found");

    const plans = this.deliveryPlans(event, {
      email: booking.contactEmail,
      locale: booking.locale,
    });
    for (const plan of plans) {
      await this.deliverPlan(event, booking.id, plan, (idempotencyKey) => ({
        kind: "BOOKING",
        idempotencyKey,
        channel: plan.channel,
        template: plan.template,
        recipient: plan.recipient,
        bookingReference: booking.publicReference,
        locale: booking.locale,
      }));
    }
  }

  private async processStaffCredential(event: OutboxEvent): Promise<void> {
    if (event.aggregateType !== "PasswordResetToken") throw new Error("reset_event_invalid");
    const payload = event.payload as {
      resetTokenId?: string;
      purpose?: StaffCredentialPurpose;
    };
    if (payload.resetTokenId !== event.aggregateId) throw new Error("reset_event_invalid");
    if (
      payload.purpose !== undefined &&
      payload.purpose !== "INVITATION" &&
      payload.purpose !== "PASSWORD_RESET"
    ) {
      throw new Error("reset_event_invalid");
    }
    const reset = await this.prisma.passwordResetToken.findUnique({
      where: { id: event.aggregateId },
      include: { staffUser: { select: { active: true, email: true } } },
    });
    if (!reset || reset.usedAt || reset.expiresAt <= new Date() || !reset.staffUser.active) return;

    const token = createPasswordResetToken(
      reset.id,
      this.config.getOrThrow<string>("AUTH_TOKEN_SECRET")
    );
    if (hashPasswordResetToken(token) !== reset.tokenHash) {
      throw new Error("reset_token_integrity_failed");
    }
    const actionUrl = new URL(
      "/dashboard/reinitialiser",
      this.config.getOrThrow<string>("LOCAL_STAFF_CREDENTIAL_WEB_URL")
    );
    actionUrl.hash = new URLSearchParams({ tokenId: reset.id, token }).toString();
    const purpose: StaffCredentialPurpose =
      payload.purpose === "INVITATION" ? "INVITATION" : "PASSWORD_RESET";
    const plan: DeliveryPlan = {
      channel: "STAFF_EMAIL",
      template: purpose === "INVITATION" ? "staff.invitation.local" : "staff.password-reset.local",
      recipient: reset.staffUser.email,
    };
    await this.deliverPlan(event, null, plan, (idempotencyKey) => ({
      kind: "STAFF_CREDENTIAL",
      idempotencyKey,
      channel: "STAFF_EMAIL",
      template: plan.template,
      recipient: reset.staffUser.email,
      purpose,
      actionUrl: actionUrl.toString(),
      expiresAt: reset.expiresAt.toISOString(),
    }));
  }

  private async deliverPlan(
    event: OutboxEvent,
    bookingId: string | null,
    plan: DeliveryPlan,
    createDelivery: (idempotencyKey: string) => NotificationDelivery
  ): Promise<void> {
    const notification = await this.prisma.notification.upsert({
      where: { outboxEventId_channel: { outboxEventId: event.id, channel: plan.channel } },
      create: {
        bookingId,
        outboxEventId: event.id,
        channel: plan.channel,
        template: plan.template,
      },
      update: { template: plan.template },
    });
    if (notification.status === DeliveryStatus.SENT) return;
    await this.prisma.notification.update({
      where: { id: notification.id },
      data: { status: DeliveryStatus.PROCESSING, attempts: { increment: 1 }, failedAt: null },
    });
    const delivery = createDelivery(notification.id);
    try {
      const result = await this.provider.deliver(delivery);
      await this.prisma.notification.update({
        where: { id: notification.id },
        data: {
          status: DeliveryStatus.SENT,
          providerMessageId: result.providerMessageId,
          sentAt: new Date(),
        },
      });
    } catch (error) {
      await this.prisma.notification.update({
        where: { id: notification.id },
        data: { status: DeliveryStatus.FAILED, failedAt: new Date() },
      });
      throw error;
    }
  }

  private deliveryPlans(
    event: OutboxEvent,
    booking: { email: string; locale: string }
  ): DeliveryPlan[] {
    if (event.type === "booking.requested") {
      return [
        {
          channel: "CUSTOMER_EMAIL",
          template: `booking.pending.customer.${booking.locale}`,
          recipient: booking.email,
        },
        { channel: "STAFF_EMAIL", template: "booking.pending.staff", recipient: null },
        { channel: "STAFF_INBOX", template: "booking.pending.staff-inbox", recipient: null },
      ];
    }
    if (event.type !== "booking.status-changed") return [];
    const payload = event.payload as { to?: string };
    if (payload.to === BookingStatus.CONFIRMED) {
      return [
        {
          channel: "CUSTOMER_EMAIL",
          template: `booking.approved.customer.${booking.locale}`,
          recipient: booking.email,
        },
      ];
    }
    if (payload.to === BookingStatus.DECLINED) {
      return [
        {
          channel: "CUSTOMER_EMAIL",
          template: `booking.declined.customer.${booking.locale}`,
          recipient: booking.email,
        },
      ];
    }
    return [];
  }
}
