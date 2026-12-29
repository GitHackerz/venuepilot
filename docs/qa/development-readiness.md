# Development readiness

Assessment date: 10 September 2026.

This is a development-only readiness gate. `PASS` means the required behavior has current evidence; `FAIL` also covers missing fresh evidence, not only known implementation defects. Historical checks are cited as historical and are not silently promoted to the current result. `READY FOR CLIENT/UAT` does not authorize production migration or cutover.

## Evidence state

- Read-only route smoke on 10 September 2026: all 27 localized public page combinations returned HTTP 200; `/` redirected to `/fr`; legacy unlocalized routes redirected permanently; protected dashboard routes redirected unauthenticated users to sign-in.
- Source inventory: 10 public page entries, 21 dashboard page entries, and 68 NestJS controller operations.
- Final Chromium E2E on 10 September 2026: **7/7 tests passed in 1.9 minutes** at the explicitly allowed `:3001` origin, with staff credentials and both public/dashboard mutation gates enabled. The run covered 105 authenticated dashboard route/viewport combinations, the core staff workflow on desktop and mobile, PWA offline recovery, FR/EN/AR public rendering, mobile room-first booking, semantic pricing, and a real public booking race/recovery/success flow.
- Dashboard matrix: all 15 protected top-level routes passed at 1440×900, 1280×800, 1024×768, 768×1024, 430×932, 390×844 and 360×800. Current captures and contact sheets are under `docs/qa/screenshots/`.
- Accessibility: Axe 4.12 reported zero confirmed violations on the selected current public and dashboard routes. Manual focus, reduced-motion, 44 px target and accessible-name review passed; computed dashboard navigation text contrast was 5.55:1 muted and 5.16:1 active. Axe's image/transparent-background contrast result remains an explicitly documented automation limitation.
- Development runtime measurements: CLS was 0 on the sampled public, booking and dashboard routes. Earlier-in-session dev vitals were public FCP 412 ms, LCP 740 ms, TTFB 317 ms and hydration 45 ms; dashboard FCP 288 ms, LCP 800 ms, TTFB 135 ms and hydration 202 ms. These are local development observations, not field or production-build results.
- Prisma: an isolated fresh migration rehearsal was drift-free; `migrate dev --skip-generate` reported the schema already in sync, migration `20260910000100_align_media_timestamp_default` was applied to the development public schema, and final validate/status checks passed across eight migrations.
- API verification: API unit tests passed 44/44, web unit tests passed 31/31, and integration passed 29/29 across six files. The integration fixtures cover schedule/booking concurrency, reset-token hardening, owner/manager/reception/game-master authorization, immediate role-change enforcement, notification ownership, report/export permissions, and direct/hidden CSV formula prefixes.
- API contract/runtime smoke: the generated OpenAPI document contained 60 paths and 68 operations, and both `/health/live` and `/health/ready` passed.
- Final command evidence: frozen installation, lint across 245 files, peer-dependency validation, type-check, unit/integration tests and production build all passed; the build generated 35 static pages. Both the production-only and full dependency audits were clean after patched transitive overrides for `multer`, `glob`, `picomatch`, `ajv` and `webpack`.
- Fresh legacy-migration rehearsal: 18,665 source documents were restored to isolated MongoDB 8.2. The first isolated PostgreSQL run migrated 16,272 and quarantined 2,393 with reconciliation true; an identical-version rerun made zero writes and recognized all 18,665 as previously handled. Parity matched all 11,578 target slots with zero canonical-state and representative online-bookability mismatches, using PII-safe hashed samples. The gate correctly remained `BLOCKED` for the two active/future source reservations missing slots.
- Temporary migration schemas/containers, the QA account and E2E-created records were removed after verification.
- Existing historical evidence remains in `docs/ux/visual-qa.md` dated 8 September 2026 and `docs/dashboard/visual-qa.md` dated 9 September 2026.

