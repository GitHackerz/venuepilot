# Hardcoded business-data audit

Audit date: 10 September 2026.

Scope: the complete `apps/web` frontend, its shared contracts, configuration fallbacks, route metadata, test fixtures, and the API calls that supply public and staff screens. This document extends the earlier public-only audit in `docs/data/public-data-source-audit.md`.

## Result

No live frontend route contains a hardcoded room catalogue, price table, schedule, availability result, reservation total, customer record, lead count, report result, venue contact record, or success-rate value. Those values come from PostgreSQL through the API. Editorial copy, translations, route labels, brand artwork, icons, design tokens, and test-only fixtures remain static by design.

The audit is a **PASS with documented follow-up**. The remaining duplicated constants are frozen policy or deployment defaults rather than invented runtime data. Items that would alter business behavior are marked **NEEDS BUSINESS CONFIRMATION** and were not changed.

Current verification on 10 September 2026 exercised the database-backed public finder, semantic pricing table, real conflict/recovery/success booking path, dashboard booking detail/transition, Schedule lookup and notification deep link. The final Chromium run passed 7/7 with mutation gates enabled. Frozen install, lint, peer validation, dependency audits, type-check, API/web unit, integration and build gates also passed. The fresh isolated legacy migration/parity rehearsal reconciled all 18,665 source documents while correctly retaining 2,393 quarantines and the two-record production `activeOrFutureGate` blocker. This evidence supports the source audit but does not close the frozen policy decisions below.

## Business-value matrix

| Value | Frontend source | Authoritative source | Result | Follow-up |
| --- | --- | --- | --- | --- |
| Published room count | Length of `/public/rooms` | PostgreSQL room publication state | Pass | None. |
| Room names, descriptions and categories | Public/staff room DTOs | Room translations/catalogue | Pass | Localized category labels are presentation copy. |
| Capacity | Room DTOs | PostgreSQL `Room.minPlayers/maxPlayers` | Pass | Inputs derive their bounds from the selected room. |
| Gameplay duration | Room DTOs | PostgreSQL `Room.durationMinutes` | Pass with known domain conflict | The separate 90-minute schedule interval remains **NEEDS BUSINESS CONFIRMATION**; do not collapse these values in the UI. |
| Success rate and intensity | Room DTOs | PostgreSQL room fields | Pass | Success rate remains secondary presentation data. |
| Difficulty | Not represented as an independent mutable rule | Current room intensity/content model | Pass | Adding a second difficulty scale is **NEEDS BUSINESS CONFIRMATION**. |
| Room media | Room/media DTOs | PostgreSQL media metadata plus configured storage | Pass | Static keyhole art is an explicit neutral fallback, not room data. |
| Price per person and total | Pricing, availability and booking DTOs | Effective price rules and immutable price snapshots | Pass | The API's duplicated fixed `TND` presentation remains **NEEDS BUSINESS CONFIRMATION** if multi-currency is desired. |
| Availability and slot state | Availability/schedule DTOs | PostgreSQL session slots plus booking rules | Pass | No fallback or fabricated availability is shown. |
| Schedule dates/times | Schedule DTOs | PostgreSQL session slots | Pass | Frontend performs formatting only. |
| Reservation reference/status/customer/total | Booking DTOs | PostgreSQL booking/customer/price snapshot | Pass | Status labels are UI translations of shared values. |
| Dashboard totals and report numbers | Today/report DTOs | Server read models over PostgreSQL | Pass | No sample KPI values remain in runtime components. |
| Venue phone, email, address and coordinates | Venue DTO/settings DTO | PostgreSQL `Venue` | Pass | Missing email/street/hours are omitted rather than invented. |
| Opening hours | Not displayed | No approved model/value | Pass by omission | Adding hours is **NEEDS BUSINESS CONFIRMATION**. |
| Team Building participant range | `Venue.teamBuildingPolicy` from the API | PostgreSQL `Venue.teamBuildingMinParticipants/teamBuildingMaxParticipants` | Pass | The seeded 4–300 values are bootstrap defaults. Authorized staff can manage the venue policy in Settings, and API validation reads the same persisted values. |
| Team Building lead status/count | Staff lead/report DTOs | PostgreSQL Team Building records | Pass | A constrained status-transition policy is **NEEDS BUSINESS CONFIRMATION**. |
| Search horizon | API and first-party date controls import one shared 180-day constant | Shared contract enforced by the availability service | Pass with static policy | Inputs enforce the same maximum as the API. Changing the approved horizon remains **NEEDS BUSINESS CONFIRMATION**. |
| Timezone | Repeated frozen `Africa/Tunis` policy | Venue/domain policy | Pass with technical duplication | Centralize the frontend literal without changing its value or semantics. |

