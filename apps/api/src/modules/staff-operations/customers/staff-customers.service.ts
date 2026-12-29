import { Injectable, NotFoundException } from "@nestjs/common";
import { BookingStatus, Prisma } from "@prisma/client";
import type { StaffCustomerDetail, StaffCustomerSummary, StaffNote } from "@venuepilot/contracts";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import {
  type StaffBookingGraph,
  StaffBookingsService,
  staffBookingGraph,
} from "../../bookings/staff-bookings.service";
import type { CreateStaffNoteDto, StaffCustomersQueryDto } from "../staff-operations.dto";

const visitStatuses = [BookingStatus.COMPLETED] as const;
const upcomingStatuses = [
  BookingStatus.PENDING,
  BookingStatus.CONFIRMED,
  BookingStatus.CHECKED_IN,
] as const;

@Injectable()
export class StaffCustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bookingPresenter: StaffBookingsService
  ) {}

  async list(query: StaffCustomersQueryDto) {
    const term = query.query?.trim();
    const where: Prisma.CustomerWhereInput = term
      ? {
          OR: [
            { fullName: { contains: term, mode: "insensitive" } },
            { email: { contains: term, mode: "insensitive" } },
            { phone: { contains: term } },
            { bookings: { some: { publicReference: { contains: term, mode: "insensitive" } } } },
          ],
        }
      : {};
    const [customers, total] = await this.prisma.$transaction([
      this.prisma.customer.findMany({
        where,
        include: { _count: { select: { bookings: true } } },
        orderBy: [{ updatedAt: "desc" }, { fullName: "asc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.customer.count({ where }),
    ]);
    const customerIds = customers.map(({ id }) => id);
    const [upcoming, previous] = customerIds.length
      ? await Promise.all([
          this.prisma.booking.findMany({
            where: {
              customerId: { in: customerIds },
              status: { in: [...upcomingStatuses] },
              slot: { startsAt: { gte: new Date() } },
            },
            include: staffBookingGraph,
            orderBy: { slot: { startsAt: "asc" } },
          }),
          this.prisma.booking.findMany({
            where: {
              customerId: { in: customerIds },
              status: { in: [...visitStatuses] },
              slot: { startsAt: { lt: new Date() } },
            },
            select: { customerId: true, slot: { select: { startsAt: true } } },
            orderBy: { slot: { startsAt: "desc" } },
          }),
        ])
      : [[], []];
    const nextByCustomer = firstByCustomer(upcoming);
    const previousByCustomer = new Map<string, Date>();
    for (const booking of previous) {
      if (!previousByCustomer.has(booking.customerId)) {
        previousByCustomer.set(booking.customerId, booking.slot.startsAt);
      }
    }
    return {
      items: customers.map((customer): StaffCustomerSummary => {
        const upcomingBooking = nextByCustomer.get(customer.id);
        return {
          id: customer.id,
          fullName: customer.fullName,
          email: customer.email,
          phone: customer.phone,
          // This count intentionally includes every canonical booking record.
          bookingCount: customer._count.bookings,
          lastVisit: previousByCustomer.get(customer.id)?.toISOString() ?? null,
          upcomingBooking: upcomingBooking
            ? this.bookingPresenter.presentSummary(upcomingBooking)
            : null,
        };
      }),
      page: query.page,
      pageSize: query.pageSize,
      total,
    };
  }

  async detail(id: string): Promise<StaffCustomerDetail> {
    const customer = await this.prisma.customer.findUnique({
      where: { id },
      include: {
        bookings: {
          include: staffBookingGraph,
          orderBy: { slot: { startsAt: "desc" } },
          take: 200,
        },
        staffNotes: { include: { author: true }, orderBy: { createdAt: "desc" } },
        _count: { select: { bookings: true } },
      },
    });
    if (!customer) throw this.notFound();
    const completedVisits = await this.prisma.booking.findMany({
      where: { customerId: id, status: BookingStatus.COMPLETED },
      include: { slot: { include: { room: { include: { translations: true } } } } },
      orderBy: { slot: { startsAt: "desc" } },
    });
    const now = new Date();
    const upcoming = customer.bookings
      .filter(
        (booking) =>
          booking.slot.startsAt >= now && upcomingStatuses.includes(booking.status as never)
      )
      .sort((left, right) => +left.slot.startsAt - +right.slot.startsAt);
    const past = customer.bookings.filter((booking) => !upcoming.includes(booking));
    const rooms = new Map<string, { id: string; slug: string; name: string }>();
    for (const booking of completedVisits) {
      const room = booking.slot.room;
      rooms.set(room.id, {
        id: room.id,
        slug: room.slug,
        name: room.translations.find(({ locale }) => locale === "fr")?.name ?? room.slug,
      });
    }
    return {
      id: customer.id,
      fullName: customer.fullName,
      email: customer.email,
      phone: customer.phone,
      bookingCount: customer._count.bookings,
      lastVisit: completedVisits[0]?.slot.startsAt.toISOString() ?? null,
      upcomingBooking: upcoming[0] ? this.bookingPresenter.presentSummary(upcoming[0]) : null,
      upcomingBookings: upcoming.map((booking) => this.bookingPresenter.presentSummary(booking)),
      pastBookings: past.map((booking) => this.bookingPresenter.presentSummary(booking)),
      roomsPlayed: [...rooms.values()],
      notes: customer.staffNotes.map((note) => this.bookingPresenter.presentNote(note)),
      createdAt: customer.createdAt.toISOString(),
      updatedAt: customer.updatedAt.toISOString(),
    };
  }

  async addNote(
    id: string,
    input: CreateStaffNoteDto,
    actorId: string,
    requestId: string | null
  ): Promise<StaffNote> {
    const customer = await this.prisma.customer.findUnique({ where: { id }, select: { id: true } });
    if (!customer) throw this.notFound();
    const note = await this.prisma.$transaction(async (transaction) => {
      const created = await transaction.staffNote.create({
        data: { customerId: id, authorId: actorId, body: input.body.trim() },
        include: { author: true },
      });
      await transaction.auditEvent.create({
        data: {
          actorType: "STAFF",
          actorId,
          action: "customer.note-create",
          targetType: "Customer",
          targetId: id,
          changeSummary: { noteId: created.id },
          requestId,
        },
      });
      return created;
    });
    return this.bookingPresenter.presentNote(note);
  }

  private notFound(): NotFoundException {
    return new NotFoundException({ code: "CUSTOMER_NOT_FOUND", message: "Customer not found." });
  }
}

function firstByCustomer(bookings: StaffBookingGraph[]): Map<string, StaffBookingGraph> {
  const result = new Map<string, StaffBookingGraph>();
  for (const booking of bookings) {
    if (!result.has(booking.customerId)) result.set(booking.customerId, booking);
  }
  return result;
}
