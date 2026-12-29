import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { PrismaClient, type SlotStatus } from "@prisma/client";
import { formatInTimeZone } from "date-fns-tz";
import { type Document, MongoClient } from "mongodb";
import {
  BOOKING_TIMEZONE,
  normalizeCustomerEmail,
  normalizeCustomerPhone,
} from "../../modules/bookings/booking-policy";
import {
  legacyReservationSchema,
  legacySlotSchema,
  normalizeBookingStatus,
  normalizeLocale,
  normalizeSlotStatus,
} from "../migration/normalize";
import { reservationCollections } from "../migration/types";

const prisma = new PrismaClient();
const mongo = new MongoClient(process.env.LEGACY_MONGO_URI ?? "mongodb://127.0.0.1:27018");
const databaseName = process.env.LEGACY_MONGO_DATABASE ?? "test";
const migrationVersion = process.env.MIGRATION_VERSION ?? "restored-copy-v1";
const outputDirectory = resolve(process.argv[2] ?? "reports/parity");

function hash(value: string): string {
  return `sha256:${createHash("sha256").update(value).digest("hex").slice(0, 12)}`;
}

function countBy<T extends string>(values: T[]): Record<T, number> {
  const counts = {} as Record<T, number>;
  for (const value of values) counts[value] = (counts[value] ?? 0) + 1;
  return counts;
}

function legacyPublicState(slot: {
  isAvailable: boolean;
  _id: string;
}): "available" | "pending" | "unavailable" {
  if (!slot.isAvailable) return "unavailable";
  return pendingSlotIds.has(slot._id) ? "pending" : "available";
}

const pendingSlotIds = new Set<string>();