## PUBLIC WEBSITE

**PASS — current route, locale and primary-flow evidence recorded.**

All FR/EN/AR routes are reachable. Current Chromium coverage verifies language/direction, invalid deep-link normalization, mobile room-first entry, semantic pricing and the complete highest-risk booking flow. The dated screenshot/contact-sheet set covers the required public viewport sizes. Team Building submission and every secondary error boundary were not repeated in this final seven-test run; their earlier evidence remains historical.

## BOOKING UX

**PASS — the mutation-enabled customer journey and race recovery were verified.**

Chromium completed homepage finder → selected session → details → booking → token-scoped confirmation against the development API. A competing booking claimed the chosen slot, the UI received the real 409, preserved the customer draft, presented refreshed alternatives, and completed the replacement booking successfully. Invalid date/room deep links and the mobile room-first entry were also exercised. Browser refresh/Back and transport interruption remain useful additional public cases, not blockers for the verified core flow.

## LEGACY BUSINESS PARITY

**PASS for the frozen implemented rules; production reconciliation remains blocked.**

Existing parity tests and reports cover booking acquisition, customer daily limit, sibling blocking, pricing snapshots, transitions, schedule generation and migration mapping. Do not reinterpret unresolved policies. The two pending missing-slot reservations and orphan source slots remain production cutover blockers, not reasons to alter verified development behavior.

## API

**PASS — unit, integration, OpenAPI and runtime health checks passed.**

All inventoried public/staff capabilities have controller routes and server-side guards. Public responses and dashboard reads are Zod-validated in the web client. API unit tests passed 44/44, web unit tests passed 31/31, and integration passed 29/29 across six files. The generated OpenAPI document exposed 60 paths/68 operations, and live/ready health checks passed. Several generic operational mutation acknowledgements are still accepted as `unknown`; named command schemas remain a maintainability follow-up rather than a failed development gate.

## POSTGRESQL

**PASS — current development schema and clean migration path verified.**

Prisma remains the canonical ORM. An isolated database migrated from zero without drift, `migrate dev --skip-generate` reported the schema in sync, `20260910000100_align_media_timestamp_default` was applied to the development public schema, and Prisma validate/status passed across eight migrations. The mutation-enabled E2E and complete integration run exercised the resulting development data path.

## MIGRATION TOOLING

**PASS for migration-tool readiness — production reconciliation remains blocked.**

The current Prisma migration chain passed a fresh isolated rehearsal and is drift-free. A fresh legacy rehearsal restored 18,665 documents to isolated MongoDB 8.2, then migrated 16,272 and quarantined 2,393 into isolated PostgreSQL with reconciliation true. An identical-version rerun produced zero writes and recognized all 18,665 records as previously handled. Parity matched all 11,578 target slots with zero canonical-state and representative online-bookability mismatches, and reports used PII-safe hashed samples. `MIGRATION_VERSION` is configurable for reruns. The tool correctly keeps `activeOrFutureGate` **BLOCKED** for the two source reservations missing slots; those records still require two-person business reconciliation before production cutover. Temporary schemas and the container were removed.

## DASHBOARD

**PASS — responsive route coverage and the required core staff workflow passed.**

All 15 protected top-level routes rendered without horizontal overflow at all seven target viewports: 105 route/viewport combinations. On desktop and mobile, a real staff session opened Today and a booking detail, verified the telephone action, appended a note, confirmed the booking, found it in Schedule, followed its notification and logged out. Dynamic customer/Team Building detail workflows and specialized management mutations remain outside this browser pass.

## MOBILE DASHBOARD

**PASS — current mobile route matrix and operational workflow passed.**

Every protected top-level route passed at 430×932, 390×844 and 360×800. At 390×844 the current run completed login → Today → booking detail → telephone action → note → confirmation → Schedule → notification deep link → logout. The same route set also passed tablet sizes 1024×768 and 768×1024.

