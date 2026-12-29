# Staff dashboard API capability matrix

Audit date: 2026-09-10.

This is the implementation-facing release gate for the staff dashboard brief. It was checked against the NestJS controllers and services, Prisma schema/migration/seed, API integration tests, and `@venuepilot/contracts`. An endpoint is not marked ready merely because a dashboard screen exists.

## Conventions and security boundary

- Every path below is relative to `/v1`.
- Except for authentication recovery/login and public managed media, staff routes use an opaque HttpOnly session cookie. The cookie is `SameSite=Strict`, `Secure` in production, and has path `/`.
- Staff mutations also require an allowed `Origin` and `X-Requested-With: XMLHttpRequest`. Permission checks are made by NestJS on every request from current database role assignments; frontend visibility is not the security boundary.
- Every `/v1/staff` response, including authentication and error responses, is marked `private, no-store` with surrogate caching disabled and `Vary: Cookie`; public catalogue/media caching is unaffected.
- `READY` means the API supports the stated operation now. `PARTIAL` means a safe subset is implemented and the missing behavior is named. `BLOCKED` means the route or storage foundation exists but cannot deliver the product outcome in production. `DECISION` means adding it would change or extend approved business behavior.
- Paginated routes default to page 1 and 25 records and cap `pageSize` at 100 unless stated otherwise.

## Capability inventory

