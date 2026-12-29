# Business assumptions

The canonical unresolved-decision register is `docs/business/open-decisions.md`.

## Confirmed inputs used

- One venue in Menzah 7, Tunis; timezone `Africa/Tunis`.
- Public phone: `+216 25 499 810`.
- Six rooms, normally 60 minutes, with the capacities present in legacy data.
- Current tiers: 2 players at 40 TND/person, 3 at 35, and 4+ at 30.
- A web submission creates a `PENDING` request. It is not presented as a final staff confirmation.
- French, English and Arabic routes are implemented; Arabic renders RTL.

## Deliberately conservative choices

- Unknown street address, email, opening hours, arrival time, parking, age limits, accessibility, room language and cancellation terms are not invented.
- The legacy per-room success-rate values are preserved as editable catalogue data in PostgreSQL and shown through the public API. They are not recomputed from booking statuses because the current booking model does not record whether a team escaped.
- Payments, deposits, discounts, gift cards, waitlists, customer accounts, CRM and SMS are out of scope.
- `PENDING`, `CONFIRMED`, `CANCELLED`, `CHECKED_IN`, `COMPLETED` and `NO_SHOW` exist as a safe state-machine foundation. The staff UI exposes only implemented server-authorized actions; broader operational ownership and timing remain **NEEDS BUSINESS CONFIRMATION**.
- Team-building submissions are durable leads plus outbox events; packages, SLA, quote rules and sales ownership remain unconfirmed.

## Decisions required before production

1. Exact street address, public email, opening/holiday hours and arrival instructions.
2. Booking confirmation SLA and which channel/provider sends requests, confirmations, reminders and changes.
3. Cancellation, reschedule, late-arrival, no-show, capacity override and refund policies.
4. Per-room age, intensity, accessibility, physical requirements and supported hosting languages.
5. Staff role/permission matrix and who may perform each booking transition.
6. Retention/deletion rules for customers, bookings, declined/deleted legacy records, notifications, audit logs and exports.
7. Resolution of the two pending legacy reservations and all future/active orphaned references.
8. Production DNS, reverse proxy, TLS renewal, secrets owner, mail sender/DNS, monitoring, backup RPO/RTO and rollback window.
9. Ownership/licensing and optimized masters for the six room images.
10. Additional decisions tracked in `docs/business/open-decisions.md`, including room lifecycle, bulk operations, Game Master assignment, scheduled-price correction and whole-room schedule clearing.

The dashboard placement decision is closed: protected `/dashboard` routes live in the existing `apps/web`. Reconsidering a separate application would be a future architecture change, not an unresolved requirement for this build.
