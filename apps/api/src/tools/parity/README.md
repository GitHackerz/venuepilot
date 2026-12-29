# Parity report harness

The harness compares the restored Mongo source with PostgreSQL by source ID and business outcome. It emits only operational IDs, counts, status/timing fields, and hashed contact fingerprints.

```bash
DATABASE_URL=postgresql://venuepilot:venuepilot_dev@127.0.0.1:55432/venuepilot \
LEGACY_MONGO_URI=mongodb://127.0.0.1:27018 \
LEGACY_MONGO_DATABASE=test \
pnpm --filter @venuepilot/api parity:report reports/parity
```

Outputs:

- `availability-comparison.json`: full slot reconciliation plus representative-date business outcomes;
- `historical-reservation-samples.json`: deterministic status/room/migration-outcome samples with hashed contact evidence;
- `quarantine-classification.json`: reason taxonomy and explicit active-commitment gate.

The report generator is read-only. Canonical slot repair belongs to the idempotent legacy migration runner, which re-evaluates source `status` and `isAvailable` even on a rerun.
