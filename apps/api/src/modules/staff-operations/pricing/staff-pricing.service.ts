import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { StaffPriceVersion, StaffPricing } from "@venuepilot/contracts";
import { formatInTimeZone } from "date-fns-tz";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import { BOOKING_TIMEZONE } from "../../bookings/booking-policy";
import type { CreatePriceVersionDto } from "../staff-operations.dto";

@Injectable()
export class StaffPricingService {
  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<StaffPricing> {
    const venue = await this.prisma.venue.findFirst({ orderBy: { createdAt: "asc" } });
    if (!venue) throw this.venueNotFound();
    const [rules, bookingsWithSnapshots] = await Promise.all([
      this.prisma.priceRule.findMany({
        where: { venueId: venue.id },
        orderBy: [{ effectiveFrom: "desc" }, { minPlayers: "asc" }],
      }),
      this.prisma.priceSnapshot.count(),
    ]);
    const versions = groupVersions(rules);
    const today = formatInTimeZone(new Date(), BOOKING_TIMEZONE, "yyyy-MM-dd");
    return {
      current:
        versions.find(
          (version) =>
            version.active &&
            version.effectiveFrom <= today &&
            (!version.effectiveTo || version.effectiveTo >= today)
        ) ?? null,
      scheduled: versions
        .filter((version) => version.active && version.effectiveFrom > today)
        .sort((left, right) => left.effectiveFrom.localeCompare(right.effectiveFrom)),
      history: versions.filter(
        (version) => !version.active || Boolean(version.effectiveTo && version.effectiveTo < today)
      ),
      bookingsWithSnapshots,
    };
  }

  async createVersion(
    input: CreatePriceVersionDto,
    actorId: string,
    requestId: string | null
  ): Promise<StaffPricing> {
    const today = formatInTimeZone(new Date(), BOOKING_TIMEZONE, "yyyy-MM-dd");
    if (input.effectiveFrom <= today) {
      throw new UnprocessableEntityException({
        code: "PRICE_VERSION_MUST_BE_FUTURE",
        message: "A new price version must start after the current business date.",
      });
    }
    const sortedInput = [...input.tiers].sort((left, right) => left.minPlayers - right.minPlayers);
    await this.prisma.$transaction(
      async (transaction) => {
        const venue = await transaction.venue.findFirst({ orderBy: { createdAt: "asc" } });
        if (!venue) throw this.venueNotFound();
        const effectiveFrom = dateValue(input.effectiveFrom);
        const duplicate = await transaction.priceRule.count({
          where: { venueId: venue.id, effectiveFrom },
        });
        if (duplicate) {
          throw new ConflictException({
            code: "PRICE_VERSION_EXISTS",
            message: "A price version already starts on this date.",
          });
        }
        const previousStart = await transaction.priceRule.findFirst({
          where: { venueId: venue.id, effectiveFrom: { lt: effectiveFrom }, active: true },
          orderBy: { effectiveFrom: "desc" },
          select: { effectiveFrom: true },
        });
        if (!previousStart) {
          throw new UnprocessableEntityException({
            code: "PRICE_TEMPLATE_NOT_FOUND",
            message: "No approved price tier structure exists to version.",
          });
        }
        const template = await transaction.priceRule.findMany({
          where: { venueId: venue.id, effectiveFrom: previousStart.effectiveFrom, active: true },
          orderBy: { minPlayers: "asc" },
        });
        assertSameTierStructure(sortedInput, template);
        const nextStart = await transaction.priceRule.findFirst({
          where: { venueId: venue.id, effectiveFrom: { gt: effectiveFrom }, active: true },
          orderBy: { effectiveFrom: "asc" },
          select: { effectiveFrom: true },
        });
        const previousEnd = previousDate(input.effectiveFrom);
        await transaction.priceRule.updateMany({
          where: { venueId: venue.id, effectiveFrom: previousStart.effectiveFrom, active: true },
          data: { effectiveTo: dateValue(previousEnd) },
        });
        const effectiveTo = nextStart
          ? dateValue(previousDate(nextStart.effectiveFrom.toISOString().slice(0, 10)))
          : null;
        await transaction.priceRule.createMany({
          data: sortedInput.map((tier) => ({
            venueId: venue.id,
            minPlayers: tier.minPlayers,
            maxPlayers: tier.maxPlayers ?? null,
            unitAmount: tier.unitAmount,
            currency: tier.currency,
            effectiveFrom,
            effectiveTo,
            active: true,
          })),
        });
        await transaction.auditEvent.create({
          data: {
            actorType: "STAFF",
            actorId,
            action: "pricing.version-create",
            targetType: "PriceRule",
            targetId: null,
            changeSummary: {
              venueId: venue.id,
              effectiveFrom: input.effectiveFrom,
              tierCount: sortedInput.length,
            },
            requestId,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
    return this.get();
  }

  private venueNotFound(): NotFoundException {
    return new NotFoundException({ code: "VENUE_NOT_FOUND", message: "Venue not found." });
  }
}

function groupVersions(
  rules: Array<{
    id: string;
    minPlayers: number;
    maxPlayers: number | null;
    unitAmount: number;
    currency: string;
    effectiveFrom: Date;
    effectiveTo: Date | null;
    active: boolean;
  }>
): StaffPriceVersion[] {
  const groups = new Map<string, StaffPriceVersion>();
  for (const rule of rules) {
    const effectiveFrom = rule.effectiveFrom.toISOString().slice(0, 10);
    const current = groups.get(effectiveFrom) ?? {
      effectiveFrom,
      effectiveTo: rule.effectiveTo?.toISOString().slice(0, 10) ?? null,
      active: rule.active,
      tiers: [],
    };
    current.active = current.active && rule.active;
    current.tiers.push({
      id: rule.id,
      minPlayers: rule.minPlayers,
      maxPlayers: rule.maxPlayers,
      pricePerPlayer: { currency: "TND", amount: rule.unitAmount },
      effectiveFrom,
      effectiveTo: rule.effectiveTo?.toISOString().slice(0, 10) ?? null,
    });
    groups.set(effectiveFrom, current);
  }
  return [...groups.values()].sort((left, right) =>
    right.effectiveFrom.localeCompare(left.effectiveFrom)
  );
}

function assertSameTierStructure(
  input: CreatePriceVersionDto["tiers"],
  template: Array<{ minPlayers: number; maxPlayers: number | null; currency: string }>
): void {
  const same =
    input.length === template.length &&
    input.every(
      (tier, index) =>
        tier.minPlayers === template[index]?.minPlayers &&
        (tier.maxPlayers ?? null) === template[index]?.maxPlayers &&
        tier.currency === template[index]?.currency
    );
  if (!same) {
    throw new UnprocessableEntityException({
      code: "PRICE_TIER_STRUCTURE_FROZEN",
      message: "The approved player tier boundaries and currency cannot be changed.",
    });
  }
}

function dateValue(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

function previousDate(date: string): string {
  const value = dateValue(date);
  value.setUTCDate(value.getUTCDate() - 1);
  return value.toISOString().slice(0, 10);
}
