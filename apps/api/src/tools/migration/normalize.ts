import { createHash } from "node:crypto";
import { BookingStatus, LocaleCode, RoomIntensity, SlotStatus } from "@prisma/client";
import { z } from "zod";
import {
  normalizeCustomerEmail,
  normalizeCustomerPhone,
} from "../../modules/bookings/booking-policy";
import type { ReservationCollection } from "./types";

const objectIdLike = z.unknown().transform((value, context) => {
  if (value && typeof value === "object" && "toHexString" in value) {
    return (value as { toHexString(): string }).toHexString();
  }
  if (typeof value === "string" && /^[0-9a-f]{24}$/i.test(value)) return value;
  context.addIssue({ code: "custom", message: "Expected a Mongo ObjectId" });
  return z.NEVER;
});

export const legacyChapterSchema = z.object({
  _id: objectIdLike,
  name: z.string().trim().min(1),
  image: z.string().optional(),
  video: z.string().optional(),
  minPlayerNumber: z.coerce.number().int().positive().optional(),
  maxPlayerNumber: z.coerce.number().int().positive().optional(),
  playerNumber: z.coerce.number().int().positive().optional(),
  time: z.coerce.number().int().positive(),
  difficulty: z.string().optional(),
  percentageOfSuccess: z.coerce.number().min(0).max(100).optional(),
  description: z.string().optional().default(""),
  comment: z.string().optional().default(""),
  place: z.string().optional(),
  scenario: objectIdLike,
});

export const legacyPriceSchema = z.object({
  _id: objectIdLike,
  playersCount: z.coerce.number().int().positive(),
  isAndAbove: z.boolean().default(false),
  pricePerPerson: z.coerce.number().nonnegative(),
  currency: z.string().length(3).default("TND"),
  createdAt: z.coerce.date().optional(),
});

export const legacySlotSchema = z.object({
  _id: objectIdLike,
  chapter: objectIdLike,
  date: z.string().optional(),
  startTime: z.union([z.string(), z.date()]),
  endTime: z.union([z.string(), z.date()]),
  isAvailable: z.boolean().default(true),
  status: z.string().default("available"),
  blockedBy: objectIdLike.optional().nullable(),
});

export const legacyReservationSchema = z.object({
  _id: objectIdLike,
  scenario: objectIdLike,
  chapter: objectIdLike,
  timeSlot: objectIdLike,
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().min(3).max(254),
  phone: z.union([z.string(), z.number()]).transform(String),
  language: z.string().optional(),
  status: z.string().optional(),
  people: z.coerce.number().int().positive().max(100),
  createdAt: z.coerce.date().optional(),
  deletedAt: z.coerce.date().optional(),
});

export function normalizeLocale(value?: string): LocaleCode {
  const locale = value?.toLowerCase();
  if (locale === "en") return LocaleCode.en;
  if (locale === "ar") return LocaleCode.ar;
  return LocaleCode.fr;
}

export function normalizeRoomIntensity(value?: string): RoomIntensity | null {
  const intensity = value?.trim().toLowerCase();
  if (intensity === "easy" || intensity === "facile") return RoomIntensity.LOW;
  if (intensity === "medium" || intensity === "moyen") return RoomIntensity.MEDIUM;
  if (intensity === "hard" || intensity === "difficile") return RoomIntensity.HIGH;
  return null;
}

export function normalizeSlotStatus(status: string, isAvailable: boolean): SlotStatus {
  if (status === "blocked") return SlotStatus.BLOCKED;
  if (status === "unavailable") return SlotStatus.UNAVAILABLE;
  if (status === "booked" || status === "pending") return SlotStatus.RESERVED;
  if (!isAvailable) return SlotStatus.UNAVAILABLE;
  return SlotStatus.OPEN;
}

export function normalizeBookingStatus(collection: ReservationCollection): BookingStatus {
  if (collection === "approvedreservations") return BookingStatus.CONFIRMED;
  if (collection === "reservations") return BookingStatus.PENDING;
  if (collection === "declinedreservations") return BookingStatus.DECLINED;
  return BookingStatus.ARCHIVED;
}

export function normalizeEmail(value: string): string {
  return normalizeCustomerEmail(value);
}

export function normalizePhone(value: string): string {
  return normalizeCustomerPhone(value);
}

export function parseLegacyDate(value: string | Date): Date {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error("invalid_datetime");
  return date;
}

export function sourceChecksum(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export function stableReference(sourceId: string): string {
  return `MIG-${sourceId.slice(-10).toUpperCase()}`;
}

export function slugify(value: string, sourceId: string): string {
  const slug = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || `room-${sourceId.slice(-6)}`;
}
