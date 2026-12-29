# Development route inventory

Audit date: 10 September 2026.

This inventory describes the current source tree. It separates implementation from verification:

- **HTTP smoke** means a read-only request was made against the development services on ports 3001/4000 during this audit.
- **Current Chromium E2E** means the final 10 September 2026 run passed 7/7 tests in 1.9 minutes at the explicitly allowed `:3001` origin, with staff credentials and both mutation gates enabled.
- **Historical browser QA** refers to the dated evidence in `docs/ux/visual-qa.md` or `docs/dashboard/visual-qa.md` and must not be presented as a fresh run.
- All API paths below are relative to `/v1`.

## Public routes

`{locale}` is one of `fr`, `en`, or `ar`. Public routes share the localized loading, error, and not-found boundaries in `apps/web/app/[locale]`.

| Route | Auth | Role/permission | API dependencies | Responsive | Tested | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `/` | None | None | None | N/A | HTTP smoke | Implemented; temporary redirect to `/fr` returned 307. |
| `/{locale}` | None | None | `GET /public/rooms`, `GET /public/venue`, optional `GET /public/availability` | Current screenshots at 1440×900, 1280×800, 390×844 and 360×800 | HTTP smoke for FR/EN/AR; current Chromium locale/direction and mutation-enabled finder flow | Implemented and verified for the primary discovery path. |
| `/{locale}/experiences` | None | None | `GET /public/rooms`, `GET /public/venue`, optional `GET /public/availability` | Historical multi-viewport evidence | HTTP smoke for FR/EN/AR; historical browser QA | Implemented; fresh filter/availability browser coverage remains required. |
| `/{locale}/experiences/[slug]` | None | None | `GET /public/rooms/:slug`, `GET /public/venue`, `GET /public/availability` | Current 390×844 room-first check; historical desktop evidence | HTTP smoke for a seeded room in FR/EN/AR; current Chromium mobile room-first flow | Implemented; booking CTA and live availability remain actionable in the first mobile viewport. |
| `/{locale}/reservation` | None | None | `GET /public/rooms`, `GET /public/venue`, `GET /public/availability`, `POST /public/bookings` | Current desktop workflow; historical multi-viewport evidence | Current Chromium invalid-deep-link and real race→recovery→success workflow | Implemented; the real 409 preserved the draft and replacement-slot booking reached confirmation. |
| `/{locale}/reservation/confirmation` | Management token in query string | None | `GET /public/bookings/:reference`, venue fallback | Current desktop workflow; historical multi-viewport evidence | Current token-scoped confirmation after a real booking | Implemented and non-indexable. |
| `/{locale}/tarifs` | None | None | `GET /public/pricing` | Historical multi-viewport evidence | Current Chromium semantic price-table check; HTTP smoke for FR/EN/AR | Implemented; pricing failures are distinct from an empty tariff list. |
| `/{locale}/team-building` | None | None | `GET /public/venue`, `POST /public/team-building-leads` | Historical multi-viewport evidence | HTTP smoke for FR/EN/AR; historical browser QA | Implemented; current submission E2E is still required. |
| `/{locale}/faq` | None | None | `GET /public/rooms` | Historical multi-viewport evidence | HTTP smoke for FR/EN/AR; historical browser QA | Implemented; data-dependent questions are omitted when catalogue data is unavailable. |
| `/{locale}/visiter` | None | None | `GET /public/venue` | Historical multi-viewport evidence | HTTP smoke for FR/EN/AR; historical browser QA | Implemented. |

The 27 localized page combinations above returned HTTP 200 during the read-only route smoke on 10 September 2026. That check proves reachability, not layout, accessibility, or workflow correctness.

## Dashboard routes

Every protected route first verifies `GET /staff/auth/session` in the protected layout. Navigation visibility is advisory; the API independently enforces the permissions shown below.

