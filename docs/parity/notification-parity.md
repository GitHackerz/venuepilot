# Notification parity

| Purpose | Legacy implementation | Rebuilt implementation | Status |
| --- | --- | --- | --- |
| Tell customer request is pending | Synchronous call to `sendEmail` after reservation writes | `booking.requested` → `CUSTOMER_EMAIL` delivery intent | Implemented/tested locally |
| Tell staff about new request | Email every admin/subadmin | `booking.requested` → `STAFF_EMAIL` delivery intent | Interface complete; distribution/config pending |
| Persist staff notification | Mongo `Notification` document | PostgreSQL `Notification` with `STAFF_INBOX` channel | Implemented/tested |
| Realtime dashboard refresh | Socket.IO emit | Durable per-user inbox with dashboard read/read-all and focus/reconnect refresh; no realtime transport is claimed | Replaced safely; push/provider optional and unconfigured |
| Approval email | Synchronous `sendEmail` | `booking.status-changed` confirmed template | Implemented/tested locally |
| Decline email | Synchronous `sendEmail` | `booking.status-changed` declined template | Implemented/tested locally |
| Provider failure | Helper catches the error; booking remains committed | Worker marks failure/retry; booking transaction is already committed | Parity pass |

`OutboxProcessorService` claims with `FOR UPDATE SKIP LOCKED`, leases rows, creates notification records keyed by outbox event/channel, and gives the provider the notification ID as an idempotency key. `LocalNotificationProvider` performs no network I/O and does not log recipients. A production provider must support idempotency and staff recipient distribution.

Production delivery configuration and a real-provider smoke test remain release blockers. They are intentionally separated from reservation correctness.
