-- Add operational metadata without changing reservation, schedule, or pricing invariants.
ALTER TABLE "venues" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "rooms"
  ADD COLUMN "display_order" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "media_assets"
  ADD COLUMN "storage_key" TEXT,
  ADD COLUMN "mime_type" TEXT,
  ADD COLUMN "file_size" INTEGER,
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE UNIQUE INDEX "media_assets_storage_key_key" ON "media_assets"("storage_key");

ALTER TABLE "staff_users" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "team_building_leads"
  ADD COLUMN "owner_id" UUID,
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;

UPDATE "team_building_leads" SET "status" = 'NEW' WHERE "status" = 'RECEIVED';
ALTER TABLE "team_building_leads" ALTER COLUMN "status" SET DEFAULT 'NEW';

CREATE INDEX "team_building_leads_status_created_at_idx"
  ON "team_building_leads"("status", "created_at");
CREATE INDEX "team_building_leads_owner_id_idx" ON "team_building_leads"("owner_id");
ALTER TABLE "team_building_leads"
  ADD CONSTRAINT "team_building_leads_owner_id_fkey"
  FOREIGN KEY ("owner_id") REFERENCES "staff_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "staff_notes" (
  "id" UUID NOT NULL,
  "body" TEXT NOT NULL,
  "author_id" UUID NOT NULL,
  "booking_id" UUID,
  "customer_id" UUID,
  "lead_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "staff_notes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "staff_notes_single_target_check" CHECK (
    (("booking_id" IS NOT NULL)::int + ("customer_id" IS NOT NULL)::int + ("lead_id" IS NOT NULL)::int) = 1
  )
);

CREATE INDEX "staff_notes_booking_id_created_at_idx" ON "staff_notes"("booking_id", "created_at");
CREATE INDEX "staff_notes_customer_id_created_at_idx" ON "staff_notes"("customer_id", "created_at");
CREATE INDEX "staff_notes_lead_id_created_at_idx" ON "staff_notes"("lead_id", "created_at");
ALTER TABLE "staff_notes" ADD CONSTRAINT "staff_notes_author_id_fkey"
  FOREIGN KEY ("author_id") REFERENCES "staff_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "staff_notes" ADD CONSTRAINT "staff_notes_booking_id_fkey"
  FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "staff_notes" ADD CONSTRAINT "staff_notes_customer_id_fkey"
  FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "staff_notes" ADD CONSTRAINT "staff_notes_lead_id_fkey"
  FOREIGN KEY ("lead_id") REFERENCES "team_building_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "team_building_lead_history" (
  "id" UUID NOT NULL,
  "lead_id" UUID NOT NULL,
  "actor_id" UUID NOT NULL,
  "from_status" TEXT,
  "to_status" TEXT NOT NULL,
  "metadata" JSONB NOT NULL DEFAULT '{}',
  "occurred_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "team_building_lead_history_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "team_building_lead_history_lead_id_occurred_at_idx"
  ON "team_building_lead_history"("lead_id", "occurred_at");
ALTER TABLE "team_building_lead_history" ADD CONSTRAINT "team_building_lead_history_lead_id_fkey"
  FOREIGN KEY ("lead_id") REFERENCES "team_building_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "team_building_lead_history" ADD CONSTRAINT "team_building_lead_history_actor_id_fkey"
  FOREIGN KEY ("actor_id") REFERENCES "staff_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "staff_notification_receipts" (
  "staff_user_id" UUID NOT NULL,
  "outbox_event_id" UUID NOT NULL,
  "read_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "staff_notification_receipts_pkey" PRIMARY KEY ("staff_user_id", "outbox_event_id")
);

CREATE INDEX "staff_notification_receipts_staff_user_id_read_at_created_at_idx"
  ON "staff_notification_receipts"("staff_user_id", "read_at", "created_at");
ALTER TABLE "staff_notification_receipts" ADD CONSTRAINT "staff_notification_receipts_staff_user_id_fkey"
  FOREIGN KEY ("staff_user_id") REFERENCES "staff_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "staff_notification_receipts" ADD CONSTRAINT "staff_notification_receipts_outbox_event_id_fkey"
  FOREIGN KEY ("outbox_event_id") REFERENCES "outbox_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "staff_notification_preferences" (
  "id" UUID NOT NULL,
  "staff_user_id" UUID NOT NULL,
  "type" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "staff_notification_preferences_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "staff_notification_preferences_staff_user_id_type_key"
  ON "staff_notification_preferences"("staff_user_id", "type");
ALTER TABLE "staff_notification_preferences" ADD CONSTRAINT "staff_notification_preferences_staff_user_id_fkey"
  FOREIGN KEY ("staff_user_id") REFERENCES "staff_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "staff_push_subscriptions" (
  "id" UUID NOT NULL,
  "staff_user_id" UUID NOT NULL,
  "endpoint" TEXT NOT NULL,
  "endpoint_hash" TEXT NOT NULL,
  "p256dh" TEXT NOT NULL,
  "auth" TEXT NOT NULL,
  "user_agent" TEXT,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "last_used_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "staff_push_subscriptions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "staff_push_subscriptions_endpoint_hash_key"
  ON "staff_push_subscriptions"("endpoint_hash");
CREATE INDEX "staff_push_subscriptions_staff_user_id_active_idx"
  ON "staff_push_subscriptions"("staff_user_id", "active");
ALTER TABLE "staff_push_subscriptions" ADD CONSTRAINT "staff_push_subscriptions_staff_user_id_fkey"
  FOREIGN KEY ("staff_user_id") REFERENCES "staff_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "audit_events_actor_id_created_at_idx" ON "audit_events"("actor_id", "created_at");

-- A price version contains at most one tier beginning at a given party size.
-- This prevents concurrent dashboard requests from creating duplicate versions.
CREATE UNIQUE INDEX "price_rules_venue_id_effective_from_min_players_key"
  ON "price_rules"("venue_id", "effective_from", "min_players");
