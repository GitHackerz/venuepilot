# Reservation parity

## Public reservation creation

**OLD** — `createReservation` accepts scenario, chapter, timeSlot, name, email, phone, people and optional language; creates `pending`; changes the selected slot to `pending`; blocks overlapping siblings; sends emails; persists/broadcasts a notification; returns 201.

**NEW** — `BookingsService.create` accepts the customer-controlled facts only. It locks the slot, derives the platform and operational group, validates capacity and time, creates the `PENDING` booking, immutable price, history and outbox rows, claims the slot, and blocks siblings in one serializable transaction.

**RESULT** — `PARITY PASS`, with the unsafe client-supplied relationship and partial-write race classified `LEGACY BUG FIXED`.

**EVIDENCE** — legacy `TheRoomBack/controllers/reservationController.js:createReservation` lines 36–358; new `apps/api/src/modules/bookings/bookings.service.ts:create`.

**TEST** — slot states, past time, capacity, idempotency, 100-way contention, daily contention, sibling blocking and notification durability are covered in API unit/integration suites.

## Customer daily limit

**OLD** — exact `{email, phone}`, slot-local calendar day, pending+approved only, maximum three; a same scenario+chapter/day booking is also rejected.

**NEW** — normalized email+phone pair, immutable `Africa/Tunis` business date, and one active booking. `PENDING`, `CONFIRMED`, `CHECKED_IN` count; declined/archive/cancelled/history do not.

**RESULT** — `INTENTIONAL CHANGE — max customer active bookings/day: 3 → 1`.

**EVIDENCE** — legacy controller lines 85–137; `booking-policy.ts`; `Booking.businessDate`/`dailyLimitKey`; database unique index.

**TEST** — same day fails with `CUSTOMER_DAILY_LIMIT`; next day succeeds; `+216` and `00216` formatting match; declined and archived rows release the limit; a different phone is a different exact identity; concurrent different-slot attempts produce one booking.

## Capacity

**OLD** — the customer UI enforces Chapter min/max, while the server only rejects `people <= 0`; staff form enforces only one or more.

**NEW** — server validates the selected room's exact minimum and maximum. Restored values match:

| Room | Legacy min | Legacy max | New min | New max | Result |
| --- | ---: | ---: | ---: | ---: | --- |
| Saw Chapter 1 | 2 | 8 | 2 | 8 | MATCH |
| Saw Chapter 2 | 3 | 8 | 3 | 8 | MATCH |
| Pirates des Caraïbes | 2 | 6 | 2 | 6 | MATCH |
| Le Cannibal | 3 | 8 | 3 | 8 | MATCH |
| Guantánamo | 4 | 9 | 4 | 9 | MATCH |
| Mafia | 3 | 9 | 3 | 9 | MATCH |

**RESULT** — `LEGACY BUG FIXED`; public business values are unchanged and server enforcement is stronger.

## Slot acquisition

**OLD** — `status === available` is checked, then reservation and slot are written separately. `status` and `isAvailable` can contradict each other.

**NEW** — a single canonical state, row lock, serializable transaction and partial unique active-slot index. Canonical mapping is:

| Legacy evidence | Canonical state |
| --- | --- |
| `available` + `isAvailable=true` | `OPEN` |
| `pending` or `booked` | `RESERVED` |
| `blocked` | `BLOCKED` |
| `unavailable`, or `available` + `isAvailable=false` | `UNAVAILABLE` |

**RESULT** — `PARITY PASS`; dual-state inconsistencies and double booking are `LEGACY BUG FIXED`.

## Scenario/chapter relationship

**OLD** — scenario, chapter and slot are only checked for independent existence. A mismatched combination can be submitted.

**NEW** — the slot owns its room and the platform owns its legacy operational group. Public requests cannot supply a contradictory room/scenario. Migration rejects mismatched references.

**RESULT** — `LEGACY BUG FIXED`.

## Sibling blocking

**OLD** — sibling chapters are those with the same `Chapter.scenario`; overlap is strict partial interval overlap (`other.start < selected.end && other.end > selected.start`). Only available siblings are blocked. Decline/delete releases blocks owned by the reservation ID; approval retains them.

**NEW** — rooms retain `operationalGroupKey`; the same overlap predicate is used; `blockedByBookingId` is an explicit foreign key. Booking, block, release and reapproval are atomic.

**RESULT** — `PARITY PASS`. All 287 restored blocked slots map to a canonical block and resolve to an imported blocker booking in the rehearsal database.

## Pricing

The selected PriceRule reproduces 40/35/30 TND per person and is snapshotted. See `pricing-parity.md`.

