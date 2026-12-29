# Staff dashboard architecture

## Decision

The staff product lives in the existing Next.js application at `/dashboard`. It is a separate route tree, layout, bundle and PWA scope, but it shares the existing workspace, API contracts, brand assets and deployment. NestJS remains the security and business-rule authority.

Runtime topology remains one Next.js process, one NestJS process and PostgreSQL behind the existing reverse proxy. No second admin application, Redis instance or UI-only business store is introduced.

## Request and security flow

1. The browser reaches web and `/v1` on the same public origin; local Next.js rewrites mirror the production reverse-proxy topology.
2. NestJS creates a revocable, opaque session in an `HttpOnly`, `Secure`-in-production, `SameSite=Strict`, path `/` cookie.
3. Dashboard server reads forward that cookie to the internal API with `cache: "no-store"`. Page-level data access verifies the session close to every protected read.
4. Interactive requests use the same cookie plus `X-Requested-With: XMLHttpRequest`; NestJS applies same-origin, session and permission guards.
5. Frontend capability checks shape navigation and controls only. Every API read and mutation enforces its permission independently.
6. Dashboard routes are dynamic/private, and the API marks every `/v1/staff/**` response `private, no-store` with surrogate caching disabled. Neither layer may enter a shared/public cache.

## Frontend boundaries

- `app/[locale]` remains the public multilingual experience.
- `app/dashboard` is French-first and owns its operational layout, authentication screens, manifest and offline fallback.
- Server components provide initial authenticated state where useful; focused client components own filters, dialogs and mutations.
- Public API responses, dashboard reads, and named auth/booking command responses are runtime-validated with Zod contracts. Several generic operational mutation acknowledgements are intentionally ignored and currently parsed as `unknown`; named shared command-response schemas remain follow-up work before third-party clients depend on them.
- Interactive lists use abortable request-local state plus explicit refresh and focus/reconnect invalidation. No query cache or giant global store is currently introduced.
- Expensive report/export code is route-loaded and never enters public bundles.

## Backend boundaries

- Existing booking, schedule, pricing and notification services remain canonical; dashboard endpoints call them rather than recreating rules.
- Read models compose operational DTOs for Today, lists and detail views without changing domain state.
- Mutations are optimistic-concurrency aware where records can be edited and append `AuditEvent` rows.
- Historical booking prices always come from `PriceSnapshot`; price changes create future-effective rules rather than rewriting snapshots.
- Unsupported behavior—room lifecycle, booking override/reschedule, payments and MFA—is not represented as an action.

## Realtime and PWA

- The durable PostgreSQL inbox is the source of truth. Initial delivery uses refetch-on-focus and reconnect refresh; bounded polling is not currently implemented. Push is an optional additional channel, never the only record.
- The service worker is scoped to `/dashboard/`. It caches only icons and a non-sensitive offline document, never `/v1` responses or authenticated dashboard HTML.
- Offline mutations are blocked and never reported as successful. Returning online reloads authoritative operational state.
- Push subscriptions are tied to an authenticated staff user/device and removed or disassociated on logout.

## Deferred architecture

No room operational-state machine, schedule override, booking reschedule, payment state, marketing CRM, MFA flow or multi-instance realtime bus is added. Those require explicit domain and operational approval.
