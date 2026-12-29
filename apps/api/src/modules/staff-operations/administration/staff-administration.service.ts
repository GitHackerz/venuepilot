import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Prisma } from "@prisma/client";
import type { IntegrationStatus, StaffAuditEvent, StaffVenueSettings } from "@venuepilot/contracts";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import type { AuditQueryDto, UpdateVenueSettingsDto } from "../staff-operations.dto";

@Injectable()
export class StaffAdministrationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService
  ) {}

  async integrations(): Promise<IntegrationStatus[]> {
    const [lastDelivery, lastOutbox] = await Promise.all([
      this.prisma.notification.findFirst({ orderBy: { updatedAt: "desc" } }),
      this.prisma.outboxEvent.findFirst({ orderBy: { createdAt: "desc" } }),
    ]);
    const localSink = this.config.get<boolean>("OUTBOX_WORKER_ENABLED") ?? false;
    return [
      {
        key: "EMAIL",
        label: "E-mail",
        supported: true,
        configured: false,
        healthy: null,
        lastEventAt: lastDelivery?.updatedAt.toISOString() ?? null,
        detail: localSink
          ? "Un collecteur local de développement est actif; aucun fournisseur de production n’est configuré."
          : "Le pipeline durable existe, mais aucun fournisseur de production n’est configuré.",
      },
      {
        key: "GOOGLE_CALENDAR",
        label: "Google Calendar",
        supported: false,
        configured: false,
        healthy: null,
        lastEventAt: null,
        detail: "Aucune intégration approuvée n’est implémentée.",
      },
      {
        key: "WHATSAPP",
        label: "WhatsApp",
        supported: false,
        configured: false,
        healthy: null,
        lastEventAt: null,
        detail: "Aucune intégration approuvée n’est implémentée.",
      },
      {
        key: "KONNECT",
        label: "Konnect",
        supported: false,
        configured: false,
        healthy: null,
        lastEventAt: null,
        detail: "Aucun flux de paiement n’est implémenté.",
      },
      {
        key: "WEB_PUSH",
        label: "Notifications mobiles",
        supported: true,
        configured: false,
        healthy: null,
        lastEventAt: lastOutbox?.createdAt.toISOString() ?? null,
        detail:
          "Les abonnements sont persistés; les clés VAPID et le fournisseur restent à configurer.",
      },
    ];
  }

  async audit(query: AuditQueryDto) {
    const where: Prisma.AuditEventWhereInput = {
      ...(query.actorId ? { actorId: query.actorId } : {}),
      ...(query.action ? { action: { contains: query.action, mode: "insensitive" } } : {}),
      ...(query.targetType
        ? { targetType: { contains: query.targetType, mode: "insensitive" } }
        : {}),
      ...(query.dateFrom || query.dateTo
        ? {
            createdAt: {
              ...(query.dateFrom ? { gte: new Date(`${query.dateFrom}T00:00:00.000Z`) } : {}),
              ...(query.dateTo ? { lt: dayAfter(new Date(`${query.dateTo}T00:00:00.000Z`)) } : {}),
            },
          }
        : {}),
    };
    const [events, total] = await this.prisma.$transaction([
      this.prisma.auditEvent.findMany({
        where,
        include: { staffActor: { select: { id: true, fullName: true } } },
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.auditEvent.count({ where }),
    ]);
    return {
      items: events.map(
        (event): StaffAuditEvent => ({
          id: event.id,
          actorType: event.actorType,
          actor: event.staffActor,
          action: event.action,
          targetType: event.targetType,
          targetId: event.targetId,
          changeSummary: jsonObject(event.changeSummary),
          requestId: event.requestId,
          createdAt: event.createdAt.toISOString(),
        })
      ),
      page: query.page,
      pageSize: query.pageSize,
      total,
    };
  }

  async venue(): Promise<StaffVenueSettings> {
    const venue = await this.prisma.venue.findFirst({ orderBy: { createdAt: "asc" } });
    if (!venue) throw this.venueNotFound();
    return presentVenueSettings(venue);
  }

  async updateVenue(
    input: UpdateVenueSettingsDto,
    actorId: string,
    requestId: string | null
  ): Promise<StaffVenueSettings> {
    const venue = await this.prisma.venue.findFirst({ orderBy: { createdAt: "asc" } });
    if (!venue) throw this.venueNotFound();
    const teamBuildingMinParticipants =
      input.teamBuildingMinParticipants ?? venue.teamBuildingMinParticipants;
    const teamBuildingMaxParticipants =
      input.teamBuildingMaxParticipants ?? venue.teamBuildingMaxParticipants;
    if (teamBuildingMaxParticipants < teamBuildingMinParticipants) {
      throw new UnprocessableEntityException({
        code: "INVALID_TEAM_BUILDING_POLICY",
        message: "The maximum participant count must be greater than or equal to the minimum.",
      });
    }
    const updated = await this.prisma.$transaction(async (transaction) => {
      const result = await transaction.venue.updateMany({
        where: { id: venue.id, version: input.version },
        data: {
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.city !== undefined ? { city: input.city.trim() } : {}),
          ...(input.neighborhood !== undefined ? { neighborhood: input.neighborhood.trim() } : {}),
          ...(input.streetAddress !== undefined
            ? { streetAddress: input.streetAddress?.trim() || null }
            : {}),
          ...(input.phone !== undefined ? { phone: input.phone.trim() } : {}),
          ...(input.email !== undefined
            ? { email: input.email?.trim().toLowerCase() || null }
            : {}),
          ...(input.mapUrl !== undefined ? { mapUrl: input.mapUrl } : {}),
          ...(input.teamBuildingMinParticipants !== undefined
            ? { teamBuildingMinParticipants }
            : {}),
          ...(input.teamBuildingMaxParticipants !== undefined
            ? { teamBuildingMaxParticipants }
            : {}),
          version: { increment: 1 },
        },
      });
      if (!result.count) {
        throw new ConflictException({
          code: "VERSION_CONFLICT",
          message: "Venue settings changed since they were loaded.",
        });
      }
      await transaction.auditEvent.create({
        data: {
          actorType: "STAFF",
          actorId,
          action: "settings.venue-update",
          targetType: "Venue",
          targetId: venue.id,
          changeSummary: { fields: Object.keys(input).filter((key) => key !== "version") },
          requestId,
        },
      });
      return transaction.venue.findUniqueOrThrow({ where: { id: venue.id } });
    });
    return presentVenueSettings(updated);
  }

  private venueNotFound(): NotFoundException {
    return new NotFoundException({ code: "VENUE_NOT_FOUND", message: "Venue not found." });
  }
}

function presentVenueSettings(venue: {
  id: string;
  slug: string;
  name: string;
  countryCode: string;
  city: string;
  neighborhood: string;
  streetAddress: string | null;
  timezone: string;
  phone: string;
  email: string | null;
  mapUrl: string;
  latitude: number | null;
  longitude: number | null;
  teamBuildingMinParticipants: number;
  teamBuildingMaxParticipants: number;
  version: number;
  updatedAt: Date;
}): StaffVenueSettings {
  return {
    ...venue,
    updatedAt: venue.updatedAt.toISOString(),
  };
}

function jsonObject(value: Prisma.JsonValue): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function dayAfter(value: Date): Date {
  const result = new Date(value);
  result.setUTCDate(result.getUTCDate() + 1);
  return result;
}