async function availabilityReport(database: ReturnType<MongoClient["db"]>) {
  const [rawSlots, pending, targetSlots] = await Promise.all([
    database.collection("timeslots").find({}).toArray(),
    database
      .collection("reservations")
      .find({}, { projection: { timeSlot: 1 } })
      .toArray(),
    prisma.sessionSlot.findMany({
      where: { sourceId: { not: null } },
      select: {
        sourceId: true,
        status: true,
        startsAt: true,
        room: { select: { sourceId: true } },
        bookings: {
          where: { status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN"] } },
          select: { status: true },
          take: 1,
        },
      },
    }),
  ]);
  for (const item of pending) {
    if (item.timeSlot) pendingSlotIds.add(String(item.timeSlot));
  }
  const targetBySource = new Map(targetSlots.map((slot) => [slot.sourceId, slot]));
  const sourceSlots = rawSlots.map((raw) => legacySlotSchema.parse(raw));
  const mismatches: Array<Record<string, unknown>> = [];
  const presentationDifferences: Array<Record<string, unknown>> = [];
  let matched = 0;
  for (const slot of sourceSlots) {
    const target = targetBySource.get(slot._id);
    if (!target) {
      mismatches.push({ sourceId: slot._id, kind: "missing_target_slot" });
      continue;
    }
    matched += 1;
    const expected = normalizeSlotStatus(slot.status, slot.isAvailable);
    if (target.status !== expected) {
      mismatches.push({
        sourceId: slot._id,
        kind: "canonical_state",
        legacyStatus: slot.status,
        legacyIsAvailable: slot.isAvailable,
        expected,
        actual: target.status,
      });
    }
    const oldState = legacyPublicState(slot);
    const newState =
      target.status === "OPEN"
        ? "available"
        : target.status === "UNAVAILABLE"
          ? "unavailable"
          : target.status === "BLOCKED"
            ? "blocked"
            : target.bookings[0]?.status === "PENDING"
              ? "pending"
              : "booked";
    if (oldState !== newState) {
      presentationDifferences.push({
        sourceId: slot._id,
        kind: "status_label_only",
        legacyPublicState: oldState,
        rebuiltPublicState: newState,
        onlineBookableMatches: (oldState === "available") === (newState === "available"),
      });
    }
  }

  const representativeDates = ["2026-09-08", "2026-09-12", "2026-09-30"];
  const now = new Date();
  const today = formatInTimeZone(now, BOOKING_TIMEZONE, "yyyy-MM-dd");
  const comparisons = representativeDates.map((date) => {
    const forDate = sourceSlots.filter(
      (slot) => formatInTimeZone(new Date(slot.startTime), BOOKING_TIMEZONE, "yyyy-MM-dd") === date
    );
    const byRoom = new Map<string, typeof forDate>();
    for (const slot of forDate) {
      const current = byRoom.get(slot.chapter) ?? [];
      current.push(slot);
      byRoom.set(slot.chapter, current);
    }
    let outcomeMismatches = 0;
    let phoneOnly = 0;
    for (const slots of byRoom.values()) {
      slots.sort((left, right) => +new Date(left.startTime) - +new Date(right.startTime));
      const future =
        date === today ? slots.filter((slot) => +new Date(slot.startTime) > +now) : slots;
      for (const [index, slot] of future.entries()) {
        const target = targetBySource.get(slot._id);
        if (!target) continue;
        const legacyPhoneOnly = date === today && index === 0;
        const newPhoneOnly = date === today && index === 0;
        if (legacyPhoneOnly) phoneOnly += 1;
        const oldBookable = legacyPublicState(slot) === "available" && !legacyPhoneOnly;
        const newBookable = target.status === "OPEN" && !newPhoneOnly;
        if (oldBookable !== newBookable) outcomeMismatches += 1;
      }
    }
    return {
      date,
      legacySlots: forDate.length,
      matchedTargetSlots: forDate.filter((slot) => targetBySource.has(slot._id)).length,
      phoneOnlySlots: phoneOnly,
      onlineBookabilityMismatches: outcomeMismatches,
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    timezone: BOOKING_TIMEZONE,
    sourceSlots: sourceSlots.length,
    targetSlots: targetSlots.length,
    matched,
    legacyRawStates: countBy(sourceSlots.map((slot) => `${slot.status}/${slot.isAvailable}`)),
    targetCanonicalStates: countBy(targetSlots.map((slot) => slot.status as SlotStatus)),
    canonicalMismatchCount: mismatches.length,
    mismatches,
    presentationDifferenceCount: presentationDifferences.length,
    presentationDifferences,
    representativeDates: comparisons,
    interpretation: {
      legacyApi:
        "Returned all chapter/day slots; isAvailable=false was presented as unavailable and a live pending reservation as pending.",
      rebuiltApi:
        "Returns every canonical state, permits only OPEN/AVAILABLE slots online, and marks the first future slot per room PHONE_ONLY on the current Africa/Tunis day.",
    },
  };
}

async function historicalReport(database: ReturnType<MongoClient["db"]>) {
  const samples: Array<Record<string, unknown>> = [];
  const rawSlots = await database.collection("timeslots").find({}).toArray();
  const slotBySource = new Map(rawSlots.map((slot) => [String(slot._id), slot]));
  const duplicateGroups = new Map<string, string[]>();
  for (const collection of reservationCollections) {
    const [raw, targets] = await Promise.all([
      database.collection(collection).find({}).sort({ _id: 1 }).toArray(),
      prisma.booking.findMany({
        where: { sourceCollection: collection },
        include: { slot: { include: { room: true } }, priceSnapshot: true },
      }),
    ]);
    const targetBySource = new Map(targets.map((target) => [target.sourceId, target]));
    const picked = new Map<string, Document>();
    const coverage = new Set<string>();
    for (const document of raw) {
      const chapterId = String(document.chapter ?? "missing");
      const sourceId = String(document._id);
      const outcome = targetBySource.has(sourceId) ? "migrated" : "quarantined";
      const coverageKey = `${chapterId}:${outcome}`;
      if (!coverage.has(coverageKey)) {
        picked.set(sourceId, document);
        coverage.add(coverageKey);
      }
      const email = typeof document.email === "string" ? document.email : "";
      const phone = String(document.phone ?? "");
      if (
        (email !== normalizeCustomerEmail(email) || phone !== normalizeCustomerPhone(phone)) &&
        !coverage.has(`normalization-example:${outcome}`)
      ) {
        picked.set(sourceId, document);
        coverage.add(`normalization-example:${outcome}`);
      }
      if (collection === "reservations" || collection === "approvedreservations") {
        const source = legacyReservationSchema.parse(document);
        const sourceSlot = slotBySource.get(source.timeSlot);
        if (sourceSlot) {
          const slot = legacySlotSchema.parse(sourceSlot);
          const day = formatInTimeZone(new Date(slot.startTime), BOOKING_TIMEZONE, "yyyy-MM-dd");
          const identity = `${normalizeCustomerEmail(source.email)}|${normalizeCustomerPhone(
            source.phone
          )}|${day}`;
          const ids = duplicateGroups.get(identity) ?? [];
          ids.push(source._id);
          duplicateGroups.set(identity, ids);
        }
      }
    }
    for (const document of picked.values()) {
      const source = legacyReservationSchema.parse(document);
      const target = targetBySource.get(source._id) ?? null;
      const sourceSlot = slotBySource.get(source.timeSlot) ?? null;
      const slot = sourceSlot ? legacySlotSchema.parse(sourceSlot) : null;
      const expectedUnit = source.people === 2 ? 40_000 : source.people === 3 ? 35_000 : 30_000;
      samples.push({
        sourceCollection: collection,
        sourceId: source._id,
        expectedStatus: normalizeBookingStatus(collection),
        legacy: {
          scenarioId: source.scenario,
          chapterId: source.chapter,
          slotId: source.timeSlot,
          slotFound: Boolean(slot),
          startsAt: slot ? new Date(slot.startTime).toISOString() : null,
          endsAt: slot ? new Date(slot.endTime).toISOString() : null,
          people: source.people,
          locale: normalizeLocale(source.language),
          createdAt: source.createdAt?.toISOString() ?? null,
          contact: {
            nameHash: hash(source.name.trim()),
            emailHash: hash(normalizeCustomerEmail(source.email)),
            phoneHash: hash(normalizeCustomerPhone(source.phone)),
            normalizationChanged:
              source.email !== normalizeCustomerEmail(source.email) ||
              source.phone !== normalizeCustomerPhone(source.phone),
          },
          inferredUnitAmount: expectedUnit,
        },
        rebuilt: target
          ? {
              bookingId: target.id,
              status: target.status,
              chapterId: target.slot.room.sourceId,
              slotId: target.slot.sourceId,
              startsAt: target.slot.startsAt.toISOString(),
              endsAt: target.slot.endsAt.toISOString(),
              people: target.partySize,
              locale: target.locale,
              createdAt: target.createdAt.toISOString(),
              contactMatches: {
                name: hash(target.contactName.trim()) === hash(source.name.trim()),
                email:
                  hash(normalizeCustomerEmail(target.contactEmail)) ===
                  hash(normalizeCustomerEmail(source.email)),
                phone:
                  hash(normalizeCustomerPhone(target.contactPhone)) ===
                  hash(normalizeCustomerPhone(source.phone)),
              },
              unitAmount: target.priceSnapshot?.unitAmount ?? null,
            }
          : null,
        result: target
          ? target.status === normalizeBookingStatus(collection) &&
            target.slot.room.sourceId === source.chapter &&
            target.slot.sourceId === source.timeSlot &&
            target.partySize === source.people
            ? "MATCH"
            : "MISMATCH"
          : "QUARANTINED_OR_MISSING",
      });
    }
  }
  const duplicateActiveCustomerDays = [...duplicateGroups.entries()]
    .filter(([, ids]) => ids.length > 1)
    .map(([identity, ids]) => {
      const [email, phone, businessDate] = identity.split("|");
      return {
        customerFingerprint: hash(`${email}|${phone}`),
        businessDate,
        activeCount: ids.length,
        sourceIds: ids,
      };
    });
  return {
    generatedAt: new Date().toISOString(),
    piiPolicy:
      "Names, emails and phones are represented only by truncated SHA-256 fingerprints and equality booleans.",
    sampleCount: samples.length,
    results: countBy(samples.map((sample) => String(sample.result))),
    duplicateActiveCustomerDayCount: duplicateActiveCustomerDays.length,
    duplicateActiveCustomerDays,
    samples,
  };
}

async function quarantineReport(database: ReturnType<MongoClient["db"]>) {
  const records = await prisma.migrationRecord.findMany({
    where: { migrationVersion, result: "QUARANTINED" },
    select: { sourceCollection: true, sourceId: true, reasonCode: true },
  });
  const pending = await database.collection("reservations").find({}).toArray();
  const pendingById = new Map(pending.map((item) => [String(item._id), item]));
  const activeOrphans = records
    .filter((record) => record.sourceCollection === "reservations")
    .map((record) => {
      const source = pendingById.get(record.sourceId);
      return {
        sourceCollection: record.sourceCollection,
        sourceId: record.sourceId,
        reasonCode: record.reasonCode,
        status: "pending",
        createdAt: source?.createdAt instanceof Date ? source.createdAt.toISOString() : null,
        missingSlotId: source?.timeSlot ? String(source.timeSlot) : null,
        scheduledDate: null,
        classification: "active_commitment_date_unknown_missing_slot",
        requiredAction:
          "Manual owner contact and operational reconciliation; do not invent a slot.",
      };
    });
  return {
    generatedAt: new Date().toISOString(),
    total: records.length,
    byReason: countBy(records.map((record) => record.reasonCode ?? "other")),
    byCategory: {
      missingChapter: records.filter((record) => record.reasonCode === "missing_room_reference")
        .length,
      missingSlot: records.filter((record) => record.reasonCode === "missing_slot_reference")
        .length,
      unresolvedActiveDateUnknown: activeOrphans.length,
    },
    activeOrFutureGate: activeOrphans.length === 0 ? "PASS" : "BLOCKED",
    activeOrphans,
    note: "The missing slot removes the only source of scheduled date/time, so future-versus-past cannot be inferred safely.",
  };
}

async function main(): Promise<void> {
  await Promise.all([
    mongo.connect(),
    prisma.$connect(),
    mkdir(outputDirectory, { recursive: true }),
  ]);
  try {
    const database = mongo.db(databaseName);
    const [availability, historical, quarantine] = await Promise.all([
      availabilityReport(database),
      historicalReport(database),
      quarantineReport(database),
    ]);
    await Promise.all([
      writeFile(
        resolve(outputDirectory, "availability-comparison.json"),
        `${JSON.stringify(availability, null, 2)}\n`
      ),
      writeFile(
        resolve(outputDirectory, "historical-reservation-samples.json"),
        `${JSON.stringify(historical, null, 2)}\n`
      ),
      writeFile(
        resolve(outputDirectory, "quarantine-classification.json"),
        `${JSON.stringify(quarantine, null, 2)}\n`
      ),
    ]);
    process.stdout.write(
      `${JSON.stringify(
        {
          outputDirectory,
          migrationVersion,
          availabilityMismatches: availability.canonicalMismatchCount,
          historicalSamples: historical.sampleCount,
          quarantine: quarantine.total,
          activeOrFutureGate: quarantine.activeOrFutureGate,
        },
        null,
        2
      )}\n`
    );
  } finally {
    await Promise.all([mongo.close(), prisma.$disconnect()]);
  }
}

void main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  process.exitCode = 1;
});
