import { BookingStatus } from "@prisma/client";
import { formatInTimeZone } from "date-fns-tz";

export const BOOKING_TIMEZONE = "Africa/Tunis";
export const DAILY_LIMIT_POLICY_VERSION = "daily-limit-v1";

export const ACTIVE_BOOKING_STATUSES = [
  BookingStatus.PENDING,
  BookingStatus.CONFIRMED,
  BookingStatus.CHECKED_IN,
] as const;

export function normalizeCustomerEmail(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * Canonicalizes formatting only. It deliberately does not guess a country code,
 * so two unrelated local/international numbers are never merged heuristically.
 */
export function normalizeCustomerPhone(value: string): string {
  const trimmed = value.trim();
  const digits = trimmed.replace(/\D/g, "");
  return trimmed.startsWith("00") ? digits.slice(2) : digits;
}

export function businessDateString(date: Date): string {
  return formatInTimeZone(date, BOOKING_TIMEZONE, "yyyy-MM-dd");
}

export function businessDateValue(date: Date): Date {
  return new Date(`${businessDateString(date)}T00:00:00.000Z`);
}

export function dailyLimitKey(customerId: string, date: Date): string {
  return `${customerId}:${businessDateString(date)}`;
}

export function isActiveBookingStatus(status: BookingStatus): boolean {
  return (ACTIVE_BOOKING_STATUSES as readonly BookingStatus[]).includes(status);
}

export function releasesCapacity(status: BookingStatus): boolean {
  return (
    [BookingStatus.DECLINED, BookingStatus.ARCHIVED, BookingStatus.CANCELLED] as BookingStatus[]
  ).includes(status);
}
