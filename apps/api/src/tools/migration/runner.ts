import { createHmac, randomBytes } from "node:crypto";
import {
  DeliveryStatus,
  MigrationResult,
  Prisma,
  PrismaClient,
  PublicationStatus,
} from "@prisma/client";
import argon2 from "argon2";
import { type Db, type Document, MongoClient } from "mongodb";
import { businessDateValue } from "../../modules/bookings/booking-policy";
import {
  legacyChapterSchema,
  legacyPriceSchema,
  legacyReservationSchema,
  legacySlotSchema,
  normalizeBookingStatus,
  normalizeEmail,
  normalizeLocale,
  normalizePhone,
  normalizeRoomIntensity,
  normalizeSlotStatus,
  parseLegacyDate,
  slugify,
  sourceChecksum,
  stableReference,
} from "./normalize";
import { emptyResult, finalizeReport, writeMigrationReport } from "./report";
import {
  type LegacyCollection,
  type LegacyDocument,
  type MigrationOptions,
  type MigrationReport,
  type QuarantineEntry,
  type ReservationCollection,
  reservationCollections,
} from "./types";

type Transaction = Prisma.TransactionClient;

export class LegacyMigrationRunner {
  private readonly mongo: MongoClient;
  private readonly prisma = new PrismaClient();
  private report!: MigrationReport;

  constructor(private readonly options: MigrationOptions) {
    this.mongo = new MongoClient(options.mongoUri);
  }

  async run(): Promise<MigrationReport> {
    await this.mongo.connect();
    if (!this.options.dryRun) await this.prisma.$connect();
    this.report = {
      migrationVersion: this.options.migrationVersion,
      database: this.options.mongoDatabase,
      dryRun: this.options.dryRun,
      startedAt: new Date().toISOString(),
      completedAt: "",
      collections: {},
      totals: emptyResult(),
      reconciled: false,
      quarantine: [],
    };
    try {
      const database = this.mongo.db(this.options.mongoDatabase);
      for (const collection of this.options.collections) {
        await this.migrateCollection(database, collection);
      }
      if (!this.options.dryRun && this.options.collections.includes("timeslots")) {
        await this.reconcileLegacySlotSemantics(database);
      }
      finalizeReport(this.report);
      await writeMigrationReport(this.report, this.options.reportPath);
      if (!this.report.reconciled) throw new Error("Migration reconciliation failed.");
      return this.report;
    } finally {
      await Promise.all([this.mongo.close(), this.prisma.$disconnect()]);
    }
  }

  private async migrateCollection(database: Db, collection: LegacyCollection): Promise<void> {
    const documents = (await database
      .collection(collection)
      .find({})
      .toArray()) as LegacyDocument[];
    this.report.collections[collection] = { ...emptyResult(), source: documents.length };
    for (const document of documents) {
      const sourceId = document._id.toHexString();
      if (!this.options.dryRun) {
        const prior = await this.prisma.migrationRecord.findUnique({
          where: {
            migrationVersion_sourceCollection_sourceId: {
              migrationVersion: this.options.migrationVersion,
              sourceCollection: collection,
              sourceId,
            },
          },
        });
        if (prior) {
          if (prior.sourceChecksum !== sourceChecksum(document)) {
            this.report.quarantine.push({
              collection,
              sourceId,
              reasonCode: "source_checksum_changed",
              detail: "The source document changed after this migration version was recorded.",
            });
            this.report.collections[collection].quarantined += 1;
          } else {
            this.report.collections[collection].previouslyMigrated += 1;
          }
          continue;
        }
      }
      try {
        if (this.options.dryRun) await this.validateOnly(collection, document);
        else {
          await this.prisma.$transaction(async (transaction) => {
            const target = await this.transform(transaction, collection, document);
            await this.record(
              transaction,
              collection,
              document,
              MigrationResult.MIGRATED,
              target.type,
              target.id
            );
          });
        }
        this.report.collections[collection].migrated += 1;
      } catch (error) {
        const entry: QuarantineEntry = {
          collection,
          sourceId,
          reasonCode: this.reasonCode(error),
          detail: error instanceof Error ? error.message.slice(0, 240) : "Unknown migration error",
        };
        this.report.quarantine.push(entry);
        this.report.collections[collection].quarantined += 1;
        if (!this.options.dryRun) {
          await this.prisma.$transaction((transaction) =>
            this.record(
              transaction,
              collection,
              document,
              MigrationResult.QUARANTINED,
              null,
              null,
              entry.reasonCode
            )
          );
        }
      }
    }
  }

