ALTER TABLE "venues"
ADD COLUMN "team_building_min_participants" SMALLINT NOT NULL DEFAULT 4,
ADD COLUMN "team_building_max_participants" SMALLINT NOT NULL DEFAULT 300;

ALTER TABLE "venues"
ADD CONSTRAINT "venues_team_building_participants_check"
CHECK (
  "team_building_min_participants" >= 1
  AND "team_building_max_participants" >= "team_building_min_participants"
);
