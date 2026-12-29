ALTER TABLE "rooms"
ADD COLUMN "success_rate" DOUBLE PRECISION;

ALTER TABLE "rooms"
ADD CONSTRAINT "rooms_success_rate_range"
CHECK ("success_rate" IS NULL OR ("success_rate" >= 0 AND "success_rate" <= 100));

-- Preserve the public values from the restored legacy chapters. These remain
-- editable catalogue data; they are not inferred from booking status.
UPDATE "rooms"
SET
  "success_rate" = CASE "source_id"
    WHEN '6750cb405bb93f23ec7d180c' THEN 24
    WHEN '6750cbb85bb93f23ec7d1811' THEN 2.8
    WHEN '6750cc0c5bb93f23ec7d1816' THEN 56
    WHEN '6750cc475bb93f23ec7d181b' THEN 0
    WHEN '6750cd8fe5a1b3b2169e1473' THEN 11
    WHEN '6750cea3595fcf9358878636' THEN 16
    ELSE "success_rate"
  END,
  "intensity" = COALESCE(
    "intensity",
    CASE "source_id"
      WHEN '6750cb405bb93f23ec7d180c' THEN 'MEDIUM'::"RoomIntensity"
      WHEN '6750cbb85bb93f23ec7d1811' THEN 'HIGH'::"RoomIntensity"
      WHEN '6750cc0c5bb93f23ec7d1816' THEN 'MEDIUM'::"RoomIntensity"
      WHEN '6750cc475bb93f23ec7d181b' THEN 'HIGH'::"RoomIntensity"
      WHEN '6750cd8fe5a1b3b2169e1473' THEN 'HIGH'::"RoomIntensity"
      WHEN '6750cea3595fcf9358878636' THEN 'HIGH'::"RoomIntensity"
      ELSE NULL
    END
  )
WHERE "source_collection" = 'chapters';