  private async validateOnly(
    collection: LegacyCollection,
    document: LegacyDocument
  ): Promise<void> {
    if (collection === "chapters") legacyChapterSchema.parse(document);
    else if (collection === "prices") legacyPriceSchema.parse(document);
    else if (collection === "timeslots") legacySlotSchema.parse(document);
    else if ((reservationCollections as readonly string[]).includes(collection))
      legacyReservationSchema.parse(document);
    else if (
      collection === "users" &&
      (typeof document.email !== "string" || !document.email.includes("@"))
    ) {
      throw new Error("invalid_staff_email");
    }
    if (collection === "tokens") throw new Error("obsolete_insecure_reset_token");
  }

  private transform(
    transaction: Transaction,
    collection: LegacyCollection,
    document: LegacyDocument
  ) {
    if (collection === "chapters") return this.migrateChapter(transaction, document);
    if (collection === "prices") return this.migratePrice(transaction, document);
    if (collection === "timeslots") return this.migrateSlot(transaction, document);
    if ((reservationCollections as readonly string[]).includes(collection)) {
      return this.migrateReservation(transaction, collection as ReservationCollection, document);
    }
    if (collection === "users") return this.migrateStaffUser(transaction, document);
    if (collection === "notifications") return this.migrateNotification(transaction, document);
    if (collection === "tokens") throw new Error("obsolete_insecure_reset_token");
    if (collection === "scenarios") return this.mapScenario(transaction, document);
    throw new Error("unsupported_collection");
  }

  private async migrateChapter(transaction: Transaction, raw: Document) {
    const source = legacyChapterSchema.parse(raw);
    const venue = await this.venue(transaction);
    const scenario = await this.mongo
      .db(this.options.mongoDatabase)
      .collection("scenarios")
      .findOne({ _id: raw.scenario });
    const maxPlayers = source.maxPlayerNumber ?? source.playerNumber;
    if (!maxPlayers) throw new Error("missing_max_players");
    const existing = await transaction.room.findUnique({ where: { sourceId: source._id } });
    const room = await transaction.room.upsert({
      where: { sourceId: source._id },
      create: {
        venueId: venue.id,
        slug: slugify(source.name, source._id),
        category:
          scenario && typeof scenario.category === "string" ? scenario.category : "Non classé",
        durationMinutes: source.time,
        minPlayers: source.minPlayerNumber ?? 2,
        maxPlayers,
        intensity: normalizeRoomIntensity(source.difficulty),
        successRate: source.percentageOfSuccess ?? null,
        publicationStatus: PublicationStatus.DRAFT,
        operationalGroupKey: `legacy-scenario:${source.scenario}`,
        sourceCollection: "chapters",
        sourceId: source._id,
      },
      update: {
        durationMinutes: source.time,
        minPlayers: source.minPlayerNumber ?? 2,
        maxPlayers,
        intensity: normalizeRoomIntensity(source.difficulty),
        successRate: source.percentageOfSuccess ?? null,
        operationalGroupKey: `legacy-scenario:${source.scenario}`,
        sourceCollection: "chapters",
      },
    });
    if (!existing) {
      await transaction.roomTranslation.create({
        data: {
          roomId: room.id,
          locale: "fr",
          name: source.name,
          synopsis: source.comment || source.description.slice(0, 160) || source.name,
          description: source.description || source.name,
          seoDescription: source.description.slice(0, 160) || source.name,
          expectations: [],
          suitabilityNotes: [],
        },
      });
      if (source.image) {
        await transaction.mediaAsset.create({
          data: {
            roomId: room.id,
            kind: "IMAGE",
            url: source.image,
            alt: { fr: `Affiche de l’expérience ${source.name}` },
            isHero: true,
          },
        });
      }
    }
    return { type: "room", id: room.id };
  }

  private async migratePrice(transaction: Transaction, raw: Document) {
    const source = legacyPriceSchema.parse(raw);
    const venue = await this.venue(transaction);
    const data = {
      venueId: venue.id,
      minPlayers: source.playersCount,
      maxPlayers: source.isAndAbove ? null : source.playersCount,
      unitAmount: Math.round(source.pricePerPerson * 1000),
      currency: source.currency.toUpperCase(),
      effectiveFrom: source.createdAt ?? new Date("2025-01-01T00:00:00.000Z"),
      effectiveTo: null,
      active: true,
      sourceCollection: "prices",
    };
    const rule = await transaction.priceRule.upsert({
      where: { sourceId: source._id },
      create: { ...data, sourceId: source._id },
      update: data,
    });
    return { type: "price_rule", id: rule.id };
  }

