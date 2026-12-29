# Architecture

## Runtime shape

```text
Browser
  └─ apps/web (Next.js App Router)
       └─ versioned HTTPS API
            └─ apps/api (NestJS modular monolith)
                 └─ Prisma Client → PostgreSQL
                 └─ transactional outbox → notification worker/provider interface
```

The public site uses Server Components for catalogue, pricing, venue data and SEO content. Client Components are limited to availability search, booking, locale-aware mobile navigation and the team-building form. All business reads and writes go through `services/api-client.ts`; legacy static adapters are no longer a production data source.

The API is a modular monolith. Each bounded context co-locates its controller, DTOs, service and tests under `src/modules`: `catalog`, `pricing`, `availability`, `bookings`, `schedule`, `notifications`, `team-building`, `auth`, `health`, and the grouped `staff-operations` read/write modules. Shared HTTP concerns live under `src/common`; environment and Prisma lifecycle code live under `src/infrastructure`; migration and parity tooling lives under `src/tools`.

Prisma’s schema remains centralized at `apps/api/prisma/schema.prisma`. That is the source for generated relation types and SQL migrations. Domain rules are intentionally not put in generated database models: they remain in the owning module service, where they can be tested without a second model abstraction.

## PostgreSQL model

- Catalogue: `Venue`, `Room`, `RoomTranslation`, `MediaAsset`. Venue contact/location and Team Building participant limits, plus room capacity, duration, intensity, success rate, publication state, translations and media, are database-owned facts exposed through the catalogue API.
- Scheduling and price: `SessionSlot`, `PriceRule`.
- Booking: `Customer`, `Booking`, `PriceSnapshot`, `BookingEvent`.
- B2B: `TeamBuildingLead`.
- Staff security: `StaffUser`, `Role`, `Permission`, joins, sessions and single-use password-reset tokens.
- Delivery and accountability: `OutboxEvent`, `Notification`, `AuditEvent`.
- Migration lineage: `MigrationRecord` keyed by migration version, source collection and source ID.

The database migration adds range/check constraints and a partial unique index that permits only one active booking per slot. Booking acquisition additionally locks the slot in a serializable transaction, validates room capacity/publication/time, snapshots the applied price, records history, and writes an outbox event atomically. Idempotency keys make safe retries return the original booking.

## API domains

All routes are prefixed with `/v1`; OpenAPI is served at `/docs`. The table below summarizes core domains rather than serving as a complete route list. The complete current inventory is maintained in `docs/qa/dev-route-inventory.md`, and detailed staff capability status is in `docs/dashboard/api-capability-matrix.md`.

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/health/live`, `/health/ready` | Process and PostgreSQL health |
| GET | `/public/venue` | Public venue facts |
| GET | `/public/rooms` | Localized published-room list |
| GET | `/public/rooms/:slug` | Localized room detail |
| GET | `/public/pricing` | Active tiers or party-size quote |
| GET | `/public/availability` | Live canonical slot states and same-day phone-only policy |
| POST | `/public/bookings` | Atomic booking request; requires `Idempotency-Key` |
| GET | `/public/bookings/:reference` | Scoped confirmation read using a management token |
| POST | `/public/team-building-leads` | Corporate enquiry intake |
| POST/GET | `/staff/auth/*` | Login, logout, current profile and secure recovery |
| POST | `/staff/bookings` | Permission-protected manual booking using the public business rules |
| PATCH | `/staff/bookings/:reference/status` | Permission-protected state transition |
| POST | `/staff/schedule/slots/generate` | Generate fixed 90-minute room slots |
| PATCH | `/staff/schedule/slots/:slotId/availability` | Toggle one unowned slot |
| PATCH | `/staff/schedule/slots/:slotId/time` | Edit an unowned slot's local date/time |
| PATCH | `/staff/schedule/rooms/:roomId/day/availability` | Enable/disable one Tunisia business day |
| DELETE | `/staff/schedule/slots/:slotId` | Delete an unreferenced slot |
| DELETE | `/staff/schedule/rooms/:roomId/day` | Clear an unreferenced room/day schedule |
| DELETE | `/staff/schedule/rooms/:roomId/slots` | Clear all unreferenced slots for a room |
| GET/POST/PATCH | `/staff/dashboard`, `/staff/bookings`, `/staff/customers`, `/staff/team-building`, `/staff/notifications`, `/staff/pricing`, `/staff/reports`, `/staff/rooms`, `/staff/users` | Permission-scoped operational read models and commands; see the complete inventory |
| GET/PATCH | `/staff/integrations`, `/staff/audit`, `/staff/settings/venue` | Permission-scoped administration/status surfaces |

Brand artwork and translated interface language are static application assets. Public room facts, venue contact/location data, pricing, session inventory, success rates and reservation state are not duplicated in frontend constants.

## Security and failure behavior

- Strict DTO validation rejects unknown input.
- Public mutations and recovery/login routes are throttled.
- Staff sessions are revocable, HTTP-only, `SameSite=Strict` cookies; stored values are hashes.
- Staff commands require a session, same-origin request and explicit server-side permission.
- Recovery responses do not reveal whether an account exists, and tokens are hashed/single use.
- Logs contain method, route, status, duration and request ID—not bodies, tokens or customer data.
- Errors use RFC 7807-style problem details and stable internal codes.
- CORS is an explicit allowlist. Production startup rejects the bundled development secrets.

The booking outbox worker is implemented with leased row claims, idempotent per-channel notification records, retry state, and a safe local/test provider. Production startup refuses to enable that local sink; a real idempotent provider, staff distribution, monitoring, and delivery smoke test remain release gates.
