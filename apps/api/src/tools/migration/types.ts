import type { Document, ObjectId } from "mongodb";

export const reservationCollections = [
  "reservations",
  "approvedreservations",
  "declinedreservations",
  "deletedreservations",
] as const;

export const legacyCollections = [
  "scenarios",
  "chapters",
  "prices",
  "timeslots",
  ...reservationCollections,
  "notifications",
  "users",
  "tokens",
] as const;

export type LegacyCollection = (typeof legacyCollections)[number];
export type ReservationCollection = (typeof reservationCollections)[number];

export interface LegacyDocument extends Document {
  _id: ObjectId;
}

export interface QuarantineEntry {
  collection: LegacyCollection;
  sourceId: string;
  reasonCode: string;
  detail: string;
}

export interface CollectionResult {
  source: number;
  migrated: number;
  quarantined: number;
  previouslyMigrated: number;
}

export interface MigrationReport {
  migrationVersion: string;
  database: string;
  dryRun: boolean;
  startedAt: string;
  completedAt: string;
  collections: Record<string, CollectionResult>;
  totals: CollectionResult;
  reconciled: boolean;
  quarantine: QuarantineEntry[];
}

export interface MigrationOptions {
  mongoUri: string;
  mongoDatabase: string;
  migrationVersion: string;
  dryRun: boolean;
  reportPath: string;
  collections: LegacyCollection[];
}
