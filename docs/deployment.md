# Build and deployment assumptions

## Environment

Copy the checked-in examples and inject real values through the deployment platform. Never commit live values.

API variables: `NODE_ENV`, `PORT`, `DATABASE_URL`, `PUBLIC_WEB_ORIGINS`, `SESSION_COOKIE_NAME`, `SESSION_TTL_HOURS`, `BOOKING_TOKEN_SECRET`, `AUTH_TOKEN_SECRET`, `TRUST_PROXY`, `OUTBOX_WORKER_ENABLED`, and `OUTBOX_POLL_INTERVAL_MS`. PostgreSQL TLS settings belong in `DATABASE_URL`. `LEGACY_MONGO_*` and `MIGRATION_VERSION` are one-off migration inputs, not normal runtime dependencies.

Web variables: `API_INTERNAL_URL`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_ALLOW_INDEXING`. Keep indexing false until canonical production URLs and content are approved.

## Release sequence

```bash
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm build
pnpm --filter @venuepilot/api migration:run
pnpm --filter @venuepilot/api start
pnpm --filter @venuepilot/web start
```

Run Prisma migrations as a separately observed release step before shifting traffic. Do not run `prisma migrate dev` or the development seed in production.

The workspace currently pins patched transitive releases of `effect`, `deepmerge-ts`, `multer`, and `nanoid` in `pnpm-workspace.yaml` because compatible framework dependency ranges still resolve older vulnerable versions. `pnpm audit --prod` must remain clean; remove each override once its upstream package carries the patched range directly.

Expected topology is a reverse proxy/TLS terminator in front of independently supervised web and API processes, with PostgreSQL reachable only on a private network. Use an unprivileged runtime user, immutable build artifacts, health checks (`/v1/health/live` and `/v1/health/ready`), graceful termination, bounded request/body limits and an exact CORS origin list.

## Production gates still outside this repository

- Managed or tested PostgreSQL backups with approved RPO/RTO and a restore drill.
- A TLS-verified, idempotent production notification provider, staff distribution configuration and delivery monitoring. The outbox worker and safe local/test sink exist; environment validation refuses to enable that local sink in production.
- Central redacted logs, metrics/traces, release markers and alerts for booking failures, database readiness, outbox age, disk/certificate health and authorization abuse.
- CSP/reverse-proxy headers reviewed against the final media/provider set.
- Media optimization/object storage and an ownership manifest.
- CI protections for lockfile installs, dependency/SBOM scanning, secret scanning, migration checks and browser smoke tests.
- A staged cutover/freeze/rollback plan approved after the migration blockers in `docs/migration.md` are resolved.

No production infrastructure was changed by this implementation.
