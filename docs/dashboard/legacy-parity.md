# Legacy dashboard parity gate

Audit date: 2026-09-10.

This gate traces actions from the real `TheRoomDash` pages/services through the old `TheRoomBack` behavior to the current canonical PostgreSQL API. It records business outcomes, not visual similarity. Where this file is more conservative than an earlier feature summary, this file governs replacement readiness because it reflects the endpoints that actually exist now.

Status meanings:

- `PRESERVE`: same approved business outcome is available.
- `IMPROVE UX`: outcome is available with a safer or clearer workflow.
- `REPLACED SAFELY`: insecure/duplicated legacy mechanics were intentionally replaced while retaining the outcome.
- `NOT NEEDED`: implementation detail had no valid business outcome to preserve.
- `API GAP`: the legacy outcome has no complete current API path.
- `NEEDS BUSINESS CONFIRMATION`: restoring it would change frozen or undefined policy.

All API paths are relative to `/v1`.

## Identity and access

| Old action | New location | New API | Permission | Result | Status |
| --- | --- | --- | --- | --- | --- |
| Staff login with browser-held JWT state | Sign in | `POST /staff/auth/login` | Credential boundary | Opaque, revocable HttpOnly cookie; generic invalid-credential response and throttling | REPLACED SAFELY |
| Fetch current profile | Dashboard shell/profile | `GET /staff/auth/me`; `GET /staff/auth/session` | Authenticated session | Current database roles and deduplicated permissions are resolved on every request | IMPROVE UX |
| Logout | Profile menu | `POST /staff/auth/logout` | Authenticated session | Current session is revoked, cookie cleared on path `/`, and the user's active push subscriptions are deactivated | IMPROVE UX |
| Forgot/reset password | Recovery | `POST /staff/auth/password-reset/request`; `POST /staff/auth/password-reset/complete` | Recovery boundary | Single-use, 15-minute hashed reset intent with a generic request response; an explicitly enabled development worker writes the usable link to a permission-restricted local mailbox without logging or network delivery | REPLACED SAFELY — production provider deferred |
| Change own password | Profile | `POST /staff/auth/password/change` | Authenticated session | Current password is verified; all sessions and push subscriptions are revoked, then reauthentication is required | REPLACED SAFELY |
| Hardcoded admin/subadmin menu checks | Dashboard navigation | Session permissions plus guarded APIs | Per capability | UI can hide unavailable destinations; NestJS independently rejects direct access | REPLACED SAFELY |

## Reservations

| Old action | New location | New API | Permission | Result | Status |
| --- | --- | --- | --- | --- | --- |
| Load pending, approved, declined and deleted collections into separate tabs | Bookings | `GET /staff/bookings?status=` | `booking:read` | One canonical Booking table represents `PENDING`, `CONFIRMED`, `DECLINED`, `ARCHIVED` and later operational states | REPLACED SAFELY |
| Search/filter reservations in the browser | Bookings | `GET /staff/bookings?query=&dateFrom=&dateTo=&roomId=&status=&sourceChannel=` | `booking:read` | Server filtering across reference/contact/date/room/status/source with pagination | IMPROVE UX |
| Open a reservation | Booking detail | `GET /staff/bookings/:reference` | `booking:read` | Canonical room/contact, snapshot price, notes, events, delivery history and allowed transitions | IMPROVE UX |
| Create a manual reservation | New booking | `POST /staff/bookings` with `Idempotency-Key` | `booking:write` | Uses the same atomic public booking rules; source is recorded as `STAFF`; no hidden override | PRESERVE |
| Approve a pending reservation | Booking detail/quick action | `PATCH /staff/bookings/:reference/status` → `CONFIRMED` | `booking:write` | Versioned transition claims capacity and sibling blocks under canonical rules | PRESERVE |
| Decline a pending/confirmed reservation | Booking detail/quick action | Same endpoint → `DECLINED` | `booking:write` | Versioned transition releases capacity when applicable and appends history/audit/outbox | PRESERVE |
| Reapprove a declined reservation | Booking detail | Same endpoint → `CONFIRMED` | `booking:write` | Allowed only when slot and daily-limit constraints can be reacquired | PRESERVE |
| Delete a reservation by moving/copying collections | Booking detail | Same endpoint → `ARCHIVED` | `booking:write` | Record, price snapshot and history remain intact; no destructive delete | REPLACED SAFELY |
| Apply approve/decline/delete to selected or all filtered reservations | — | None | — | No bulk transition command was approved; individual outcomes remain available | NEEDS BUSINESS CONFIRMATION |
| Export today/week/month/year spreadsheets in the browser | Bookings/Reports | `GET /staff/bookings/export.csv` with the same list filters | `booking:export` | Audited, server-authoritative CSV with immutable snapshot amounts and formula-injection defense | IMPROVE UX |
| Show reservation notification/delivery state | Booking detail | `GET /staff/bookings/:reference` | `booking:read` | Delivery rows come from canonical notification attempts | IMPROVE UX |
| Reschedule a reservation | — | None | — | No approved atomic reschedule command exists; the UI must not simulate one | NEEDS BUSINESS CONFIRMATION |

