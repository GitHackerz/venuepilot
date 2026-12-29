# Legacy dashboard feature matrix

Last reconciled: 10 September 2026.

Sources inspected: `TheRoomDash` routes, pages, components and service modules; matching `TheRoomBack` routes/controllers/models; and the existing reservation, scheduling, pricing and notification parity reports. Source code—not screenshots—determines legacy behavior.

| Legacy feature | Legacy page | Old behavior | New API capability | New dashboard destination | Status |
| --- | --- | --- | --- | --- | --- |
| Reservation collections | `ReservationsPage.js` | Loaded pending, approved, declined and deleted collections into separate tabs | One canonical paginated `Booking` query filtered by status | Bookings | REPLACED SAFELY |
| Reservation search/filter | `ReservationsPage.js` | Client-side name/email/phone/date/scenario/language filters | Server-side date, room, status, source and normalized customer search | Bookings | IMPROVE UX |
| Reservation detail | `ReservationsPage.js` and `/reservations/:id` | Expanded booking/customer/slot details | Protected canonical booking detail with snapshot, events, notifications and allowed transitions | Booking detail | IMPROVE UX |
| Manual reservation | `ReservationsPage.js` | Admin form called the public create route with no override | Existing protected staff create delegates to the same atomic booking service | New booking | PRESERVE |
| Approve/decline/reapprove | `ReservationsPage.js` | Admin/subadmin actions moved documents between collections | Existing versioned canonical transitions preserve approved parity | Booking detail/quick action | PRESERVE |
| Delete reservation | `ReservationsPage.js` | Copied to DeletedReservation then deleted source | Canonical `ARCHIVED` status retains record, events and snapshot | Booking detail | REPLACED SAFELY |
| Bulk reservation actions | `ReservationsPage.js` | Applied approve/decline/delete across selected/all filtered rows | Not retained initially: broad transitions increase operational risk and are not required for parity of individual outcomes | — | NEEDS BUSINESS CONFIRMATION |
| Spreadsheet export | `ReservationsPage.js` | Browser-generated XLSX for today/week/month/year | Permission-controlled server CSV export using canonical filtered data and price snapshots | Bookings | IMPROVE UX |
| Timeslot calendar/list | `TimeSlotPage.js` | Chapter/date views and scenario availability calendar | Protected staff schedule read model over canonical slots | Schedule | IMPROVE UX |
| Generate slots | `TimeSlotPage.js` | Inclusive range with submitted weekday/weekend inputs; backend used weekday input only | Existing audited 90-minute generation; ignored weekend control is removed | Schedule | PRESERVE |
| Toggle slot | `TimeSlotPage.js` | Changed legacy `isAvailable` | Existing guarded `OPEN ↔ UNAVAILABLE` command for unowned slots | Schedule | PRESERVE |
| Edit slot time | `EditTimeSlotModal.js` | Updated one timeslot | Existing conflict-safe edit for slots without booking history | Schedule | PRESERVE |
| Delete/clear slots | `TimeSlotPage.js` | Deleted one slot, one day or all chapter slots | Existing audited delete/clear refuses booking-history destruction; day impact is previewed, while whole-room/all-dates clear remains unexposed because it lacks an equivalent preview | Schedule | REPLACED SAFELY |
| Disable/enable day | `TimeSlotPage.js` | Changed availability for one chapter/day | Existing audited canonical day availability command | Schedule | PRESERVE |
| Scenarios | `ScenariosPage.js` | CRUD for scenario grouping/category | Grouping retained internally by `operationalGroupKey`; no redundant public Scenario aggregate | Rooms | REPLACED SAFELY |
| Chapters | `ChaptersPage.js` | CRUD name, capacity, time, difficulty, success, description, place and media | Canonical Room/translations/media management; immutable identifiers and operational group are controlled | Rooms | REPLACED SAFELY |
| Chapter image/video | `ChapterForm.js` | Multipart local uploads up to 25 MB | Validated managed-media upload through the selected storage adapter | Room media | IMPROVE UX |
| Price list/CRUD | `PricesPage.js` | Direct create/update/delete of current amounts | Effective-dated rule versioning; existing booking snapshots remain immutable | Pricing | REPLACED SAFELY |
| User list/create/edit/delete | `UsersPage.js` | Admin-managed admin/subadmin users and passwords | Session/RBAC staff list, one-time invite/reset, role assignment and deactivate/revoke | Staff & Access | REPLACED SAFELY |
| Password settings | `SettingsPage.js` | Change current password | Secure current-password change on Profile and recovery routes; all sessions are revoked after password change/recovery | Profile / recovery | REPLACED SAFELY |
| Persisted notifications | `NotificationSystem.js` | Publicly exposed list/read/delete endpoints with booking PII | Authenticated per-user inbox, read state and entity links; payloads are minimized | Notifications | REPLACED SAFELY |
| Socket notification | `NotificationSystem.js` | Socket.IO appended transient notifications | Durable inbox remains authoritative; focus/reconnect refresh is implemented and optional push remains unconfigured | Global alerts / Notifications | REPLACED SAFELY |
| Role-based navigation | `Sidebar.js` | Hardcoded `admin` versus `subadmin` menu | Session permissions drive navigation; API independently enforces each capability | Dashboard shell | REPLACED SAFELY |
| Login/logout | `LoginPage.js`, `AuthContext.js` | Browser JWT/local state | Opaque revocable HttpOnly session with same-origin protections | Dashboard sign-in | REPLACED SAFELY |
| Forgot/reset password | `ForgotPasswordPage.js`, `ResetPasswordPage.js` | Legacy reset-code workflow | Single-use, expiring hashed reset token; the explicitly enabled development worker writes a usable link to a permission-restricted local mailbox, while production provider delivery remains unconfigured | Dashboard recovery | REPLACED SAFELY IN DEVELOPMENT; PRODUCTION PROVIDER DEFERRED |

No old capability is represented by a local-only dashboard mutation. Unsupported bulk transitions remain visible in the parity record instead of being silently recreated.