## PWA DEVELOPMENT

**PASS — safe development PWA behavior verified.**

Chromium verified manifest scope/start URL/icons, dashboard-scoped service-worker headers, exclusion of `/v1` and protected dashboard HTML from Cache Storage, offline mutation rejection without a false success, and authoritative refresh after reconnect. Logout/back navigation remained protected. Production VAPID/provider setup remains deliberately out of scope.

## AUTHENTICATION

**PASS — core session and credential behavior; production delivery is tracked separately.**

Real staff login, protected navigation, logout and Back-navigation denial passed on desktop/mobile. Recovery UI/API and authenticated password change/Profile are implemented, and targeted reset-token lifecycle/concurrency hardening tests passed. The worker can deliver reset/invitation links to an opt-in private local mailbox outside production; a real production provider remains a separate deployment decision. Stale-role and concurrent-tab browser scenarios remain additional RBAC/session coverage.

## RBAC

**PASS — current cross-role authorization and ownership evidence recorded.**

NestJS permissions guard staff APIs and the UI consumes permission keys. Integration fixtures now exercise owner, manager, reception and game-master boundaries, including manager report/filtered-CSV access, reception export denial, game-master PII/pricing denial, immediate enforcement after a role change, and notification ownership. The isolated QA account was removed afterward. The seed remains authoritative until the owner approves the final production role matrix under `ACCESS-01`.

## NOTIFICATIONS DEV

**PASS — durable inbox verified; safe local credential delivery is implemented.**

The durable staff inbox, entity deep link and booking notification flow passed in the current desktop/mobile workflow; read state and preferences are implemented. When the worker and explicit development credential-delivery flag are enabled, the outbox processes staff reset/invitation events and writes the link to a permission-restricted local mailbox rather than a network provider or logs. A browser-driven recovery round trip was not part of the seven-test run. Realtime transport, browser push and production email remain intentionally unconfigured.

## REPORTS/EXPORT

**PASS — report, filtered export, permission and formula-safety evidence recorded.**

Operations reports are database-backed and booking CSV export is server-authoritative, permission-guarded and audited. Integration verification covered manager report access and filtered CSV export, reception export denial, and formula-injection protection for direct and hidden prefixes. Export lives in Bookings, not Reports; no payment/revenue meaning is inferred from gross booked value.

## ACCESSIBILITY

**PASS — automated and targeted manual accessibility evidence recorded.**

Axe 4.12 reported zero confirmed violations on the selected current public and dashboard routes. Manual review covered focus behavior, reduced motion, 44 px targets and accessible naming; computed dashboard navigation text contrast was 5.55:1 muted and 5.16:1 active. The image/transparent-background contrast result remains an Axe limitation, and this targeted pass is not a claim of exhaustive screen-reader/device-lab certification.

## RTL

**PASS — current locale/direction checks and dated RTL evidence agree.**

Current Chromium checks passed FR, EN and AR public rendering and asserted Arabic `dir="rtl"`. The route smoke covered all localized page patterns, while the dated Arabic screenshots and manual review cover the detailed header, cards, booking, summary, form and footer presentation. The final mutation booking itself ran in French.

## PERFORMANCE

**PASS for sampled development runtime and production-build viability.**

CLS was 0 on the sampled public, booking and dashboard routes. Local development vitals were public FCP 412 ms, LCP 740 ms, TTFB 317 ms and hydration 45 ms; dashboard FCP 288 ms, LCP 800 ms, TTFB 135 ms and hydration 202 ms. Public and dashboard route trees remain separated and major page modules are route-loaded. The production build passed and generated 35 static pages. These measurements are not field data, and no separate bundle-budget analysis was recorded.

## TEST SUITE

**PASS — final command, browser, migration and targeted quality gates passed.**

Completed current evidence:

- Chromium E2E: 7/7 passed in 1.9 minutes at the allowed `:3001` origin with credentials and both mutation gates enabled; no authenticated or mutation test was skipped.
- API unit: 44/44 passed; web unit: 31/31 passed; integration: 29/29 passed across six files.
- Integration includes schedule/booking concurrency, reset-token hardening, four-role authorization, immediate role-change enforcement, notification ownership, report/export permissions, and CSV formula defense.
- Isolated Prisma fresh-migration/drift rehearsal: passed; development public schema includes `20260910000100_align_media_timestamp_default`.
- Prisma validate and migration status: passed across eight migrations.
- `pnpm install --frozen-lockfile`: passed.
- `pnpm peers check`: passed after the pinned transitive overrides.
- `pnpm lint`: 245 files passed.
- `pnpm typecheck`: passed.
- `pnpm test` and `pnpm test:integration`: passed with the counts above.
- `pnpm build`: passed; 35 static pages generated.
- Generated OpenAPI: 60 paths/68 operations; `/health/live` and `/health/ready`: passed.
- Fresh isolated legacy migration/idempotency/parity rehearsal: passed as a tooling gate; `activeOrFutureGate` correctly remains blocked for two unresolved source records.
- Axe 4.12 selected-route scan: zero confirmed violations; targeted manual focus, motion, target-size, naming and computed navigation-contrast checks passed.
- `pnpm audit --prod` and full `pnpm audit`: clean after the pinned `multer`, `glob`, `picomatch`, `ajv` and `webpack` overrides.

The current Chromium result did provide credentials and enable both mutation gates. Future runs without those inputs still skip protected/mutating cases and must not be reported as equivalent.

## HARDCODED BUSINESS DATA

**PASS with documented follow-up.**

The runtime frontend does not duplicate room, venue, pricing, availability, booking or report facts. Remaining frozen constants and deployment fallbacks are classified in `docs/qa/hardcoded-business-data-audit.md`. Changes to duration, currency, search horizon, venue policy or Team Building transition/package/SLA policy remain **NEEDS BUSINESS CONFIRMATION**.

## OPEN BUSINESS DECISIONS

See `docs/business/open-decisions.md`. Principal unresolved areas are booking reschedule/bulk/self-service policy, 60-minute gameplay versus 90-minute schedule semantics, room lifecycle, whole-room schedule clearing, scheduled-price correction, Game Master assignment, staff email correction, Team Building transition/package/SLA policy, data retention, unresolved migration records, verified venue facts and production provider/operations ownership.

## PRODUCTION-ONLY WORK

**DEFERRED — production cutover remains blocked.**

DNS, TLS, production database migration, real email/push/WhatsApp/Konnect providers, production backups, monitoring, managed shared media storage and cutover are outside this development task. Their absence must not be disguised, but they must not be configured during this pass.

## Current improvements observed

- Legacy unlocalized public URLs now redirect permanently to their French localized equivalents.
- The false `/ma-reservation` demo is removed.
- The public browser API fallback now uses same-origin `/v1` instead of a loopback development URL.
- Public reservation deep links validate their date and selection against current API data; first-party date inputs share the API's 180-day ceiling, and locale switches preserve query and fragment state.
- Team Building participant limits are persisted per venue, enforced by the public lead service and editable through guarded Settings; 4–300 remains seed/bootstrap data.
- Authenticated staff now have a real `/dashboard/profile` password-change surface.
- Patched transitive overrides for `multer`, `glob`, `picomatch`, `ajv` and `webpack` are present; frozen install, peer validation, and both production/full dependency audits passed on 10 September 2026.

## FINAL DEV STATUS

**READY FOR CLIENT/UAT.**

The required development command, browser, migration-tooling, RBAC, report/export, accessibility and runtime gates have current passing evidence. The application is ready for client/UAT in the verified development environment. This is not production approval: `DATA-02` still blocks production data cutover, provider/infrastructure work remains deferred, and every item in `docs/business/open-decisions.md` still requires owner confirmation.