| Route | Auth | Role/permission | API dependencies | Responsive | Tested | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `/dashboard/connexion` | Public credential boundary | None | `POST /staff/auth/login` | Current desktop/mobile workflow | Current Chromium login and logout/Back checks | Implemented; the current run supplied an active isolated staff fixture. |
| `/dashboard/mot-de-passe-oublie` | Public recovery boundary | None | `POST /staff/auth/password-reset/request` | Responsive implementation | Targeted API token tests; no current browser recovery E2E | UI/API implemented. When the development worker and credential-delivery flag are explicitly enabled, the worker writes the link to a private local mailbox; production delivery is deferred. |
| `/dashboard/reinitialiser` | Public reset token | None | `POST /staff/auth/password-reset/complete` | Responsive implementation | Targeted reset-token lifecycle/concurrency tests; no current browser recovery E2E | Completion UI/API implemented; a usable dev link can come from the opt-in private local mailbox. |
| `/dashboard` | Required | `dashboard:read` | `GET /staff/dashboard/today` | Current Chromium at all seven requested viewports | Current route matrix plus desktop/mobile workflow | Implemented and verified. |
| `/dashboard/bookings` | Required | `booking:read`; `booking:export` for CSV | `GET /staff/bookings`, `GET /staff/bookings/export.csv`, `GET /public/rooms` | Current Chromium at all seven requested viewports | Current route matrix and booking lookup; cross-role integration verifies manager filtered export, reception denial and formula defense | Implemented and verified at the API boundary; export was not submitted through Playwright. |
| `/dashboard/bookings/new` | Required | `booking:write` | `GET /public/rooms`, `GET /public/availability`, `POST /staff/bookings` | Current Chromium at all seven requested viewports | Current route matrix; no manual-booking submission | Implemented; the real workflow creates its fixture through the public API. |
| `/dashboard/bookings/[reference]` | Required | `booking:read`; `booking:write` for transitions/notes | `GET /staff/bookings/:reference`, status and note mutations | Current desktop and 390×844 workflow | Current real note, telephone action and `PENDING → CONFIRMED` workflow | Implemented and verified for the tested transition. |
| `/dashboard/schedule` | Required | `schedule:read`; `schedule:write` for changes | schedule day, impact, generation, slot/day edit and safe delete endpoints | Current Chromium at all seven requested viewports | Current route matrix and confirmed-booking lookup; schedule mutations not exercised | Implemented; specialized schedule writes remain outside browser E2E. |
| `/dashboard/rooms` | Required | `catalogue:read`; `catalogue:write` for edits/media | room list/detail/update and media endpoints | Current Chromium at all seven requested viewports | Current route matrix; content/media mutations not exercised | Implemented; room detail is query-driven on the same route. |
| `/dashboard/customers` | Required | `customer:read` | `GET /staff/customers` | Current Chromium at all seven requested viewports | Current route matrix | Implemented. |
| `/dashboard/customers/[id]` | Required | `customer:read`; `customer:write` for notes | customer detail and notes | Responsive implementation | No route-level Playwright coverage | Implemented; detail/note workflow needs current E2E. |
| `/dashboard/team-building` | Required | `team-building:read`; optional `staff:read` | lead list; staff list for owner labels | Current Chromium at all seven requested viewports | Current route matrix | Implemented. |
| `/dashboard/team-building/[id]` | Required | `team-building:read`; `team-building:write`; optional `staff:read` | lead detail/update/notes; staff list | Responsive implementation | No route-level Playwright coverage | Implemented; detail/update workflow needs current E2E. |
| `/dashboard/notifications` | Required | `notifications:read`; `notifications:write` for read state/preferences | inbox, read-all, item read, preferences | Current Chromium at all seven requested viewports | Current route matrix and desktop/mobile entity deep-link workflow | Implemented with focus/reconnect refresh; there is no realtime transport or bounded poll. |
| `/dashboard/pricing` | Required | `pricing:read`; `pricing:write` for a future version | pricing read/create-version | Current Chromium at all seven requested viewports | Current route matrix; write workflow not exercised | Implemented. |
| `/dashboard/reports` | Required | `reports:read` | operations report, public room filter | Current Chromium at all seven requested viewports | Current route matrix; manager-positive and role-denial integration checks | Implemented and verified at the API boundary; CSV export belongs to Bookings, not Reports. |
| `/dashboard/staff` | Required | `staff:read`; `staff:write` for mutations | users, roles, create/update/reset | Current Chromium at all seven requested viewports | Current route matrix; staff mutations not exercised | Implemented; invitations/resets have an opt-in worker-backed private local mailbox in development, while production delivery remains deferred. |
| `/dashboard/integrations` | Required | `integrations:read` | integration status | Current Chromium at all seven requested viewports | Current route matrix | Implemented as a truthful capability/status surface, not a provider configuration screen. |
| `/dashboard/audit` | Required | `audit:read`; optional `staff:read` | audit list; staff filter | Current Chromium at all seven requested viewports | Current route matrix | Implemented. |
| `/dashboard/settings` | Required | `settings:read`; `settings:write` for venue changes | venue contact/map and Team Building participant-limit settings; optional integration status | Current Chromium at all seven requested viewports | Current route matrix; mutation not exercised | Implemented; account security is intentionally on `/dashboard/profile`. |
| `/dashboard/profile` | Required | Any authenticated staff user | `POST /staff/auth/password/change` | Current Chromium at all seven requested viewports | Current route matrix; password mutation not exercised | Implemented; successful change revokes sessions and requires sign-in. |

