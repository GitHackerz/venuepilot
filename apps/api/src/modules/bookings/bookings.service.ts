import { randomBytes } from "node:crypto";
import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { BookingStatus, Prisma, PublicationStatus, SlotStatus } from "@prisma/client";
import type { BookingConfirmation, CreateBookingResponse } from "@venuepilot/contracts";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";
import { presentRoomSummary, presentVenue } from "../catalog/catalog.presenter";
import { PricingService } from "../pricing/pricing.service";
import {
  ACTIVE_BOOKING_STATUSES,
  businessDateString,
  businessDateValue,
  DAILY_LIMIT_POLICY_VERSION,
  dailyLimitKey,
  isActiveBookingStatus,
  normalizeCustomerEmail,
  normalizeCustomerPhone,
  releasesCapacity,
} from "./booking-policy";
import { BookingTokenService } from "./booking-token.service";
import type { CreateBookingDto, TransitionBookingDto } from "./bookings.dto";
import { lockCapacityScope, lockSessionSlot, overlapsActiveBooking } from "./slot-capacity";

const bookingGraph = Prisma.validator<Prisma.BookingInclude>()({
  slot: { include: { room: { include: { venue: true, translations: true, media: true } } } },
  priceSnapshot: true,
});
type BookingGraph = Prisma.BookingGetPayload<{ include: typeof bookingGraph }>;

interface BookingCreateContext {
  sourceChannel?: "WEB" | "STAFF";
  actorId?: string;
  requestId?: string | null;
}

