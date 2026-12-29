-- Rooms that share a legacy scenario compete for the same overlapping resource.
ALTER TABLE "rooms" ADD COLUMN "operational_group_key" TEXT;

UPDATE "rooms"
SET "operational_group_key" = CASE "source_id"
  WHEN '6750cb405bb93f23ec7d180c' THEN 'legacy-scenario:67166ce658e1a7f007d0ee32'
  WHEN '6750cbb85bb93f23ec7d1811' THEN 'legacy-scenario:67166ce658e1a7f007d0ee32'
  WHEN '6750cc0c5bb93f23ec7d1816' THEN 'legacy-scenario:6717f6e524efc03c9b3f6459'
  WHEN '6750cc475bb93f23ec7d181b' THEN 'legacy-scenario:671781584f0dd0fcd5cfe412'
  WHEN '6750cd8fe5a1b3b2169e1473' THEN 'legacy-scenario:674703a21a588f4087c63601'
  WHEN '6750cea3595fcf9358878636' THEN 'legacy-scenario:671a39428fd405a84502108f'
  ELSE "operational_group_key"
END;

CREATE INDEX "rooms_operational_group_key_idx" ON "rooms"("operational_group_key");

-- A block owns its release key. This removes the legacy status/isAvailable dual source of truth.
ALTER TABLE "session_slots" ADD COLUMN "blocked_by_booking_id" UUID;
CREATE INDEX "session_slots_blocked_by_booking_id_idx"
  ON "session_slots"("blocked_by_booking_id");
ALTER TABLE "session_slots"
  ADD CONSTRAINT "session_slots_blocked_by_booking_id_fkey"
  FOREIGN KEY ("blocked_by_booking_id") REFERENCES "bookings"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Business dates are immutable booking facts evaluated in Africa/Tunis.
-- daily_limit_key is populated only for bookings created under the new 1/day policy;
-- historical legacy duplicates remain truthful and are not rewritten.
ALTER TABLE "bookings" ADD COLUMN "business_date" DATE;
ALTER TABLE "bookings" ADD COLUMN "daily_limit_key" TEXT;

UPDATE "bookings" AS booking
SET "business_date" = (slot."starts_at" AT TIME ZONE 'Africa/Tunis')::date
FROM "session_slots" AS slot
WHERE slot."id" = booking."slot_id";

ALTER TABLE "bookings" ALTER COLUMN "business_date" SET NOT NULL;

UPDATE "bookings"
SET "status" = 'DECLINED'
WHERE "source_collection" = 'declinedreservations';

UPDATE "bookings"
SET "status" = 'ARCHIVED'
WHERE "source_collection" = 'deletedreservations';

UPDATE "booking_events" AS event
SET "to_status" = booking."status"
FROM "bookings" AS booking
WHERE event."booking_id" = booking."id"
  AND booking."source_collection" IN ('declinedreservations', 'deletedreservations')
  AND event."from_status" IS NULL;

CREATE UNIQUE INDEX "bookings_daily_limit_key_key" ON "bookings"("daily_limit_key");
CREATE INDEX "bookings_customer_id_business_date_status_idx"
  ON "bookings"("customer_id", "business_date", "status");

-- Keep the active-slot invariant aligned with the canonical active states.
DROP INDEX "bookings_one_active_per_slot_idx";
CREATE UNIQUE INDEX "bookings_one_active_per_slot_idx"
  ON "bookings" ("slot_id")
  WHERE "status" IN ('PENDING', 'CONFIRMED', 'CHECKED_IN');