| Dashboard need | Existing endpoint | Permission | Ready? | Missing work |
| --- | --- | --- | --- | --- |
| Sign in | `POST /staff/auth/login` | Public credential boundary; throttled | READY | A deployable active owner account still has to be provisioned securely. |
| Current identity and capabilities | `GET /staff/auth/me`; `GET /staff/auth/session` | Authenticated session | READY | No device/session inventory is modeled. |
| Sign out | `POST /staff/auth/logout` | Authenticated session | READY | Revokes the current session and all active push subscriptions for that staff user. |
| Forgot/reset password | `POST /staff/auth/password-reset/request`; `POST /staff/auth/password-reset/complete` | Public recovery boundary; throttled | PARTIAL | When both development flags are explicitly enabled outside production, the worker writes a usable link to a permission-restricted local mailbox without logs or network delivery. Completion consumes the token and revokes sessions and push subscriptions. A production email/provider path is not configured. |
| Change current password | `POST /staff/auth/password/change` | Authenticated session | READY | Revokes every session and push subscription, then requires reauthentication. MFA is not implemented. |
| Today command centre | `GET /staff/dashboard/today?date=YYYY-MM-DD` | `dashboard:read` | READY | Attention currently covers pending bookings and failed booking notification deliveries. Room lifecycle, conflicts and preparation/checklist alerts have no approved model. |
| Booking list/search/filter | `GET /staff/bookings?page=&pageSize=&query=&dateFrom=&dateTo=&roomId=&status=&sourceChannel=` | `booking:read` | READY | Search covers reference/name/email/phone. `dateTo` is inclusive to staff by using an exclusive next-business-date bound. |
| Booking detail | `GET /staff/bookings/:reference` | `booking:read` | READY | Returns canonical customer snapshot, allowed transitions, immutable price snapshot, notes, history and notification delivery records. No reschedule command exists. |
| Manual booking | `POST /staff/bookings` with `Idempotency-Key` | `booking:write` | READY | Delegates to the same atomic booking service and frozen capacity/daily-limit/sibling-blocking/pricing rules; there is no staff override. |
| Booking status action | `PATCH /staff/bookings/:reference/status` | `booking:write` | READY | Only server-approved transitions are accepted with optimistic booking version. No bulk transition endpoint exists. |
| Booking operational note | `POST /staff/bookings/:reference/notes` | `booking:write` | READY | Append-only in the current API; note edit/delete is not implemented. |
| Filtered booking export | `GET /staff/bookings/export.csv` | `booking:export` | READY | Server-generated CSV, 10,000-row cap, filter-aware, formula-injection guarded, audited and `private, no-store`. XLSX formatting from the old dashboard is intentionally not reproduced. |
| Schedule day read | `GET /staff/schedule?date=YYYY-MM-DD&roomId=` | `schedule:read` | READY | Day-focused read only; there is no server week view or operational-group filter. |
| Schedule day impact | `GET /staff/schedule/impact?date=YYYY-MM-DD&roomId=` | `schedule:read` | READY | Reports total/mutable/history-protected/open/unavailable for one date. It cannot preview the all-dates room-clear endpoint. |
| Generate 90-minute slots | `POST /staff/schedule/slots/generate` | `schedule:write` | READY | Inclusive range, one daily time window, maximum 366 days. The ineffective legacy weekend-time input is not preserved. |
| Toggle one slot | `PATCH /staff/schedule/slots/:slotId/availability` | `schedule:write` | READY | Restricted to unowned `OPEN`/`UNAVAILABLE` slots. Mutation does not accept a client version even though the row has one. |
| Edit one slot time | `PATCH /staff/schedule/slots/:slotId/time` | `schedule:write` | READY | Row-locked and refuses any slot with booking history; no client version precondition. |
| Enable/disable a room day | `PATCH /staff/schedule/rooms/:roomId/day/availability` | `schedule:write` | READY | Changes only open/unavailable slots; booked/blocked history remains protected. |
| Delete/clear schedule | `DELETE /staff/schedule/slots/:slotId`; `DELETE /staff/schedule/rooms/:roomId/day`; `DELETE /staff/schedule/rooms/:roomId/slots` | `schedule:write` | PARTIAL | Destruction refuses slots with any booking history and is audited. The broad all-dates room clear lacks an equivalent impact preview and should not be exposed without an additional scoped confirmation design. |
| Room list/detail | `GET /staff/rooms?query=&publicationStatus=&page=&pageSize=`; `GET /staff/rooms/:id` | `catalogue:read` | READY | Reads canonical room, localized content, publication state and ordered media. |
| Edit approved room content | `PATCH /staff/rooms/:id` | `catalogue:write` | READY | Optimistic version; category, intensity, success rate, publication, order and translations only. Slug, capacity, duration and operational group are deliberately frozen. |
| Create/delete a room or grouping | None | — | DECISION | Legacy scenario/chapter create/delete has no canonical command. Approve lifecycle, migration and schedule/history semantics before adding it. |
| Manage room media metadata | `POST /staff/rooms/:id/media`; `PATCH /staff/rooms/:roomId/media/:mediaId`; `DELETE /staff/rooms/:roomId/media/:mediaId` | `catalogue:write` | READY | Supports hero selection, localized alt text and per-item order. External metadata URLs must be HTTPS or approved `/media/` paths. No batch reorder endpoint. |
| Upload managed room media | `POST /staff/rooms/:id/media/upload` (multipart `file`) | `catalogue:write` | PARTIAL | Validates size, allowlisted MIME and magic bytes and uses opaque keys. Local disk needs a persistent `MEDIA_STORAGE_ROOT`, backup/restore policy, and a shared/object store before multi-instance deployment. |
| Serve managed media | `GET /public/media/:storageKey` | Public, DB-authorized opaque key | READY | Immutable caching is appropriate for UUID-keyed objects. Missing local files still require operational monitoring. |
| Room operational lifecycle | None | — | DECISION | Ready/arrived/briefing/in-game/resetting/maintenance state is explicitly deferred until business approval. |
| Customer list/search | `GET /staff/customers?query=&page=&pageSize=` | `customer:read` | READY | Search covers name/email/phone/booking reference. `bookingCount` counts all canonical booking records; `lastVisit` counts completed visits only. |
| Customer detail/history | `GET /staff/customers/:id` | `customer:read` | PARTIAL | Includes upcoming/past bookings, completed rooms played and notes. Loaded booking history is capped at 200; non-upcoming future cancelled/archived records fall into the response's `pastBookings` bucket. |
| Customer operational note | `POST /staff/customers/:id/notes` | `customer:write` | READY | Append-only; no marketing or consent workflow is implied. |
| Team Building pipeline/list/detail | `GET /staff/team-building?status=&ownerId=&query=&page=&pageSize=`; `GET /staff/team-building/:id` | `team-building:read` | READY | Canonical statuses are `NEW`, `CONTACTED`, `PROPOSAL`, `CONFIRMED`, `COMPLETED`, `LOST`; legacy `RECEIVED` is migrated/presented as `NEW`. |
| Assign/advance Team Building lead | `PATCH /staff/team-building/:id` | `team-building:write` | PARTIAL | Optimistic version, owner validation and history are implemented. Any enum status can currently move directly to any other; a transition policy is not defined. |
| Team Building note | `POST /staff/team-building/:id/notes` | `team-building:write` | READY | Append-only. New leads originate through the public enquiry endpoint; no staff-create command exists. |
| Read pricing versions | `GET /staff/pricing` | `pricing:read` | READY | Returns current, scheduled, history and count of bookings carrying snapshots. |
| Publish future pricing version | `POST /staff/pricing/versions` | `pricing:write` | READY | Future-effective only; approved tier boundaries/currency are frozen and booking snapshots are never rewritten. |
| Correct/cancel scheduled pricing | None | — | DECISION | There is no update/delete command. An approval and safe version-correction policy is required. |
| Persistent notification inbox | `GET /staff/notifications?unread=&type=&page=&pageSize=` | `notifications:read` | PARTIAL | Per-user read state and generic, non-PII titles/action paths are ready. Only booking and Team Building producers exist; session reminder, room alert and integration-failure producers do not. |
| Mark notifications read | `PATCH /staff/notifications/:id/read`; `POST /staff/notifications/read-all` | `notifications:write` | READY | The durable record is retained; delete/clear is intentionally replaced by read state. `read-all` is capped at 2,000 events per call. |
| Notification preferences | `GET /staff/notifications/preferences`; `PUT /staff/notifications/preferences` | read/write notification permission | PARTIAL | Preferences persist and integration failures cannot be disabled, but no outbound push/email dispatcher currently applies them. |
| Push subscription inventory/opt-in/out | `GET/POST /staff/notifications/push-subscriptions`; `DELETE /staff/notifications/push-subscriptions/:id` | read/write notification permission | BLOCKED | Storage and ownership checks exist; responses expose only endpoint host. No VAPID public-key endpoint, sender, expiry cleanup or production delivery exists. |
| Realtime notification updates | None | — | PARTIAL | Durable inbox plus focus/reconnect refetch is the source of truth. No bounded polling or authenticated socket/SSE transport is implemented. |
| Operational reports | `GET /staff/reports/operations?from=&to=&roomId=` | `reports:read` | PARTIAL | Maximum 366 days; canonical statuses, players, slots, room/day aggregates, Team Building counts and snapshot-backed gross booked value. It is not payment/revenue data, and source/time-of-day dimensions are absent. |
| Staff list and role catalogue | `GET /staff/users?query=&active=&page=&pageSize=`; `GET /staff/roles` | `staff:read` | READY | Last activity is the most recent session timestamp. There is no role-definition editor. |
| Create/invite staff | `POST /staff/users` | `staff:write` | PARTIAL | The account gets an unknowable random password and reset intent, never plaintext. The opt-in development worker writes the link to the private local mailbox; production invitation delivery is not configured. |
| Edit/deactivate staff | `PATCH /staff/users/:id` | `staff:write` | PARTIAL | Supports name, active state and roles with optimistic version, self-deactivation and last-admin protection; deactivation revokes sessions/push. Staff email correction is not supported. |
| Trigger staff password reset | `POST /staff/users/:id/password-reset` | `staff:write` | PARTIAL | The safe intent/audit is processed by the opt-in development worker into the private local mailbox. Production provider delivery is not configured. |
| Integration status | `GET /staff/integrations` | `integrations:read` | PARTIAL | Truthfully reports Email/Web Push as unconfigured and Calendar/WhatsApp/Konnect as unsupported. No secret/configuration mutations or health probes exist. |
| Audit log | `GET /staff/audit?actorId=&action=&targetType=&dateFrom=&dateTo=&page=&pageSize=` | `audit:read` | PARTIAL | Major staff mutations are audited with request ID and redacted summaries. No `targetId` filter; sign-in/out, notification preferences/subscriptions and reads are not audit events. |
| Venue settings | `GET /staff/settings/venue`; `PATCH /staff/settings/venue` | `settings:read`; `settings:write` | READY | Modeled venue contact/address/map fields and Team Building participant limits are writable with optimistic version. The API validates `min <= max`; hours, other booking policy, security and generic key-value settings are intentionally absent. |
| Cross-module global search | None | — | DECISION | Booking and customer lists each provide search. A unified endpoint is optional and should be added only if reception testing justifies it. |

