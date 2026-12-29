ALTER TABLE "notifications" ADD COLUMN "outbox_event_id" UUID;

CREATE UNIQUE INDEX "notifications_outbox_event_id_channel_key"
  ON "notifications"("outbox_event_id", "channel");

ALTER TABLE "notifications"
  ADD CONSTRAINT "notifications_outbox_event_id_fkey"
  FOREIGN KEY ("outbox_event_id") REFERENCES "outbox_events"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
