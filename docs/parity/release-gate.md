# Reservation production release gate

No production cutover was performed. Overall status: **BLOCKED**.

The separate development gate is **READY FOR CLIENT/UAT** after the final command, browser, migration-tooling, RBAC, report/export and accessibility checks. That result does not override the production blockers below.

| Gate | Status | Evidence / blocker |
| --- | --- | --- |
| Active/future booking migration matches | BLOCKED | Two restored pending rows have missing slot references and unknown scheduled dates. |
| Zero unresolved active/future slot relations | BLOCKED | See `quarantine-manual-reconciliation.md`; owner/operations evidence is required. |
| Double-booking concurrency | PASS | 100 simultaneous same-slot requests: 1 accepted, 99 conflicts, one booking/slot owner. |
| Daily-limit concurrency/timezone | PASS | Database key plus service check; 20 simultaneous same-customer/day requests produce one booking; midnight tests use Africa/Tunis. |
| Sibling blocking | PASS | Strict partial overlap across same operational group; block at pending, retain on confirm, release on decline/archive, restore on reapproval. |
| Pricing | PASS | 40/35/30 tiers match Price data/UI/export; snapshots are immutable. |
| Capacity | PASS | All six min/max values reconcile and server boundary tests pass. |
| Legacy status transitions | PASS | Pending→confirmed/declined/archive, confirmed→declined/archive, declined→confirmed/archive; same-state retries are no-ops. |
| Availability outcome | PASS | Zero online-bookability mismatches for matched rows on three representative dates. |
| Orphan source slots | BLOCKED | 36 source slots reference missing chapters and have no target; acceptance/remapping decision required. |
| Scheduling operations | PASS | Protected, audited 90-minute generation, day enable/disable, slot toggle/edit, and history-safe delete/clear commands are implemented and integration-tested. |
| Manual staff booking | PASS | Protected staff-create delegates to the exact booking transaction, tags the source/actor, and has no override, matching legacy server behavior. |
| Staff operations UI | PASS | The same-app `/dashboard` now provides booking, manual-booking, schedule, catalogue, customer, Team Building, notification, pricing, report, access, integration, audit, settings and profile surfaces. Fresh full workflow QA is tracked separately in `docs/qa/development-readiness.md`. |
| Notification durability | PASS | Booking, price, history and outbox commit atomically; local worker is retryable/idempotent. |
| Production email/staff distribution | BLOCKED | Real provider credentials/configuration and provider smoke test are absent. |
| Staff inbox consumer | PASS (durable replacement) | The dashboard consumes the durable per-user inbox and refreshes on focus/reconnect. Socket-style realtime delivery and browser push remain optional/unconfigured rather than the source of truth. |
| Durable booking history | PASS | `BookingEvent`, immutable `PriceSnapshot`, outbox and staff `AuditEvent` are transactional. |
| Privileged transition RBAC | PASS | Same-origin, session and permission guards are applied server-side; integration fixtures verify owner, manager, reception and game-master boundaries, immediate role changes and notification ownership. |
| False customer success | PASS | Success is returned only after the booking transaction commits; notification failure is asynchronous. |
| Declined→approved long-term policy | NEEDS BUSINESS DECISION | Preserved because legacy controller and admin dashboard expose it. |
| 60-minute game / 90-minute schedule meaning | NEEDS BUSINESS DECISION | Thirty-minute reset/buffer is a plausible inference, not proven business evidence. |
| Chapter price/remise fields | NEEDS BUSINESS DECISION | Operational pricing uses Price collection; Chapter values conflict for Mafia. |
| Arabic booking locale and optional note | NEEDS BUSINESS DECISION | Rebuilt API accepts both; legacy booking flow exposed French/English and no note. |

## Required before cutover

1. Resolve the two pending missing-slot reservations using the documented two-person process.
2. Decide disposition for 36 orphan source slots and rerun the machine reports.
3. Complete client/UAT sign-off and resolve documented owner-decision gaps without adding an unapproved booking override.
4. Configure an idempotent production notification provider and staff distribution list; run failure/retry and delivery smoke tests.
5. During the production freeze window, rerun migration from the final source snapshot under a new immutable version and require zero unexplained availability or active/future mismatches.
6. Obtain owner decisions for every `NEEDS BUSINESS DECISION` row or document an approved intentional change.