## Timeslots and schedules

| Old action | New location | New API | Permission | Result | Status |
| --- | --- | --- | --- | --- | --- |
| View slots for a chapter/date | Schedule | `GET /staff/schedule?date=&roomId=` | `schedule:read` | Africa/Tunis day model grouped by canonical room; booking data is reference/status/party only | IMPROVE UX |
| View schedule through legacy scenario grouping | Schedule | No group-filter endpoint; rooms carry internal `operationalGroupKey` | `schedule:read` | Individual rooms remain visible, but a staff group view is not exposed | NEEDS BUSINESS CONFIRMATION |
| Generate dated slots | Schedule | `POST /staff/schedule/slots/generate` | `schedule:write` | Inclusive range, fixed approved 90-minute slots, duplicate-safe and audited | PRESERVE |
| Supply separate weekday/weekend windows | — | None | — | The old backend ignored the weekend input, so reproducing the control would promise behavior that never existed | NOT NEEDED |
| Toggle one slot available/unavailable | Schedule quick editor | `PATCH /staff/schedule/slots/:slotId/availability` | `schedule:write` | Only unowned open/unavailable slots can change | PRESERVE |
| Edit one slot time | Schedule editor | `PATCH /staff/schedule/slots/:slotId/time` | `schedule:write` | Locked/conflict-safe; any slot with booking history is immutable | REPLACED SAFELY |
| Delete one slot | Schedule | `DELETE /staff/schedule/slots/:slotId` | `schedule:write` | Refuses deletion when any booking history exists and audits success | REPLACED SAFELY |
| Disable/enable all slots for a room/day | Schedule | `PATCH /staff/schedule/rooms/:roomId/day/availability` | `schedule:write` | Only mutable open/unavailable slots change; booked/blocked state remains authoritative | PRESERVE |
| Clear slots for a room/day | Schedule | `GET /staff/schedule/impact`; `DELETE /staff/schedule/rooms/:roomId/day` | `schedule:read` + `schedule:write` | Day impact is previewable; only slots without booking history are deleted | IMPROVE UX |
| Clear every slot for one chapter/room | Schedule | `DELETE /staff/schedule/rooms/:roomId/slots` | `schedule:write` | History is protected, but no all-dates impact endpoint exists | API GAP — safe preview missing |
| View scenario availability across a date range | Public booking/Schedule | Public availability plus day-by-day staff schedule | Public / `schedule:read` | Booking availability remains authoritative; no staff range-grid response exists | IMPROVE UX |

## Scenarios, chapters, rooms and media

| Old action | New location | New API | Permission | Result | Status |
| --- | --- | --- | --- | --- | --- |
| List scenarios | Rooms | `GET /staff/rooms` | `catalogue:read` | Canonical rooms are listed; legacy grouping is retained internally, not as another public aggregate | REPLACED SAFELY |
| Create/update/delete scenario grouping | — | None (room category can be updated through `PATCH /staff/rooms/:id`) | `catalogue:write` | There is no safe lifecycle for `operationalGroupKey` or grouping deletion | NEEDS BUSINESS CONFIRMATION |
| List chapters and open details | Rooms | `GET /staff/rooms`; `GET /staff/rooms/:id` | `catalogue:read` | Canonical room, translations, publication and media are DB-backed | IMPROVE UX |
| Create a chapter/room | — | None | — | Creation semantics for slug, capacity, duration, schedule and grouping are not approved | API GAP |
| Edit chapter name/description/category/difficulty/success/publication/order | Room editor | `PATCH /staff/rooms/:id` | `catalogue:write` | Optimistic update to canonical localized content and approved presentation fields | PRESERVE |
| Edit chapter capacity/duration/place/group | — | None | — | Capacity/duration and operational grouping are frozen verified business inputs; venue address is edited separately | NEEDS BUSINESS CONFIRMATION |
| Delete a chapter/room | — | None | — | No archive/delete lifecycle is approved for rooms with schedule/booking history | API GAP |
| Upload chapter image/video | Room media | `POST /staff/rooms/:id/media/upload` | `catalogue:write` | 25 MB maximum, MIME allowlist plus signature verification, opaque managed key and audited metadata | IMPROVE UX |
| Attach hosted image/video URL | Room media | `POST /staff/rooms/:id/media` | `catalogue:write` | Only HTTPS or approved `/media/` URLs; localized alt text supported | IMPROVE UX |
| Reorder, select cover, edit alt or remove media | Room media | `PATCH/DELETE /staff/rooms/:roomId/media/:mediaId` | `catalogue:write` | Per-item sort order/hero/alt updates and safe managed-file cleanup | IMPROVE UX |

## Pricing