## Redaction and data exposure

- `StaffTodaySession` is intentionally limited to `id`, public `reference`, `status`, `startsAt`, `endsAt`, `partySize`, and room `id`/`slug`/`name`. It contains no customer object, name, email, phone or note. This permits the conservative Game Master preset to use Today without gaining `booking:read`.
- Schedule read models expose slot state and, where occupied, booking reference/status/party size only. They do not expose customer PII.
- Booking and customer PII require `booking:read` and `customer:read` respectively. CSV export has its own `booking:export` permission and audit event.
- Notification inbox rows use generic titles and entity links rather than copied customer/contact payloads. Push-subscription responses redact the endpoint path and cryptographic keys.
- Integration status never returns credentials. Audit mutations store field names and operational deltas rather than secrets.
- The initial role seed is conservative: `owner` and legacy `administrator` are full access; `manager` and legacy `subadmin` omit pricing/staff/settings writes; `reception` has Today, bookings, customers, schedule read and notifications; `game_master` has Today, schedule read, catalogue read and notifications, but no booking/customer PII permission.

## Contract coverage

`packages/contracts/src/index.ts` exports Zod response schemas/types for session identity, booking summary/detail, notes, redacted Today, schedule read, room/media, customer, Team Building, notifications/preferences/push subscriptions, pricing, reports, staff/roles, integrations, audit events and venue settings. Booking list/detail use the canonical keys `customer`, `note`, `notes`, `priceSnapshot` and `history`.