The unauthenticated HTTP smoke confirmed that all protected URLs redirect to `/dashboard/connexion?reason=expired`. The current authenticated owner run passed all 105 top-level route/viewport combinations and the desktop/mobile operational workflow. Separate integration fixtures passed owner, manager, reception and game-master authorization boundaries, immediate role-change enforcement and notification ownership.

## Framework and PWA routes

| Route | Auth | API dependencies | Tested | Status |
| --- | --- | --- | --- | --- |
| `/robots.txt` | None | None | HTTP smoke | Implemented; indexing is controlled by deployment configuration. |
| `/sitemap.xml` | None | `GET /public/rooms` only when indexing is enabled | HTTP smoke while indexing was disabled; focused fallback test | Implemented; when catalogue loading fails, the sitemap retains 21 localized static URLs and omits only dynamic room entries. |
| `/favicon.ico`, `/icon.png`, `/opengraph.png` | None | None | Build/static evidence | Implemented. |
| `/dashboard/manifest.webmanifest` | None | None | Current Chromium E2E; HTTP smoke | Implemented with verified dashboard scope/start URL and icon declarations. |
| `/dashboard/sw.js` | None | None | Current Chromium E2E | Implemented; current cache inspection found no `/v1` or protected dashboard HTML entries. |
| `/dashboard/offline.html` and PWA icons | None | None | Current Chromium offline/reconnect workflow; historical browser QA | Implemented; offline mutation was rejected and reconnect restored authoritative state. |
| `/docs` on the API origin | None in development | Generated OpenAPI document | Current OpenAPI smoke | Implemented by NestJS bootstrap; the generated document contained 60 paths and all 68 inventoried operations. |

## Legacy and compatibility routes

The following permanent redirects are implemented in `apps/web/next.config.ts` and returned HTTP 308 during the audit:

| Legacy route | Destination |
| --- | --- |
| `/experiences` | `/fr/experiences` |
| `/experiences/:slug` | `/fr/experiences/:slug` |
| `/reservation` | `/fr/reservation` |
| `/reservation/confirmation` | `/fr/reservation/confirmation` |
| `/tarifs` | `/fr/tarifs` |
| `/team-building` | `/fr/team-building` |
| `/faq` | `/fr/faq` |
| `/visiter` | `/fr/visiter` |

Next.js preserves query parameters on these redirects, including booking-confirmation tokens.

The former `/ma-reservation` page was an explicitly labeled local demonstration with hardcoded booking data and simulated mutations. Its removal is correct. Restoring it or redirecting it to a real management workflow would imply unapproved cancellation/rescheduling behavior and is **NEEDS BUSINESS CONFIRMATION**.

