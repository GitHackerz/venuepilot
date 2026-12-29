# Scheduling parity

## Proven legacy rules

- `timeSlotController.createTimeSlots` requires chapter, inclusive `from`/`to`, and `weekdayTime`.
- Every emitted interval is exactly 90 minutes; a partial trailing interval is discarded.
- If end time is less than or equal to start time, end moves to the next day.
- Dates are formatted in `Africa/Tunis`, although construction then depends on the process timezone (also set to Africa/Tunis in `app.js`).
- Repeated generation uses `insertMany` without an idempotency check.
- The dashboard supplies weekend settings, but the controller ignores them.
- Staff can update/delete/toggle an individual slot, clear a day/all chapter slots, and enable/disable a day. Several operations change only `isAvailable`, causing the legacy dual-state inconsistency.

## Duration reconciliation

| Room | Gameplay duration | Generated slot duration | Inferred buffer | Evidence |
| --- | ---: | ---: | ---: | --- |
| Saw Chapter 1 | 60 min | 90 min | 30 min | Restored Chapter + generated slots |
| Saw Chapter 2 | 60 min | 90 min | 30 min | Restored Chapter + generated slots |
| Pirates des Caraïbes | 60 min | 90 min | 30 min | Restored Chapter + generated slots |
| Le Cannibal | 60 min | 90 min | 30 min | Restored Chapter + generated slots |
| Guantánamo | 60 min | 90 min | 30 min | Restored Chapter + generated slots |
| Mafia | 60 min | 90 min | 30 min | Restored Chapter + generated slots |

All 11,614 restored slots are 90 minutes. The 30 minutes plausibly represents reset/buffer time, but source code contains no business explanation: **NEEDS BUSINESS CONFIRMATION**.

## Rebuilt status

Imported schedules preserve exact starts/ends and canonical availability. The dedicated `schedule` module exposes permission-protected commands for:

- inclusive fixed 90-minute generation, including overnight ranges and discarded partial tails;
- deterministic repeated generation with created/existing counts;
- individual `OPEN`/`UNAVAILABLE` toggles;
- Tunisia-business-day enable/disable;
- editing the local date/start/end of an unowned slot;
- deleting one slot or clearing a day/room only when no booking history would be destroyed.

All commands are audited and require `schedule:write`. Integration tests prove idempotent generation, day toggles, time editing, and refusal to edit or clear booking-owned history. The arbitrary legacy `findByIdAndUpdate(req.body)` and destructive deletion of referenced slots are classified **LEGACY BUG FIXED**.

Scheduling backend parity is **PARITY PASS**, and the current dashboard consumes the day, impact, generation, edit, availability and history-safe delete operations. The ignored legacy weekend payload is not recreated; a real weekend policy remains **NEEDS BUSINESS CONFIRMATION**. Whole-room/all-dates clearing remains intentionally absent from the UI until a matching impact preview is approved.
