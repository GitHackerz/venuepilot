import { createHash } from "node:crypto";
import { Injectable, NotFoundException, UnprocessableEntityException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import {
  type StaffNotification,
  type StaffNotificationPreference,
  type StaffPushSubscription,
  staffNotificationTypes,
} from "@venuepilot/contracts";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import type {
  CreatePushSubscriptionDto,
  StaffNotificationsQueryDto,
  UpdateNotificationPreferencesDto,
} from "../staff-operations.dto";

type NotificationType = (typeof staffNotificationTypes)[number];
const mandatoryTypes = new Set<NotificationType>(["INTEGRATION_FAILURE"]);
const eventTypeMap: Record<string, NotificationType> = {
  "booking.requested": "NEW_BOOKING",
  "booking.status-changed": "BOOKING_STATUS",
  "session.reminder": "SESSION_REMINDER",
  "room.alert": "ROOM_ALERT",
  "team-building.received": "TEAM_BUILDING_LEAD",
  "integration.failure": "INTEGRATION_FAILURE",
};
const supportedEventTypes = Object.keys(eventTypeMap);

@Injectable()
export class StaffNotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, query: StaffNotificationsQueryDto) {
    const desiredEventTypes = query.type
      ? supportedEventTypes.filter((type) => eventTypeMap[type] === query.type)
      : supportedEventTypes;
    const where: Prisma.OutboxEventWhereInput = {
      type: { in: desiredEventTypes },
      ...(query.unread
        ? { staffReceipts: { none: { staffUserId: userId, readAt: { not: null } } } }
        : {}),
    };
    const [events, total] = await this.prisma.$transaction([
      this.prisma.outboxEvent.findMany({
        where,
        include: { staffReceipts: { where: { staffUserId: userId } } },
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.outboxEvent.count({ where }),
    ]);
    const bookingIds = events
      .filter(({ aggregateType }) => aggregateType === "Booking")
      .map(({ aggregateId }) => aggregateId);
    const leadIds = events
      .filter(({ aggregateType }) => aggregateType === "TeamBuildingLead")
      .map(({ aggregateId }) => aggregateId);
    const [bookings, leads] = await Promise.all([
      bookingIds.length
        ? this.prisma.booking.findMany({
            where: { id: { in: bookingIds } },
            select: { id: true, publicReference: true },
          })
        : [],
      leadIds.length
        ? this.prisma.teamBuildingLead.findMany({
            where: { id: { in: leadIds } },
            select: { id: true, reference: true },
          })
        : [],
    ]);
    const bookingRefs = new Map(bookings.map((booking) => [booking.id, booking.publicReference]));
    const leadRefs = new Map(leads.map((lead) => [lead.id, lead.reference]));
    return {
      items: events.map((event) =>
        this.present(
          event,
          event.staffReceipts[0]?.readAt ?? null,
          bookingRefs.get(event.aggregateId),
          leadRefs.get(event.aggregateId)
        )
      ),
      page: query.page,
      pageSize: query.pageSize,
      total,
    };
  }

  async markRead(userId: string, eventId: string): Promise<StaffNotification> {
    const event = await this.prisma.outboxEvent.findFirst({
      where: { id: eventId, type: { in: supportedEventTypes } },
    });
    if (!event) throw this.notFound();
    const receipt = await this.prisma.staffNotificationReceipt.upsert({
      where: { staffUserId_outboxEventId: { staffUserId: userId, outboxEventId: eventId } },
      create: { staffUserId: userId, outboxEventId: eventId, readAt: new Date() },
      update: { readAt: new Date() },
    });
    const refs = await this.entityReferences(event.aggregateType, event.aggregateId);
    return this.present(event, receipt.readAt, refs.bookingReference, refs.leadReference);
  }

  async markAllRead(userId: string): Promise<{ marked: number }> {
    const events = await this.prisma.outboxEvent.findMany({
      where: {
        type: { in: supportedEventTypes },
        staffReceipts: { none: { staffUserId: userId, readAt: { not: null } } },
      },
      select: { id: true },
      take: 2_000,
    });
    if (!events.length) return { marked: 0 };
    const now = new Date();
    await this.prisma.$transaction(async (transaction) => {
      await transaction.staffNotificationReceipt.createMany({
        data: events.map(({ id }) => ({ staffUserId: userId, outboxEventId: id, readAt: now })),
        skipDuplicates: true,
      });
      await transaction.staffNotificationReceipt.updateMany({
        where: {
          staffUserId: userId,
          outboxEventId: { in: events.map(({ id }) => id) },
          readAt: null,
        },
        data: { readAt: now },
      });
    });
    return { marked: events.length };
  }

  async preferences(userId: string): Promise<StaffNotificationPreference[]> {
    const stored = await this.prisma.staffNotificationPreference.findMany({
      where: { staffUserId: userId },
    });
    const values = new Map(stored.map((preference) => [preference.type, preference.enabled]));
    return staffNotificationTypes.map((type) => ({
      type,
      enabled: mandatoryTypes.has(type) || (values.get(type) ?? true),
      mandatory: mandatoryTypes.has(type),
    }));
  }

  async updatePreferences(
    userId: string,
    input: UpdateNotificationPreferencesDto
  ): Promise<StaffNotificationPreference[]> {
    if (input.preferences.some(({ type, enabled }) => mandatoryTypes.has(type) && !enabled)) {
      throw new UnprocessableEntityException({
        code: "MANDATORY_NOTIFICATION",
        message: "Security-critical integration failure notifications cannot be disabled.",
      });
    }
    await this.prisma.$transaction(
      input.preferences.map(({ type, enabled }) =>
        this.prisma.staffNotificationPreference.upsert({
          where: { staffUserId_type: { staffUserId: userId, type } },
          create: { staffUserId: userId, type, enabled },
          update: { enabled },
        })
      )
    );
    return this.preferences(userId);
  }

  async subscriptions(userId: string): Promise<StaffPushSubscription[]> {
    const subscriptions = await this.prisma.staffPushSubscription.findMany({
      where: { staffUserId: userId, active: true },
      orderBy: { createdAt: "desc" },
    });
    return subscriptions.map(presentSubscription);
  }

  async subscribe(
    userId: string,
    input: CreatePushSubscriptionDto,
    userAgent: string | undefined
  ): Promise<StaffPushSubscription> {
    const endpointHash = createHash("sha256").update(input.endpoint).digest("hex");
    const subscription = await this.prisma.staffPushSubscription.upsert({
      where: { endpointHash },
      create: {
        staffUserId: userId,
        endpoint: input.endpoint,
        endpointHash,
        p256dh: input.p256dh,
        auth: input.auth,
        userAgent: userAgent?.slice(0, 500) ?? null,
        active: true,
        lastUsedAt: new Date(),
      },
      update: {
        staffUserId: userId,
        endpoint: input.endpoint,
        p256dh: input.p256dh,
        auth: input.auth,
        userAgent: userAgent?.slice(0, 500) ?? null,
        active: true,
        lastUsedAt: new Date(),
      },
    });
    return presentSubscription(subscription);
  }

  async unsubscribe(userId: string, subscriptionId: string): Promise<{ removed: boolean }> {
    const result = await this.prisma.staffPushSubscription.updateMany({
      where: { id: subscriptionId, staffUserId: userId, active: true },
      data: { active: false },
    });
    if (!result.count) {
      throw new NotFoundException({
        code: "PUSH_SUBSCRIPTION_NOT_FOUND",
        message: "Push subscription not found.",
      });
    }
    return { removed: true };
  }

  private async entityReferences(aggregateType: string, aggregateId: string) {
    if (aggregateType === "Booking") {
      const booking = await this.prisma.booking.findUnique({
        where: { id: aggregateId },
        select: { publicReference: true },
      });
      return { bookingReference: booking?.publicReference, leadReference: undefined };
    }
    if (aggregateType === "TeamBuildingLead") {
      const lead = await this.prisma.teamBuildingLead.findUnique({
        where: { id: aggregateId },
        select: { reference: true },
      });
      return { bookingReference: undefined, leadReference: lead?.reference };
    }
    return { bookingReference: undefined, leadReference: undefined };
  }

  private present(
    event: {
      id: string;
      type: string;
      aggregateType: string;
      aggregateId: string;
      createdAt: Date;
    },
    readAt: Date | null,
    bookingReference?: string,
    leadReference?: string
  ): StaffNotification {
    const type = eventTypeMap[event.type] ?? "INTEGRATION_FAILURE";
    const actionPath = bookingReference
      ? `/dashboard/bookings/${encodeURIComponent(bookingReference)}`
      : leadReference
        ? `/dashboard/team-building/${encodeURIComponent(event.aggregateId)}`
        : null;
    return {
      id: event.id,
      type,
      title: titleFor(type),
      entityType: event.aggregateType,
      entityId: event.aggregateId || null,
      actionPath,
      readAt: readAt?.toISOString() ?? null,
      createdAt: event.createdAt.toISOString(),
    };
  }

  private notFound(): NotFoundException {
    return new NotFoundException({
      code: "NOTIFICATION_NOT_FOUND",
      message: "Notification not found.",
    });
  }
}

function titleFor(type: NotificationType): string {
  const titles: Record<NotificationType, string> = {
    NEW_BOOKING: "Nouvelle réservation",
    BOOKING_STATUS: "Statut de réservation modifié",
    SESSION_REMINDER: "Session à préparer",
    ROOM_ALERT: "Alerte salle",
    TEAM_BUILDING_LEAD: "Nouvelle demande Team Building",
    INTEGRATION_FAILURE: "Échec d’intégration",
  };
  return titles[type];
}

function presentSubscription(subscription: {
  id: string;
  endpoint: string;
  active: boolean;
  userAgent: string | null;
  lastUsedAt: Date | null;
  createdAt: Date;
}): StaffPushSubscription {
  let endpointHost = "push-service";
  try {
    endpointHost = new URL(subscription.endpoint).host;
  } catch {}
  return {
    id: subscription.id,
    endpointHost,
    active: subscription.active,
    userAgent: subscription.userAgent,
    lastUsedAt: subscription.lastUsedAt?.toISOString() ?? null,
    createdAt: subscription.createdAt.toISOString(),
  };
}