## API route inventory

There are 68 controller operations under `/v1` in the current source tree. The current OpenAPI smoke exposed 60 paths/all 68 operations, and both health endpoints passed.

| Domain | Operations | Guard / permission | Current web consumer |
| --- | --- | --- | --- |
| Health | `GET /health/live`, `GET /health/ready` | Public operational endpoints | Deployment/runtime checks |
| Public catalogue | `GET /public/venue`, `GET /public/rooms`, `GET /public/rooms/:slug` | Public | Public site; venue/rooms also support dashboard forms |
| Public pricing and availability | `GET /public/pricing`, `GET /public/availability` | Public | Pricing, catalogue and booking surfaces |
| Public bookings | `POST /public/bookings`, `GET /public/bookings/:reference` | Public mutation throttling; token-scoped read | Public booking and confirmation |
| Public leads/media | `POST /public/team-building-leads`, `GET /public/media/:storageKey` | Public; lead mutation throttled | Team Building form; API-authorized managed media URLs |
| Authentication | `POST /staff/auth/login`, `POST /staff/auth/logout`, `GET /staff/auth/me`, `GET /staff/auth/session`, reset request/complete, password change | Credential/recovery/session boundaries | Dashboard uses session/login/logout/reset/change; `/me` is not used by the web client |
| Staff bookings | list, CSV export, detail, create, status transition, note | `booking:read`, `booking:write`, or `booking:export` | Bookings, Today links and manual booking |
| Schedule | day, impact, generate, slot availability/time, day availability, delete slot/day/all-room slots | `schedule:read` or `schedule:write` | Schedule; all-dates room clear intentionally has no UI |
| Staff access | users, roles, create/update user, password reset | `staff:read` or `staff:write` | Staff and optional owner/filter lookups |
| Administration | integrations, audit, venue contact/map and Team Building participant-limit settings read/write | integration/audit/settings permissions | Integrations, Audit and Settings |
| Customers | list, detail, note | `customer:read` or `customer:write` | Customers |
| Notifications | inbox, read-all, item read, preferences GET/PUT, push subscriptions GET/POST/DELETE | notification read/write | Inbox/preferences; push-subscription routes are dormant until provider configuration |
| Staff pricing | read, create future version | pricing read/write | Pricing |
| Reports | operations report | `reports:read` | Reports |
| Rooms/media | list, detail, update, attach/upload/update/delete media | catalogue read/write | Rooms |
| Team Building | list, detail, update, notes | Team Building read/write | Team Building |
| Today | `GET /staff/dashboard/today` | `dashboard:read` | Today |

`GET /staff/auth/me` and `GET /staff/auth/session` overlap semantically. Keep both only if the bare-profile and wrapped-session contracts are intentionally public; otherwise document a deprecation path instead of deleting one silently.

## Route findings and remaining QA

- No current application link points to a missing internal page, and no duplicate Next.js page route was found.
- Public routes have localized loading, error, and not-found boundaries. Protected dashboard routes have shared loading/error boundaries. Dashboard has no branded not-found boundary, and auth routes have no route-group loading/error boundary.
- Booking detail, note, confirmation and notification-link behavior have current desktop/mobile mutation evidence. Dynamic customer and Team Building detail routes and most specialized management mutations remain outside the current Playwright sweep. Report/export and cross-role authorization are covered by the final integration suite rather than browser submission.
- The recorded seven-test run supplied `E2E_STAFF_EMAIL`/`E2E_STAFF_PASSWORD` and enabled both mutation gates. Future runs without those inputs skip protected/mutating tests and must be reported as skipped, not passed.
- Current public and dashboard captures plus contact sheets are stored under `docs/qa/screenshots/`; they supplement, rather than replace, the assertions above.
- Most dashboard modules inherit the generic `VenuePilot Staff` document title. Today, booking routes, auth routes, and Profile have explicit metadata; other module/detail routes do not.
- The public sitemap fallback has focused coverage: a catalogue outage retains the 21 localized static URLs and omits only dynamic room entries.