## Static content that is allowed

- Brand name, logo, keyhole artwork, icons and social artwork.
- Localized navigation, headings, CTA labels, help text and editorial story copy.
- Locale route segments and dashboard route labels.
- Semantic colors, breakpoints, layout measurements and other design tokens.
- Empty/error-state wording that does not assert a business fact.
- Test fixtures under test files; they are not imported by production routes.
- Safe local/test notification adapters required to prevent real external side effects during development.

## Development URL and configuration review

| Location | Value | Classification | Action |
| --- | --- | --- | --- |
| `apps/web/.env.example`, README and Playwright config | localhost web/API URLs | Legitimate development defaults | The active verification environment uses port 3001, so every recorded command must set `E2E_BASE_URL` and matching origins explicitly. |
| `apps/web/services/api-client.ts` browser fallback | Same-origin `/v1` | Pass | The earlier loopback browser fallback was removed; an omitted public variable no longer points a deployed visitor at their own machine. |
| Next.js/server session API fallbacks | `127.0.0.1:4000` | Legitimate server-side development defaults | Production must provide `API_INTERNAL_URL`. |
| API origin defaults | localhost 3000/3001 | Legitimate development allowlist | Production must provide an exact explicit allowlist. |
| Migration/parity tooling | local PostgreSQL and MongoDB ports | Legitimate one-off development tooling | Never treat these as production defaults. |
| `apps/web/config/site.ts` | `https://venuepilot.example` fallback | Deployment assumption | Production should set `NEXT_PUBLIC_SITE_URL`; retain the brand canonical only if ownership is confirmed. |
| API problem-detail type URI | `https://api.venuepilot.example/problems/...` | Non-navigation identifier but deployment-specific | Document or configure the authority before production. |

## Development-debris scan

No runtime `TODO`, `FIXME`, `HACK`, `debugger`, `console.log`, fake booking data, or active mock catalogue was found. Matches for `mock` are confined to tests, and matches for `template` refer to notification or metadata templates rather than placeholder pages.

The removed `/ma-reservation` implementation was a labeled visual demo containing hardcoded reservation details and local-only status simulation. It must remain retired unless a real customer-management policy and authenticated API are approved; restoring that behavior is **NEEDS BUSINESS CONFIRMATION**.

Removed static adapters, static room scenarios, static price configuration, and the booking demo are absent from the current runtime tree. They should not be reintroduced as fallbacks because an API failure must remain distinguishable from valid empty business data.

## External-provider status

| Provider/capability | Development status |
| --- | --- |
| Email | The outbox/provider interface and safe local sink are implemented. Booking deliveries remain receipt-only; when the worker and credential-delivery flag are explicitly enabled outside production, staff reset/invitation links are written to a private local mailbox directory with restrictive permissions. Production email delivery is not configured. |
| Web Push | Subscription persistence/API foundation exists. No VAPID/public-key delivery path is enabled, and the UI does not request permission automatically. |
| Google Calendar | Confirmation links open Google's event composer; no account integration or write occurs. |
| WhatsApp | Reported as unsupported by the integrations status surface; no messaging side effect exists. |
| Konnect | Reported as unsupported; no payment transaction path exists. |
| Media storage | Validated local managed storage exists for single-node development. Persistent volume, backup/restore and shared/object storage are production work. |

## Follow-up boundary

Technical centralization may remove repeated formatting constants and unsafe URL fallbacks without changing observable business behavior. Duration, currency, search horizon, opening hours, room lifecycle, Team Building transition/package/SLA policy, and any new customer self-service behavior must remain **NEEDS BUSINESS CONFIRMATION** until approved.
