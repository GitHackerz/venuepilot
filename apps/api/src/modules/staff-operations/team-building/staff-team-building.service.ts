import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import {
  type StaffNote,
  type StaffTeamBuildingLead,
  teamBuildingLeadStatuses,
} from "@venuepilot/contracts";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import { StaffBookingsService } from "../../bookings/staff-bookings.service";
import type {
  CreateStaffNoteDto,
  StaffTeamBuildingQueryDto,
  UpdateStaffTeamBuildingDto,
} from "../staff-operations.dto";

const leadGraph = Prisma.validator<Prisma.TeamBuildingLeadInclude>()({
  owner: true,
  notes: { include: { author: true }, orderBy: { createdAt: "desc" } },
  history: { include: { actor: true }, orderBy: { occurredAt: "asc" } },
});
type LeadGraph = Prisma.TeamBuildingLeadGetPayload<{ include: typeof leadGraph }>;
type LeadStatus = (typeof teamBuildingLeadStatuses)[number];

@Injectable()
export class StaffTeamBuildingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bookingPresenter: StaffBookingsService
  ) {}

  async list(query: StaffTeamBuildingQueryDto) {
    const term = query.query?.trim();
    const where: Prisma.TeamBuildingLeadWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.ownerId ? { ownerId: query.ownerId } : {}),
      ...(term
        ? {
            OR: [
              { reference: { contains: term, mode: "insensitive" } },
              { company: { contains: term, mode: "insensitive" } },
              { contactName: { contains: term, mode: "insensitive" } },
              { email: { contains: term, mode: "insensitive" } },
              { phone: { contains: term } },
            ],
          }
        : {}),
    };
    const [leads, total] = await this.prisma.$transaction([
      this.prisma.teamBuildingLead.findMany({
        where,
        include: leadGraph,
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.teamBuildingLead.count({ where }),
    ]);
    return {
      items: leads.map((lead) => this.present(lead)),
      page: query.page,
      pageSize: query.pageSize,
      total,
    };
  }

  async detail(id: string): Promise<StaffTeamBuildingLead> {
    return this.present(await this.find(id));
  }

  async update(
    id: string,
    input: UpdateStaffTeamBuildingDto,
    actorId: string,
    requestId: string | null
  ): Promise<StaffTeamBuildingLead> {
    await this.prisma.$transaction(async (transaction) => {
      const lead = await transaction.teamBuildingLead.findUnique({ where: { id } });
      if (!lead) throw this.notFound();
      if (input.ownerId) {
        const owner = await transaction.staffUser.findFirst({
          where: { id: input.ownerId, active: true },
          select: { id: true },
        });
        if (!owner) {
          throw new NotFoundException({
            code: "STAFF_OWNER_NOT_FOUND",
            message: "The selected active staff owner was not found.",
          });
        }
      }
      const updated = await transaction.teamBuildingLead.updateMany({
        where: { id, version: input.version },
        data: {
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.ownerId !== undefined ? { ownerId: input.ownerId } : {}),
          version: { increment: 1 },
        },
      });
      if (updated.count !== 1) throw this.versionConflict();
      if (input.status && input.status !== normalizeStatus(lead.status)) {
        await transaction.teamBuildingLeadHistory.create({
          data: {
            leadId: id,
            actorId,
            fromStatus: normalizeStatus(lead.status),
            toStatus: input.status,
            metadata: {},
          },
        });
      }
      await transaction.auditEvent.create({
        data: {
          actorType: "STAFF",
          actorId,
          action: "team-building.update",
          targetType: "TeamBuildingLead",
          targetId: id,
          changeSummary: {
            status: input.status ? { from: normalizeStatus(lead.status), to: input.status } : null,
            ownerChanged: input.ownerId !== undefined && input.ownerId !== lead.ownerId,
          },
          requestId,
        },
      });
    });
    return this.detail(id);
  }

  async addNote(
    id: string,
    input: CreateStaffNoteDto,
    actorId: string,
    requestId: string | null
  ): Promise<StaffNote> {
    if (!(await this.prisma.teamBuildingLead.count({ where: { id } }))) throw this.notFound();
    const note = await this.prisma.$transaction(async (transaction) => {
      const created = await transaction.staffNote.create({
        data: { leadId: id, authorId: actorId, body: input.body.trim() },
        include: { author: true },
      });
      await transaction.auditEvent.create({
        data: {
          actorType: "STAFF",
          actorId,
          action: "team-building.note-create",
          targetType: "TeamBuildingLead",
          targetId: id,
          changeSummary: { noteId: created.id },
          requestId,
        },
      });
      return created;
    });
    return this.bookingPresenter.presentNote(note);
  }

  private async find(id: string): Promise<LeadGraph> {
    const lead = await this.prisma.teamBuildingLead.findUnique({
      where: { id },
      include: leadGraph,
    });
    if (!lead) throw this.notFound();
    return lead;
  }

  private present(lead: LeadGraph): StaffTeamBuildingLead {
    return {
      id: lead.id,
      reference: lead.reference,
      company: lead.company,
      contactName: lead.contactName,
      email: lead.email,
      phone: lead.phone,
      participantCount: lead.participantCount,
      preferredDate: lead.preferredDate?.toISOString().slice(0, 10) ?? null,
      message: lead.message,
      locale: lead.locale,
      status: normalizeStatus(lead.status),
      owner: lead.owner ? { id: lead.owner.id, fullName: lead.owner.fullName } : null,
      version: lead.version,
      notes: lead.notes.map((note) => this.bookingPresenter.presentNote(note)),
      history: lead.history.map((entry) => ({
        id: entry.id,
        fromStatus: entry.fromStatus ? normalizeStatus(entry.fromStatus) : null,
        toStatus: normalizeStatus(entry.toStatus),
        actorName: entry.actor.fullName,
        occurredAt: entry.occurredAt.toISOString(),
      })),
      createdAt: lead.createdAt.toISOString(),
      updatedAt: lead.updatedAt.toISOString(),
    };
  }

  private notFound(): NotFoundException {
    return new NotFoundException({
      code: "TEAM_BUILDING_LEAD_NOT_FOUND",
      message: "Lead not found.",
    });
  }

  private versionConflict(): ConflictException {
    return new ConflictException({
      code: "VERSION_CONFLICT",
      message: "The lead changed since it was loaded.",
    });
  }
}

function normalizeStatus(value: string): LeadStatus {
  if (value === "RECEIVED") return "NEW";
  return teamBuildingLeadStatuses.includes(value as LeadStatus) ? (value as LeadStatus) : "NEW";
}
