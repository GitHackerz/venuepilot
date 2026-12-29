# MongoDB to PostgreSQL migration

## Process

The migration command performs an explicit `extract → normalize → validate → transform → reconcile` pipeline. Every source row receives a `MigrationRecord` containing source collection/ID, target type/ID when present, migration version, checksum, result and reason code. Reports contain identifiers and reason codes but no customer contact fields.

```bash
DATABASE_URL=postgresql://venuepilot:venuepilot_dev@127.0.0.1:55432/venuepilot \
LEGACY_MONGO_URI=mongodb://127.0.0.1:27018 \
LEGACY_MONGO_DATABASE=test \
pnpm --filter @venuepilot/api migrate:legacy --version legacy-v1 --dry-run \
  --report reports/migration-dry-run.json

DATABASE_URL=postgresql://venuepilot:venuepilot_dev@127.0.0.1:55432/venuepilot \
LEGACY_MONGO_URI=mongodb://127.0.0.1:27018 \
LEGACY_MONGO_DATABASE=test \
pnpm --filter @venuepilot/api migrate:legacy \
  --version legacy-v1 \
  --report reports/migration-report.json

# Generate parity evidence for the exact immutable migration version above.
DATABASE_URL=postgresql://venuepilot:venuepilot_dev@127.0.0.1:55432/venuepilot \
LEGACY_MONGO_URI=mongodb://127.0.0.1:27018 \
LEGACY_MONGO_DATABASE=test \
MIGRATION_VERSION=legacy-v1 \
pnpm --filter @venuepilot/api parity:report reports/parity
```

The source order is deliberate: scenarios/chapters/prices/slots precede reservations; notifications and staff follow. Legacy reservation collections become one `Booking` table: `reservations → PENDING`, `approvedreservations → CONFIRMED`, `declinedreservations → DECLINED`, and `deletedreservations → ARCHIVED`. Existing staff are imported disabled with random Argon2 hashes and require a controlled password reset. Obsolete reset tokens are never copied.

On an idempotent rerun, the runner also reconciles legacy slot dual-state (`status` plus `isAvailable`) into the canonical slot state and links resolvable `blockedBy` values to imported bookings. This pass updates only rows carrying legacy source IDs.

## Rehearsal against the restored copy

The supplied Mongo archive was restored into an isolated local MongoDB 8.2 container, matching the source's MongoDB 8 major version (source 8.0.32). The temporary container and PostgreSQL schema were removed after the rehearsal.

Room migration also preserves each chapter's `difficulty` and `percentageOfSuccess` as PostgreSQL catalogue fields. Success rate remains an operator-maintained percentage; it is not inferred from reservation status.

| Collection | Source | Migrated | Quarantined |
| --- | ---: | ---: | ---: |
| scenarios | 5 | 5 | 0 |
| chapters | 6 | 6 | 0 |
| prices | 3 | 3 | 0 |
| timeslots | 11,614 | 11,578 | 36 |
| reservations | 2 | 0 | 2 |
| approvedreservations | 2,908 | 969 | 1,939 |
| declinedreservations | 533 | 142 | 391 |
| deletedreservations | 69 | 44 | 25 |
| notifications | 3,522 | 3,522 | 0 |
| users | 3 | 3 | 0 |
| tokens | 0 | 0 | 0 |
| **Total** | **18,665** | **16,272** | **2,393** |

Reconciliation passed: `18,665 = 16,272 + 2,393`. Reasons were 36 missing room references and 2,357 missing slot references. The two current pending reservations are among the missing-slot quarantines; this is a production cutover blocker and requires business/operations resolution rather than automated guessing.

The same `restored-copy-v1` migration was run a second time. It reported 18,665 previously migrated records, zero new writes, zero new quarantines, and successful reconciliation. Evidence is retained in:

- `apps/api/reports/migration-restored-copy.json`
- `apps/api/reports/migration-rerun.json`
- `apps/api/reports/migration-dry-run.json`
- `apps/api/reports/migration-slot-reconciliation.json`

Semantic evidence beyond row counts is retained in `apps/api/reports/parity/` and explained by `docs/parity/`.

## Cutover gate

No production cutover was performed. Before one is approved:

1. Restore with the source Mongo major version and compare source checksums.
2. Resolve every future/active orphaned booking with two-person operational review.
3. Freeze legacy writes or define a single-writer window.
4. Rerun under a new immutable migration version and reconcile counts.
5. Verify future slots, prices, active bookings and staff identities manually.
6. Smoke-test booking and notification delivery, then retain a timed rollback path.