API request validation is currently defined with NestJS/class-validator DTOs rather than shared Zod request schemas. Several command responses—especially schedule impact/mutations and delete/count acknowledgements—also lack named shared response schemas. Consumers must not invent additional response fields; shared request/command schemas are a worthwhile follow-up before third-party clients are added.

## Release blockers and high-risk follow-up

1. **Production password recovery and invitation delivery is not configured.** Development can exercise the full credential handoff through the explicit, permission-restricted local mailbox, which is forbidden in production. Production still needs a selected provider, sender/DNS configuration and a bootstrap/recovery runbook.
2. **No active owner is provisioned by the seed/migration.** Migrated legacy accounts are deliberately disabled and need a controlled role assignment/reset. A secure deployment runbook or one-time bootstrap mechanism is required.
3. **The all-dates room schedule clear is broader than its preview API.** It preserves booking history and is not exposed by the dashboard UI, but the API still lacks an authoritative whole-room affected count.
4. **Managed media is single-node local storage.** A persistent volume, backups and restore validation are mandatory; use shared/object storage before horizontal API scaling.
5. **Web Push and production email are foundations, not delivered integrations.** No VAPID/public-key/sender path, production mail provider, retry operations UI or provider health check exists.
6. **Legacy room/scenario creation and deletion are not replaced.** This is intentionally safer while capacity, duration, grouping and history semantics remain frozen, but it is still a parity decision—not a completed capability.