  private async migrateSlot(transaction: Transaction, raw: Document) {
    const source = legacySlotSchema.parse(raw);
    const room = await transaction.room.findUnique({ where: { sourceId: source.chapter } });
    if (!room) throw new Error("missing_room_reference");
    const startsAt = parseLegacyDate(source.startTime);
    const endsAt = parseLegacyDate(source.endTime);
    if (endsAt <= startsAt) throw new Error("invalid_slot_range");
    const existing =
      (await transaction.sessionSlot.findUnique({ where: { sourceId: source._id } })) ??
      (await transaction.sessionSlot.findUnique({
        where: { roomId_startsAt: { roomId: room.id, startsAt } },
      }));
    const data = {
      roomId: room.id,
      startsAt,
      endsAt,
      status: normalizeSlotStatus(source.status, source.isAvailable),
      blockReason: source.status === "blocked" ? "legacy_block" : null,
      sourceCollection: "timeslots",
      sourceId: source._id,
    };
    const slot = existing
      ? await transaction.sessionSlot.update({ where: { id: existing.id }, data })
      : await transaction.sessionSlot.create({ data });
    return { type: "session_slot", id: slot.id };
  }

  private async migrateReservation(
    transaction: Transaction,
    collection: ReservationCollection,
    raw: Document
  ) {
    const source = legacyReservationSchema.parse(raw);
    const [room, slot] = await Promise.all([
      transaction.room.findUnique({ where: { sourceId: source.chapter } }),
      transaction.sessionSlot.findUnique({ where: { sourceId: source.timeSlot } }),
    ]);
    if (!room) throw new Error("missing_room_reference");
    if (!slot) throw new Error("missing_slot_reference");
    if (slot.roomId !== room.id) throw new Error("slot_room_mismatch");
    if (source.people < room.minPlayers || source.people > room.maxPlayers)
      throw new Error("party_size_outside_room_capacity");

    const normalizedEmail = normalizeEmail(source.email);
    const normalizedPhone = normalizePhone(source.phone);
    if (!normalizedPhone) throw new Error("invalid_phone");
    const customer = await transaction.customer.upsert({
      where: { normalizedEmail_normalizedPhone: { normalizedEmail, normalizedPhone } },
      create: {
        fullName: source.name,
        email: source.email,
        normalizedEmail,
        phone: source.phone,
        normalizedPhone,
      },
      update: { fullName: source.name },
    });
    const status = normalizeBookingStatus(collection);
    const createdAt =
      source.createdAt ?? new Date(Number.parseInt(source._id.slice(0, 8), 16) * 1000);
    const booking = await transaction.booking.create({
      data: {
        publicReference: stableReference(source._id),
        slotId: slot.id,
        customerId: customer.id,
        contactName: source.name,
        contactEmail: source.email,
        contactPhone: source.phone,
        partySize: source.people,
        locale: normalizeLocale(source.language),
        status,
        businessDate: businessDateValue(slot.startsAt),
        sourceChannel: "MIGRATION",
        policyVersion: "legacy-unconfirmed",
        manageTokenHash: createHmac(
          "sha256",
          process.env.BOOKING_TOKEN_SECRET ?? "local-development-secret-change-me"
        )
          .update(`legacy:${source._id}`)
          .digest("hex"),
        idempotencyKey: `legacy:${collection}:${source._id}`,
        sourceCollection: collection,
        sourceId: source._id,
        createdAt,
      },
    });
    const priceRule = await transaction.priceRule.findFirst({
      where: {
        venueId: room.venueId,
        minPlayers: { lte: source.people },
        OR: [{ maxPlayers: null }, { maxPlayers: { gte: source.people } }],
      },
      orderBy: { minPlayers: "desc" },
    });
    const unitAmount = priceRule?.unitAmount ?? 0;
    await Promise.all([
      transaction.priceSnapshot.create({
        data: {
          bookingId: booking.id,
          priceRuleId: priceRule?.id ?? null,
          unitAmount,
          totalAmount: unitAmount * source.people,
          currency: priceRule?.currency ?? "TND",
          ruleSnapshot: {
            migration: true,
            legacyPriceUnavailable: !priceRule,
            partySize: source.people,
          },
        },
      }),
      transaction.bookingEvent.create({
        data: {
          bookingId: booking.id,
          fromStatus: null,
          toStatus: status,
          actorType: "MIGRATION",
          reason: `Imported from ${collection}`,
          metadata: { sourceId: source._id },
          occurredAt: createdAt,
        },
      }),
    ]);
    return { type: "booking", id: booking.id };
  }