**RESULT** — `PARITY PASS`.

## Status transitions

| Legacy observable operation | Canonical operation | Slot/sibling result | Result |
| --- | --- | --- | --- |
| pending → approved | `PENDING → CONFIRMED` | retain reservation and sibling ownership | PASS |
| pending → declined | `PENDING → DECLINED` | release selected and siblings | PASS |
| approved → declined | `CONFIRMED → DECLINED` | release selected and siblings | PASS |
| declined → approved | `DECLINED → CONFIRMED` | atomically reacquire selected and siblings | PASS; owner confirmation requested |
| pending/approved/declined → deleted | active/declined → `ARCHIVED` | release when active, retain history | PASS |

The legacy controller technically accepts approved→approved and declined→declined because it validates only the target value. The dashboard does not expose those actions. The new API treats an already-current status as a deterministic no-op, even when a retried command carries the prior version. This avoids duplicate history/email while preserving a successful observable result.

Modern states `CHECKED_IN`, `COMPLETED`, `NO_SHOW`, and `CANCELLED` remain from the rebuilt platform; no customer-facing flow was added in this task.

## Delete/archive

**OLD** — copies all booking facts and original `createdAt` into `DeletedReservation`, then deletes the source collection row.

**NEW** — changes the same aggregate to `ARCHIVED`, appends history/audit, and never hard-deletes it.

**RESULT** — `PARITY PASS` with stronger traceability.

## Notification side effects

**OLD** — pending customer email, staff emails, dashboard notification and Socket.IO broadcast; approval/decline customer email. `sendEmail` catches errors, so provider failure does not undo the booking.

**NEW** — booking/history/outbox commit together. `OutboxProcessorService` leases events, creates idempotent delivery records, and sends through `NotificationProvider`. The local/test provider makes no network call and exposes no PII in logs. Pending creates customer email, staff email and staff inbox purposes; approved/declined creates the corresponding customer purpose. Provider errors retry and cannot roll back the booking.

**RESULT** — business-purpose `PARITY PASS`; production delivery remains `BLOCKED` until a real provider and staff distribution are configured and smoke-tested.

## Manual staff reservations

**OLD** — admin-only UI calls the same public endpoint. It has no server-side override; consequently the legacy daily and slot rules still apply, despite weaker UI capacity validation.

**NEW** — protected `POST /v1/staff/bookings` calls the same `BookingsService.create` transaction, retains the same slot/capacity/daily-limit checks, sets `sourceChannel=STAFF`, and records the staff actor in booking history and audit. The dashboard manual-booking surface consumes this endpoint. There is deliberately no invented override.

**RESULT** — API and dashboard integration `PARITY PASS`; current end-to-end mutation evidence is tracked in `docs/qa/development-readiness.md`.

## Current-day behavior

**OLD** — per chapter, remove past slots using browser time, sort future slots, and make the first remaining slot a phone link even when its status is not available. It is a frontend-only rule.

**NEW** — search starts at server `now` for the current Tunisia day. The first future slot per room is `PHONE_ONLY`; all remaining states are visible, but only `AVAILABLE` is selectable. Both booking entry surfaces use the venue telephone.

**RESULT** — `PARITY PASS`, with host/browser timezone ambiguity removed.

## Error cases

- Missing/non-public slot: 404 `SLOT_NOT_FOUND`.
- Non-open or past slot: 409 `SLOT_UNAVAILABLE`.
- Existing active booking for the identity/day: 409 `CUSTOMER_DAILY_LIMIT`.
- Outside room capacity or invalid phone: 422.
- Stale staff version: 409 `BOOKING_VERSION_CONFLICT`.
- Invalid transition: 422 `INVALID_BOOKING_TRANSITION`.

## Concurrency

The integration suite sends 100 simultaneous commands with different idempotency keys to one slot: exactly one succeeds, 99 conflict, one booking row exists and the slot is reserved. A second race targets 20 different slots for one normalized customer/day: exactly one booking succeeds and 19 slots remain open. Transactions leave no partial booking, snapshot, event or block rows.

## Remaining business questions

1. Confirm whether declined→approved should remain a long-term staff correction operation. It is currently preserved because both legacy controller and dashboard expose it.
2. Confirm 90-minute schedule = 60-minute game + 30-minute reset/buffer.
3. Confirm Chapter `price` and `remisePercentagePerPerson` are obsolete.
4. Confirm acceptance of Arabic as a reservation locale and the optional note field; legacy booking exposed French/English.
5. Confirm that the eventual dashboard should keep using the implemented no-override staff workflow.
