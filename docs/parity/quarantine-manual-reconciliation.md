# Quarantine classification and manual reconciliation

Machine-readable evidence: `apps/api/reports/parity/quarantine-classification.json`.

## Classification

| Category | Count | Meaning |
| --- | ---: | --- |
| Missing chapter/room relation | 36 | Source timeslot references a Chapter absent from the restored Chapter collection. |
| Missing slot relation | 2,357 | Reservation-history row references a TimeSlot absent from the restored TimeSlot collection. |
| Of which live pending commitments | 2 | Rows still in the active `reservations` collection; their scheduled date cannot be recovered from the reservation document. |
| Total quarantined | 2,393 | Matches the migration report exactly. |

The 2,357 missing-slot rows span historical approved/declined/deleted data as well as two pending rows. They are classified as historical or active by source collection. A future/past classification is impossible for the two pending rows because the missing TimeSlot was the only record containing the scheduled date and time.

## Two unresolved active commitments

| Legacy reservation ID | State | Created at | Scheduled date | Decision |
| --- | --- | --- | --- | --- |
| `69972a22a002942dcd25d3a6` | pending | 2026-02-19T15:20:02.092Z | unknown—slot `69965e3da002942dcd25d124` is absent | Manual reconciliation required |
| `69976c04a002942dcd25d462` | pending | 2026-02-19T20:01:08.297Z | unknown—slot `69965dfba002942dcd25d039` is absent | Manual reconciliation required |

No slot is inferred or manufactured.

## Required two-person procedure

1. An operator checks legacy mail/calendar/phone records using the reservation ID without copying PII into the repository.
2. A second operator verifies whether the commitment was fulfilled, cancelled, or remains actionable.
3. If a real slot is proved, record the source evidence and create an explicit reconciliation mapping; otherwise archive/cancel only with owner authorization.
4. Rerun migration/parity reports and require `activeOrFutureGate: PASS`.
5. Record the reviewer names, timestamps and decision in the private operational log—not this repository.

**Current gate: BLOCKED.** The requirement is zero unresolved active/future customer commitments before cutover.