export const ALLOWED_TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
  PENDING: [
    BookingStatus.CONFIRMED,
    BookingStatus.DECLINED,
    BookingStatus.ARCHIVED,
    BookingStatus.CANCELLED,
  ],
  CONFIRMED: [
    BookingStatus.DECLINED,
    BookingStatus.ARCHIVED,
    BookingStatus.CHECKED_IN,
    BookingStatus.CANCELLED,
    BookingStatus.NO_SHOW,
  ],
  DECLINED: [BookingStatus.CONFIRMED, BookingStatus.ARCHIVED],
  ARCHIVED: [],
  CHECKED_IN: [BookingStatus.COMPLETED],
  CANCELLED: [],
  COMPLETED: [],
  NO_SHOW: [],
};

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricingService: PricingService,
    private readonly tokenService: BookingTokenService
  ) {}

  async create(
    input: CreateBookingDto,
    idempotencyKey: string,
    context: BookingCreateContext = {}
  ): Promise<CreateBookingResponse> {
    this.assertIdempotencyKey(idempotencyKey);
    this.assertNormalizedPhone(input.contact.phone);
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const existing = await this.findByIdempotencyKey(transaction, idempotencyKey);
          if (existing) return this.presentCreateResponse(existing);

          const capacityScope = await transaction.sessionSlot.findUnique({
            where: { id: input.slotId },
            select: {
              room: {
                select: { id: true, operationalGroupKey: true },
              },
            },
          });
          if (!capacityScope) {
            throw new NotFoundException({
              code: "SLOT_NOT_FOUND",
              message: "The selected session is not available.",
            });
          }
          await lockCapacityScope(transaction, capacityScope.room);
          const serializedExisting = await this.findByIdempotencyKey(transaction, idempotencyKey);
          if (serializedExisting) return this.presentCreateResponse(serializedExisting);
          await lockSessionSlot(transaction, input.slotId);
          const slot = await transaction.sessionSlot.findUnique({
            where: { id: input.slotId },
            include: { room: { include: { venue: true, translations: true, media: true } } },
          });
          if (!slot || slot.room.publicationStatus !== PublicationStatus.PUBLISHED) {
            throw new NotFoundException({
              code: "SLOT_NOT_FOUND",
              message: "The selected session is not available.",
            });
          }
          if (slot.status !== SlotStatus.OPEN || slot.startsAt.getTime() <= Date.now()) {
            throw new ConflictException({
              code: "SLOT_UNAVAILABLE",
              message: "The selected session is no longer available.",
            });
          }
          if (await overlapsActiveBooking(transaction, slot.room, [slot])) {
            throw new ConflictException({
              code: "SLOT_UNAVAILABLE",
              message: "The selected session is no longer available.",
            });
          }
          if (input.partySize < slot.room.minPlayers || input.partySize > slot.room.maxPlayers) {
            throw new UnprocessableEntityException({
              code: "INVALID_PARTY_SIZE",
              message: "The group size is not valid for this room.",
            });
          }

          const quote = await this.pricingService.quoteWithTransaction(
            transaction,
            input.partySize,
            slot.startsAt
          );
          const customer = await this.upsertCustomer(transaction, input);
          const businessDate = businessDateValue(slot.startsAt);
          const existingForDay = await transaction.booking.findFirst({
            where: {
              customerId: customer.id,
              businessDate,
              status: { in: [...ACTIVE_BOOKING_STATUSES] },
            },
            select: { id: true },
          });
          if (existingForDay) throw this.dailyLimitConflict();

          const booking = await transaction.booking.create({
            data: {
              publicReference: createBookingReference(slot.startsAt),
              slotId: slot.id,
              customerId: customer.id,
              contactName: input.contact.fullName.trim(),
              contactEmail: input.contact.email.trim().toLowerCase(),
              contactPhone: input.contact.phone.trim(),
              partySize: input.partySize,
              locale: input.locale,
              status: BookingStatus.PENDING,
              businessDate,
              dailyLimitKey: dailyLimitKey(customer.id, slot.startsAt),
              note: input.note?.trim() || null,
              sourceChannel: context.sourceChannel ?? "WEB",
              policyVersion: DAILY_LIMIT_POLICY_VERSION,
              manageTokenHash: "pending",
              idempotencyKey,
            },
          });
          const manageToken = this.tokenService.create(booking.id);
          await Promise.all([
            transaction.booking.update({
              where: { id: booking.id },
              data: { manageTokenHash: this.tokenService.hash(manageToken) },
            }),
            transaction.priceSnapshot.create({
              data: {
                bookingId: booking.id,
                priceRuleId: quote.priceRuleId,
                unitAmount: quote.unitPrice.amount,
                totalAmount: quote.totalPrice.amount,
                currency: quote.totalPrice.currency,
                ruleSnapshot: {
                  priceRuleId: quote.priceRuleId,
                  partySize: input.partySize,
                  unitAmount: quote.unitPrice.amount,
                  calculatedAt: new Date().toISOString(),
                },
              },
            }),
            transaction.bookingEvent.create({
              data: {
                bookingId: booking.id,
                fromStatus: null,
                toStatus: BookingStatus.PENDING,
                actorType: context.actorId ? "STAFF" : "CUSTOMER",
                actorId: context.actorId ?? null,
                metadata: { sourceChannel: context.sourceChannel ?? "WEB" },
              },
            }),
            transaction.outboxEvent.create({
              data: {
                aggregateType: "Booking",
                aggregateId: booking.id,
                type: "booking.requested",
                payload: { bookingId: booking.id },
              },
            }),
          ]);
          if (context.actorId) {
            await transaction.auditEvent.create({
              data: {
                actorType: "STAFF",
                actorId: context.actorId,
                action: "booking.create",
                targetType: "Booking",
                targetId: booking.id,
                changeSummary: { sourceChannel: "STAFF", status: BookingStatus.PENDING },
                requestId: context.requestId ?? null,
              },
            });
          }
          const claimed = await transaction.sessionSlot.updateMany({
            where: { id: slot.id, status: SlotStatus.OPEN },
            data: { status: SlotStatus.RESERVED, version: { increment: 1 } },
          });
          if (claimed.count !== 1) {
            throw new ConflictException({
              code: "SLOT_UNAVAILABLE",
              message: "The selected session was just booked.",
            });
          }
          await this.blockOverlappingCapacity(transaction, slot, booking.id);
          const created = await this.findByIdempotencyKey(transaction, idempotencyKey);
          if (!created) throw new Error("booking_reload_failed");
          return { booking: this.present(created), manageToken };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted }
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === "P2002" || error.code === "P2034")
      ) {
        const existing = await this.findByIdempotencyKey(this.prisma, idempotencyKey);
        if (existing) return this.presentCreateResponse(existing);
        if (await this.hasActiveBookingForInput(input)) throw this.dailyLimitConflict();
        throw new ConflictException({
          code: "SLOT_UNAVAILABLE",
          message: "The selected session was just booked.",
        });
      }
      throw error;
    }
  }

  async confirmation(reference: string, token: string): Promise<BookingConfirmation> {
    const booking = await this.prisma.booking.findUnique({
      where: { publicReference: reference },
      include: bookingGraph,
    });
    if (!booking || !this.tokenService.verify(booking.id, token)) {
      throw new NotFoundException({
        code: "BOOKING_NOT_FOUND",
        message: "The booking could not be found.",
      });
    }
    return this.present(booking);
  }

  async transition(
    reference: string,
    input: TransitionBookingDto,
    actorId: string,
    requestId: string | null
  ): Promise<BookingConfirmation> {
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          await transaction.$queryRaw`SELECT id FROM bookings WHERE public_reference = ${reference} FOR UPDATE`;
          const booking = await transaction.booking.findUnique({
            where: { publicReference: reference },
            include: bookingGraph,
          });
          if (!booking)
            throw new NotFoundException({
              code: "BOOKING_NOT_FOUND",
              message: "The booking could not be found.",
            });

          // The same command is a safe no-op, including a retry carrying the old version.
          if (booking.status === input.status) return this.present(booking);

          if (booking.version !== input.version)
            throw new ConflictException({
              code: "BOOKING_VERSION_CONFLICT",
              message: "The booking changed since it was loaded.",
            });
          if (!ALLOWED_TRANSITIONS[booking.status].includes(input.status)) {
            throw new UnprocessableEntityException({
              code: "INVALID_BOOKING_TRANSITION",
              message: `A booking cannot move from ${booking.status} to ${input.status}.`,
            });
          }

          const targetIsActive = isActiveBookingStatus(input.status);
          const currentIsActive = isActiveBookingStatus(booking.status);
          if (targetIsActive !== currentIsActive) {
            await lockCapacityScope(transaction, booking.slot.room);
          }
          if (targetIsActive) {
            const anotherActiveBooking = await transaction.booking.findFirst({
              where: {
                id: { not: booking.id },
                customerId: booking.customerId,
                businessDate: booking.businessDate,
                status: { in: [...ACTIVE_BOOKING_STATUSES] },
              },
              select: { id: true },
            });
            if (anotherActiveBooking) throw this.dailyLimitConflict();
          }

          if (targetIsActive && !currentIsActive) {
            await lockSessionSlot(transaction, booking.slotId);
            if (await overlapsActiveBooking(transaction, booking.slot.room, [booking.slot])) {
              throw new ConflictException({
                code: "SLOT_UNAVAILABLE",
                message: "The selected session is no longer available.",
              });
            }
            const acquired = await transaction.sessionSlot.updateMany({
              where: { id: booking.slotId, status: SlotStatus.OPEN },
              data: { status: SlotStatus.RESERVED, version: { increment: 1 } },
            });
            if (acquired.count !== 1) {
              throw new ConflictException({
                code: "SLOT_UNAVAILABLE",
                message: "The selected session is no longer available.",
              });
            }
            await this.blockOverlappingCapacity(transaction, booking.slot, booking.id);
          }

          const updated = await transaction.booking.updateMany({
            where: { id: booking.id, version: input.version, status: booking.status },
            data: {
              status: input.status,
              dailyLimitKey: targetIsActive
                ? dailyLimitKey(booking.customerId, booking.slot.startsAt)
                : null,
              version: { increment: 1 },
            },
          });
          if (updated.count !== 1)
            throw new ConflictException({
              code: "BOOKING_VERSION_CONFLICT",
              message: "The booking changed since it was loaded.",
            });

          if (releasesCapacity(input.status) && currentIsActive) {
            await Promise.all([
              transaction.sessionSlot.updateMany({
                where: { id: booking.slotId, status: SlotStatus.RESERVED },
                data: {
                  status: SlotStatus.OPEN,
                  blockReason: null,
                  blockedByBookingId: null,
                  version: { increment: 1 },
                },
              }),
              this.releaseSiblingBlocks(transaction, booking.id),
            ]);
          }

          await Promise.all([
            transaction.bookingEvent.create({
              data: {
                bookingId: booking.id,
                fromStatus: booking.status,
                toStatus: input.status,
                actorType: "STAFF",
                actorId,
                reason: input.reason?.trim() || null,
                metadata: {},
              },
            }),
            transaction.outboxEvent.create({
              data: {
                aggregateType: "Booking",
                aggregateId: booking.id,
                type: "booking.status-changed",
                payload: { bookingId: booking.id, from: booking.status, to: input.status },
              },
            }),
            transaction.auditEvent.create({
              data: {
                actorType: "STAFF",
                actorId,
                action: "booking.transition",
                targetType: "Booking",
                targetId: booking.id,
                changeSummary: { from: booking.status, to: input.status },
                requestId,
              },
            }),
          ]);
          const result = await transaction.booking.findUnique({
            where: { id: booking.id },
            include: bookingGraph,
          });
          if (!result) throw new Error("booking_reload_failed");
          return this.present(result);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted }
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw this.dailyLimitConflict();
      }
      throw error;
    }
  }

  private upsertCustomer(transaction: Prisma.TransactionClient, input: CreateBookingDto) {
    const normalizedEmail = normalizeCustomerEmail(input.contact.email);
    const normalizedPhone = normalizeCustomerPhone(input.contact.phone);
    return transaction.customer.upsert({
      where: { normalizedEmail_normalizedPhone: { normalizedEmail, normalizedPhone } },
      create: {
        fullName: input.contact.fullName.trim(),
        email: normalizedEmail,
        normalizedEmail,
        phone: input.contact.phone.trim(),
        normalizedPhone,
      },
      update: { fullName: input.contact.fullName.trim(), email: normalizedEmail },
    });
  }

  private async blockOverlappingCapacity(
    transaction: Prisma.TransactionClient,
    slot: BookingGraph["slot"],
    bookingId: string
  ): Promise<void> {
    const groupKey = slot.room.operationalGroupKey;
    await transaction.sessionSlot.updateMany({
      where: {
        id: { not: slot.id },
        status: SlotStatus.OPEN,
        startsAt: { lt: slot.endsAt },
        endsAt: { gt: slot.startsAt },
        room: groupKey ? { operationalGroupKey: groupKey } : { id: slot.roomId },
      },
      data: {
        status: SlotStatus.BLOCKED,
        blockReason: "SIBLING_OVERLAP",
        blockedByBookingId: bookingId,
        version: { increment: 1 },
      },
    });
  }

  private releaseSiblingBlocks(
    transaction: Prisma.TransactionClient,
    bookingId: string
  ): Promise<Prisma.BatchPayload> {
    return transaction.sessionSlot.updateMany({
      where: {
        status: SlotStatus.BLOCKED,
        blockedByBookingId: bookingId,
      },
      data: {
        status: SlotStatus.OPEN,
        blockReason: null,
        blockedByBookingId: null,
        version: { increment: 1 },
      },
    });
  }

  private async hasActiveBookingForInput(input: CreateBookingDto): Promise<boolean> {
    const normalizedEmail = normalizeCustomerEmail(input.contact.email);
    const normalizedPhone = normalizeCustomerPhone(input.contact.phone);
    const [customer, slot] = await Promise.all([
      this.prisma.customer.findUnique({
        where: { normalizedEmail_normalizedPhone: { normalizedEmail, normalizedPhone } },
        select: { id: true },
      }),
      this.prisma.sessionSlot.findUnique({
        where: { id: input.slotId },
        select: { startsAt: true },
      }),
    ]);
    if (!customer || !slot) return false;
    return (
      (await this.prisma.booking.count({
        where: {
          customerId: customer.id,
          businessDate: businessDateValue(slot.startsAt),
          status: { in: [...ACTIVE_BOOKING_STATUSES] },
        },
      })) > 0
    );
  }

  private dailyLimitConflict(): ConflictException {
    return new ConflictException({
      code: "CUSTOMER_DAILY_LIMIT",
      message: "This customer already has an active reservation for that business day.",
    });
  }

  private assertNormalizedPhone(value: string): void {
    const normalized = normalizeCustomerPhone(value);
    if (normalized.length < 8 || normalized.length > 15) {
      throw new UnprocessableEntityException({
        code: "INVALID_PHONE",
        message: "The phone number must contain between 8 and 15 digits.",
      });
    }
  }

  private findByIdempotencyKey(
    client: Pick<Prisma.TransactionClient, "booking">,
    idempotencyKey: string
  ) {
    return client.booking.findUnique({ where: { idempotencyKey }, include: bookingGraph });
  }

  private presentCreateResponse(booking: BookingGraph): CreateBookingResponse {
    return { booking: this.present(booking), manageToken: this.tokenService.create(booking.id) };
  }

  private present(booking: BookingGraph): BookingConfirmation {
    const snapshot = booking.priceSnapshot;
    if (!snapshot) throw new Error("booking_price_snapshot_missing");
    return {
      reference: booking.publicReference,
      status: booking.status,
      room: presentRoomSummary(booking.slot.room, booking.locale, snapshot.unitAmount),
      startsAt: booking.slot.startsAt.toISOString(),
      endsAt: booking.slot.endsAt.toISOString(),
      partySize: booking.partySize,
      locale: booking.locale,
      unitPrice: { currency: "TND", amount: snapshot.unitAmount },
      totalPrice: { currency: "TND", amount: snapshot.totalAmount },
      venue: presentVenue(booking.slot.room.venue),
      createdAt: booking.createdAt.toISOString(),
    };
  }

  private assertIdempotencyKey(key: string): void {
    if (!/^[A-Za-z0-9._:-]{8,128}$/.test(key)) {
      throw new UnprocessableEntityException({
        code: "INVALID_IDEMPOTENCY_KEY",
        message: "A valid Idempotency-Key header is required.",
      });
    }
  }
}

export function createBookingReference(
  startsAt: Date,
  suffix = randomBytes(4).toString("hex").toUpperCase()
): string {
  const date = businessDateString(startsAt).replaceAll("-", "");
  return `TR-${date}-${suffix}`;
}
