import { randomBytes } from "node:crypto";
import { Injectable, NotFoundException, UnprocessableEntityException } from "@nestjs/common";
import type { TeamBuildingLeadResponse } from "@venuepilot/contracts";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";
import type { CreateTeamBuildingLeadDto } from "./team-building.dto";

@Injectable()
export class TeamBuildingService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateTeamBuildingLeadDto): Promise<TeamBuildingLeadResponse> {
    return this.prisma.$transaction(async (transaction) => {
      const venue = await transaction.venue.findFirst({ orderBy: { createdAt: "asc" } });
      if (!venue) {
        throw new NotFoundException({ code: "VENUE_NOT_FOUND", message: "Venue not found." });
      }
      if (
        input.participantCount < venue.teamBuildingMinParticipants ||
        input.participantCount > venue.teamBuildingMaxParticipants
      ) {
        throw new UnprocessableEntityException({
          code: "PARTICIPANT_COUNT_OUT_OF_RANGE",
          message: `Participant count must be between ${venue.teamBuildingMinParticipants} and ${venue.teamBuildingMaxParticipants}.`,
          errors: {
            participantCount: [
              `Choose a value from ${venue.teamBuildingMinParticipants} to ${venue.teamBuildingMaxParticipants}.`,
            ],
          },
        });
      }
      const reference = `TB-${randomBytes(5).toString("hex").toUpperCase()}`;
      const lead = await transaction.teamBuildingLead.create({
        data: {
          reference,
          company: input.company.trim(),
          contactName: input.contactName.trim(),
          email: input.email.trim().toLowerCase(),
          phone: input.phone?.trim() || null,
          participantCount: input.participantCount,
          preferredDate: input.preferredDate
            ? new Date(`${input.preferredDate}T00:00:00.000Z`)
            : null,
          message: input.message?.trim() || null,
          locale: input.locale,
          status: "NEW",
          venueId: venue.id,
        },
      });
      await transaction.outboxEvent.create({
        data: {
          aggregateType: "TeamBuildingLead",
          aggregateId: lead.id,
          type: "team-building.received",
          payload: { leadId: lead.id },
        },
      });
      return { reference, status: "RECEIVED", createdAt: lead.createdAt.toISOString() };
    });
  }
}