  private async migrateStaffUser(transaction: Transaction, raw: LegacyDocument) {
    if (typeof raw.email !== "string" || !raw.email.includes("@"))
      throw new Error("invalid_staff_email");
    const sourceId = raw._id.toHexString();
    const existing = await transaction.staffUser.findUnique({
      where: { legacySourceId: sourceId },
    });
    const data = {
      fullName: `${String(raw.firstName ?? "Legacy")} ${String(raw.lastName ?? "staff")}`.trim(),
      email: normalizeEmail(raw.email),
      passwordHash: existing?.passwordHash ?? (await argon2.hash(randomBytes(32).toString("hex"))),
      active: false,
      mfaEnabled: false,
    };
    const user = await transaction.staffUser.upsert({
      where: { legacySourceId: sourceId },
      create: { ...data, legacySourceId: sourceId },
      update: data,
    });
    return { type: "staff_user_requires_password_reset", id: user.id };
  }

  private async migrateNotification(transaction: Transaction, raw: LegacyDocument) {
    const sourceBookingId = raw.reservationId?.toString();
    const booking = sourceBookingId
      ? await transaction.booking.findFirst({ where: { sourceId: sourceBookingId } })
      : null;
    const notification = await transaction.notification.create({
      data: {
        bookingId: booking?.id ?? null,
        channel: "STAFF_INBOX",
        template: "legacy.notification",
        status: DeliveryStatus.SENT,
        attempts: 1,
        sentAt: raw.createdAt instanceof Date ? raw.createdAt : null,
      },
    });
    return { type: "notification_metadata", id: notification.id };
  }

  private async mapScenario(transaction: Transaction, raw: LegacyDocument) {
    const chapterIds = (
      await this.mongo
        .db(this.options.mongoDatabase)
        .collection("chapters")
        .find({ scenario: raw._id }, { projection: { _id: 1 } })
        .toArray()
    ).map((chapter) => chapter._id.toString());
    const room = await transaction.room.findFirst({ where: { sourceId: { in: chapterIds } } });
    return { type: "room_category", id: room?.id ?? null };
  }

  private async reconcileLegacySlotSemantics(database: Db): Promise<void> {
    const rawSlots = await database.collection("timeslots").find({}).toArray();
    const groups = new Map<ReturnType<typeof normalizeSlotStatus>, string[]>();
    const parsed = rawSlots.map((raw) => legacySlotSchema.parse(raw));
    for (const slot of parsed) {
      const status = normalizeSlotStatus(slot.status, slot.isAvailable);
      const ids = groups.get(status) ?? [];
      ids.push(slot._id);
      groups.set(status, ids);
    }
    for (const [status, sourceIds] of groups) {
      await this.prisma.sessionSlot.updateMany({
        where: { sourceId: { in: sourceIds } },
        data: {
          status,
          blockReason: status === "BLOCKED" ? "legacy_block" : null,
          blockedByBookingId: null,
        },
      });
    }

    const blocked = parsed.filter((slot) => slot.status === "blocked" && slot.blockedBy);
    const blockerIds = blocked.map((slot) => slot.blockedBy as string);
    const bookings = await this.prisma.booking.findMany({
      where: { sourceId: { in: blockerIds } },
      select: { id: true, sourceId: true },
    });
    const bookingBySource = new Map(bookings.map((booking) => [booking.sourceId, booking.id]));
    for (const slot of blocked) {
      const blockedByBookingId = bookingBySource.get(slot.blockedBy as string);
      if (!blockedByBookingId) continue;
      await this.prisma.sessionSlot.updateMany({
        where: { sourceId: slot._id },
        data: { blockedByBookingId },
      });
    }
  }

  private async venue(transaction: Transaction) {
    const venue = await transaction.venue.findUnique({ where: { slug: "venuepilot-demo" } });
    if (!venue) throw new Error("missing_seed_venue");
    return venue;
  }

  private async record(
    transaction: Transaction,
    collection: LegacyCollection,
    source: LegacyDocument,
    result: MigrationResult,
    targetType: string | null,
    targetId: string | null,
    reasonCode: string | null = null
  ): Promise<void> {
    await transaction.migrationRecord.create({
      data: {
        migrationVersion: this.options.migrationVersion,
        sourceSystem: "legacy-mongodb",
        sourceCollection: collection,
        sourceId: source._id.toHexString(),
        targetType,
        targetId,
        result,
        reasonCode,
        sourceChecksum: sourceChecksum(source),
        metadata: {},
      },
    });
  }

  private reasonCode(error: unknown): string {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
      return "target_unique_conflict";
    if (error instanceof Error && /^[a-z0-9_]+$/.test(error.message)) return error.message;
    if (error instanceof Error && error.name === "ZodError") return "source_validation_failed";
    return "transform_failed";
  }
}
