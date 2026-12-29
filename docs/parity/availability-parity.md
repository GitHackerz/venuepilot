# Availability parity

Machine-readable evidence: `apps/api/reports/parity/availability-comparison.json`.

## Restored inventory

| Legacy raw state | Count | Canonical state |
| --- | ---: | --- |
| `available / isAvailable=true` | 10,267 | `OPEN` |
| `available / isAvailable=false` | 91 | `UNAVAILABLE` |
| `booked / isAvailable=false` | 969 | `RESERVED` with confirmed booking |
| `blocked / isAvailable=false` | 287 | `BLOCKED` |
| **Total** | **11,614** | 11,578 migrated; 36 quarantined |

The 36 target omissions all reference missing chapters and are explicitly listed by source ID in the JSON. Among the 11,578 matched rows, canonical-state mismatch count is zero after reconciliation. All 287 migrated blocks retain a resolvable booking owner.

The report also lists 1,256 label-only differences: 969 booked and 287 blocked slots that the legacy controller collapsed to the generic `unavailable` label because it checked `isAvailable` first. The rebuild exposes truthful `BOOKED`/`BLOCKED` labels while preserving the same non-bookable outcome; every one of those rows has `onlineBookableMatches: true`. This is classified `LEGACY BUG FIXED`, not a business-rule change.

## Representative API outcomes

The harness compares online bookability—not implementation shape—using the restored source and target data.

| Africa/Tunis date | Legacy slots | Matched target slots | Phone-only slots | Online-bookability mismatches |
| --- | ---: | ---: | ---: | ---: |
| 2026-09-08 | 57 | 57 | 6 | 0 |
| 2026-09-12 | 57 | 57 | 0 | 0 |
| 2026-09-30 | 57 | 57 | 0 | 0 |

The legacy endpoint returns every row and mutates display status from `isAvailable` plus pending Reservation rows. The rebuilt endpoint returns every canonical state and uses `PHONE_ONLY` for the first future slot per room on the current business day. Only `AVAILABLE` can be booked.

**Result:** matched operational availability passes. The 36 source-orphan slots remain an explicit migration mismatch and cutover blocker until they are accepted as historical discard or remapped with source evidence.
