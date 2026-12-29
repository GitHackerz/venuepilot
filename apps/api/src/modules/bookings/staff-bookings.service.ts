import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { StaffBookingDetail, StaffBookingSummary, StaffNote } from "@venuepilot/contracts";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";
import type {
  CreateStaffNoteDto,
  StaffBookingsQueryDto,
} from "../staff-operations/staff-operations.dto";
import { ALLOWED_TRANSITIONS } from "./bookings.service";
import { csvCell } from "./csv";

export const staffBookingGraph = Prisma.validator<Prisma.BookingInclude>()({
  slot: { include: { room: { include: { translations: true } } } },
  customer: true,
  priceSnapshot: true,
  events: { orderBy: { occurredAt: "asc" } },
  notifications: { orderBy: { createdAt: "desc" } },
  staffNotes: { include: { author: true }, orderBy: { createdAt: "desc" } },
});
export type StaffBookingGraph = Prisma.BookingGetPayload<{ include: typeof staffBookingGraph }>;

@Injectable()
export class StaffBookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: StaffBookingsQueryDto) {
    const where = this.where(query);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.booking.findMany({
        where,
        include: staffBookingGraph,
        orderBy: [{ slot: { startsAt: "asc" } }, { createdAt: "desc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.booking.count({ where }),
    ]);
    return {
      items: items.map((booking) => this.presentSummary(booking)),
      page: query.page,
      pageSize: query.pageSize,
      total,
    };
  }

  async detail(reference: string): Promise<StaffBookingDetail> {
    const booking = await this.find(reference);
    const actorIds = booking.events
      .map((event) => event.actorId)
      .filter((id): id is string => Boolean(id));
    const actors = actorIds.length
      ? await this.prisma.staffUser.findMany({
          where: { id: { in: actorIds } },
          select: { id: true, fullName: true },
        })
      : [];
    const actorNames = new Map(actors.map((actor) => [actor.id, actor.fullName]));
    return {
      ...this.presentSummary(booking),
      customer: {
        id: booking.customer.id,
        fullName: booking.customer.fullName,
        email: booking.customer.email,
        phone: booking.customer.phone,
      },
      note: booking.note,
      notes: booking.staffNotes.map((note) => this.presentNote(note)),
      priceSnapshot: booking.priceSnapshot
        ? {
            priceRuleId: booking.priceSnapshot.priceRuleId,
            unitPrice: { currency: "TND", amount: booking.priceSnapshot.unitAmount },
            totalPrice: { currency: "TND", amount: booking.priceSnapshot.totalAmount },
          }
        : null,
      history: booking.events.map((event) => ({
        id: event.id,
        fromStatus: event.fromStatus,
        toStatus: event.toStatus,
        actorType: event.actorType,
        actor: event.actorId ? presentActor(event.actorId, actorNames.get(event.actorId)) : null,
        reason: event.reason,
        createdAt: event.occurredAt.toISOString(),
      })),
      notifications: booking.notifications.map((notification) => ({
        id: notification.id,
        channel: notification.channel,
        template: notification.template,
        status: notification.status,
        sentAt: notification.sentAt?.toISOString() ?? null,
        failedAt: notification.failedAt?.toISOString() ?? null,
        createdAt: notification.createdAt.toISOString(),
      })),
      updatedAt: booking.updatedAt.toISOString(),
    };
  }

  async addNote(
    reference: string,
    input: CreateStaffNoteDto,
    actorId: string,
    requestId: string | null
  ): Promise<StaffNote> {
    const booking = await this.prisma.booking.findUnique({
      where: { publicReference: reference },
      select: { id: true },
    });
    if (!booking) throw this.notFound();
    const note = await this.prisma.$transaction(async (transaction) => {
      const created = await transaction.staffNote.create({
        data: { bookingId: booking.id, authorId: actorId, body: input.body.trim() },
        include: { author: true },
      });
      await transaction.auditEvent.create({
        data: {
          actorType: "STAFF",
          actorId,
          action: "booking.note-create",
          targetType: "Booking",
          targetId: booking.id,
          changeSummary: { noteId: created.id },
          requestId,
        },
      });
      return created;
    });
    return this.presentNote(note);
  }

  async exportCsv(
    query: StaffBookingsQueryDto,
    actorId: string,
    requestId: string | null
  ): Promise<string> {
    const rows = await this.prisma.booking.findMany({
      where: this.where(query),
      include: staffBookingGraph,
      orderBy: [{ slot: { startsAt: "asc" } }, { createdAt: "asc" }],
      take: 10_000,
    });
    await this.prisma.auditEvent.create({
      data: {
        actorType: "STAFF",
        actorId,
        action: "booking.export",
        targetType: "Booking",
        changeSummary: { rows: rows.length, filters: this.redactedFilters(query) },
        requestId,
      },
    });
    const header = [
      "reference",
      "business_date",
      "starts_at",
      "room",
      "party_size",
      "status",
      "source",
      "customer",
      "email",
      "phone",
      "unit_amount",
      "total_amount",
      "currency",
    ];
    const records = rows.map((booking) => [
      booking.publicReference,
      booking.businessDate.toISOString().slice(0, 10),
      booking.slot.startsAt.toISOString(),
      this.roomName(booking),
      booking.partySize,
      booking.status,
      booking.sourceChannel,
      booking.contactName,
      booking.contactEmail,
      booking.contactPhone,
      booking.priceSnapshot?.unitAmount ?? "",
      booking.priceSnapshot?.totalAmount ?? "",
      booking.priceSnapshot?.currency ?? "",
    ]);
    return [header, ...records].map((row) => row.map(csvCell).join(",")).join("\r\n");
  }

  private async find(reference: string): Promise<StaffBookingGraph> {
    const booking = await this.prisma.booking.findUnique({
      where: { publicReference: reference },
      include: staffBookingGraph,
    });
    if (!booking) throw this.notFound();
    return booking;
  }

  private where(query: StaffBookingsQueryDto): Prisma.BookingWhereInput {
    const term = query.query?.trim();
    return {
      ...(query.status ? { status: query.status } : {}),
      ...(query.sourceChannel ? { sourceChannel: query.sourceChannel } : {}),
      ...(query.roomId ? { slot: { roomId: query.roomId } } : {}),
      ...(query.dateFrom || query.dateTo
        ? {
            businessDate: {
              ...(query.dateFrom ? { gte: new Date(`${query.dateFrom}T00:00:00.000Z`) } : {}),
              ...(query.dateTo ? { lt: nextUtcDate(query.dateTo) } : {}),
            },
          }
        : {}),
      ...(term
        ? {
            OR: [
              { publicReference: { contains: term, mode: "insensitive" } },
              { contactName: { contains: term, mode: "insensitive" } },
              { contactEmail: { contains: term, mode: "insensitive" } },
              { contactPhone: { contains: term } },
            ],
          }
        : {}),
    };
  }

  presentSummary(booking: StaffBookingGraph): StaffBookingSummary {
    return {
      id: booking.id,
      reference: booking.publicReference,
      status: booking.status,
      version: booking.version,
      businessDate: booking.businessDate.toISOString().slice(0, 10),
      startsAt: booking.slot.startsAt.toISOString(),
      endsAt: booking.slot.endsAt.toISOString(),
      partySize: booking.partySize,
      locale: booking.locale,
      sourceChannel: booking.sourceChannel,
      customer: {
        id: booking.customer.id,
        fullName: booking.contactName,
        email: booking.contactEmail,
        phone: booking.contactPhone,
      },
      room: {
        id: booking.slot.room.id,
        slug: booking.slot.room.slug,
        name: this.roomName(booking),
      },
      totalPrice: booking.priceSnapshot
        ? { currency: "TND", amount: booking.priceSnapshot.totalAmount }
        : null,
      createdAt: booking.createdAt.toISOString(),
      allowedTransitions: [...ALLOWED_TRANSITIONS[booking.status]],
    };
  }

  private roomName(booking: StaffBookingGraph): string {
    return (
      booking.slot.room.translations.find((translation) => translation.locale === "fr")?.name ??
      booking.slot.room.slug
    );
  }

  presentNote(note: StaffBookingGraph["staffNotes"][number]): StaffNote {
    return {
      id: note.id,
      body: note.body,
      author: { id: note.author.id, fullName: note.author.fullName },
      createdAt: note.createdAt.toISOString(),
      updatedAt: note.updatedAt.toISOString(),
    };
  }

  private redactedFilters(query: StaffBookingsQueryDto) {
    return {
      dateFrom: query.dateFrom ?? null,
      dateTo: query.dateTo ?? null,
      roomId: query.roomId ?? null,
      status: query.status ?? null,
      sourceChannel: query.sourceChannel ?? null,
      hasSearch: Boolean(query.query?.trim()),
    };
  }

  private notFound(): NotFoundException {
    return new NotFoundException({ code: "BOOKING_NOT_FOUND", message: "Booking not found." });
  }
}

function presentActor(id: string, fullName: string | undefined) {
  return fullName ? { id, fullName } : null;
}

function nextUtcDate(date: string): Date {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + 1);
  return value;
}