| Old action | New location | New API | Permission | Result | Status |
| --- | --- | --- | --- | --- | --- |
| List prices | Pricing | `GET /staff/pricing` | `pricing:read` | Current, scheduled and historical effective-dated versions plus snapshot count | IMPROVE UX |
| Create new price amounts | Pricing | `POST /staff/pricing/versions` | `pricing:write` | Creates a future version only and keeps approved tiers/currency fixed | REPLACED SAFELY |
| Edit current price rows in place | Pricing | Create a later version through the same endpoint | `pricing:write` | Existing bookings retain immutable snapshots; retroactive mutation is prohibited | REPLACED SAFELY |
| Delete a price row/version | — | None | — | Historical deletion is intentionally prohibited; cancellation/correction of a not-yet-effective version still lacks policy/API | NEEDS BUSINESS CONFIRMATION |

## Staff and account administration

| Old action | New location | New API | Permission | Result | Status |
| --- | --- | --- | --- | --- | --- |
| List users | Staff & Access | `GET /staff/users` | `staff:read` | Paginated staff, roles, status, MFA flag and last session activity | IMPROVE UX |
| List available roles | Staff & Access | `GET /staff/roles` | `staff:read` | Returns server-owned role-to-permission mappings | IMPROVE UX |
| Create user with a supplied/plaintext password | Staff & Access | `POST /staff/users` | `staff:write` | Creates an account with an unknowable random password and recovery intent; no secret is shown or emailed in plaintext. The opt-in development worker writes the link to a private local mailbox | REPLACED SAFELY — production provider deferred |
| Edit user name/role | Staff & Access | `PATCH /staff/users/:id` | `staff:write` | Optimistic version, database roles, audited change and last-owner guard | REPLACED SAFELY |
| Edit a user's email | — | None | — | Current update DTO deliberately excludes email; correction workflow is absent | API GAP |
| Verify/unverify user | Staff & Access | `PATCH /staff/users/:id` (`active`) | `staff:write` | Activation state replaces the ambiguous legacy verified flag | REPLACED SAFELY |
| Delete user | Staff & Access | Same endpoint (`active: false`) | `staff:write` | Deactivation preserves audit history and revokes sessions/push; self/final-owner deactivation is rejected | REPLACED SAFELY |
| Force/request user password reset | Staff & Access | `POST /staff/users/:id/password-reset` | `staff:write` | Generic audited reset intent without password disclosure; the opt-in development worker can deliver the link to the private local mailbox | REPLACED SAFELY — production provider deferred |
| Edit role definitions/permissions | — | Read-only role catalogue plus seed-managed presets | `staff:read` | Legacy roles were hardcoded; runtime role-definition editing is intentionally not exposed | NOT NEEDED pending policy |

## Notifications and remaining legacy behavior

| Old action | New location | New API | Permission | Result | Status |
| --- | --- | --- | --- | --- | --- |
| List persisted staff notifications | Notifications/global alerts | `GET /staff/notifications` | `notifications:read` | Durable outbox-backed inbox with per-user receipts and non-PII titles | REPLACED SAFELY |
| Mark one notification read | Notifications | `PATCH /staff/notifications/:id/read` | `notifications:write` | Read state is owned by the authenticated staff user | PRESERVE |
| Clear/delete all notifications | Notifications | `POST /staff/notifications/read-all` | `notifications:write` | Records are retained as durable operational history; up to 2,000 are marked read per call | REPLACED SAFELY |
| Receive Socket.IO reservation notifications | Global alerts | No authenticated socket/SSE endpoint; durable inbox refreshes on focus/reconnect | `notifications:read` | Source of truth survives disconnects, but live delivery is not implemented | API GAP |
| Enable browser/mobile push | Settings/Notifications | Push subscription CRUD exists | `notifications:read` / `notifications:write` | Device records are user-bound and redacted, but VAPID key/sender/provider are absent | API GAP |
| View dashboard landing page | Today | `GET /staff/dashboard/today` | `dashboard:read` | Operational summary, attention, next session and redacted timeline replace the old generic landing page | IMPROVE UX |

## Net parity decision

Reservation state outcomes, manual booking, individual schedule operations, current room-content editing, media handling, price visibility/versioning, staff listing/deactivation, password change, notification persistence and export all have canonical replacements. The replacement is **not yet eligible for an unconditional legacy-dashboard shutdown** because the following old outcomes remain incomplete or require an explicit retirement decision:

1. Staff invitation and password recovery have an opt-in, no-network development mailbox, but production email/provider delivery is not configured; a production bootstrap and recovery runbook is still required.
2. Legacy room/chapter/scenario create and delete have no approved canonical lifecycle.
3. Bulk reservation transitions are absent by design but have not been formally retired.
4. All-room schedule clearing has no authoritative scope preview.
5. Legacy live Socket.IO notification immediacy has no authenticated replacement; focus/reconnect refresh works, while polling and push delivery do not.
6. Staff email correction is not available.
7. Scheduled-price correction/cancellation is not defined.

These gaps must be either implemented under approved business rules or explicitly accepted as retired before the legacy dashboard is decommissioned.
