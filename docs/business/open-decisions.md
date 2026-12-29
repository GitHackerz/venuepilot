# Open business decisions

Last reviewed: 10 September 2026.

This is the canonical list of unresolved owner decisions. Implementation must preserve the verified behavior documented under `docs/parity/` until a decision is approved, dated, and reflected in tests and migration guidance. Every open row is **NEEDS BUSINESS CONFIRMATION**.

The final 10 September 2026 browser, unit, integration and migration-tooling verification did not authorize a business-rule change. In particular, `PRICE-02` remains open because the public list still filters only on `active`. The fresh isolated legacy rehearsal reconciled all 18,665 source documents and passed idempotency/parity checks, but correctly left `activeOrFutureGate` blocked for the two source reservations missing slots; therefore `DATA-02` remains a production cutover blocker.

## Booking and operations

| ID | Status | Decision required | Current safe behavior |
| --- | --- | --- | --- |
| BOOK-01 | **NEEDS BUSINESS CONFIRMATION** | Should a declined booking remain eligible for later reapproval? | Preserve the verified legacy-compatible `DECLINED → CONFIRMED` transition, subject to reacquiring slot and daily-limit constraints. |
| BOOK-02 | **NEEDS BUSINESS CONFIRMATION** | Should staff receive an approved atomic reschedule workflow? | No reschedule API or simulated UI action. Staff can use only server-reported transitions. |
| BOOK-03 | **NEEDS BUSINESS CONFIRMATION** | Which cancellation, late-arrival, no-show, check-in and completion timings/owners apply? | Keep the existing state-machine values and expose only implemented, server-authorized transitions. |
| BOOK-04 | **NEEDS BUSINESS CONFIRMATION** | Are bulk approval, decline or archive operations required? | Keep individual guarded operations only; do not add a client-side loop that simulates a bulk transaction. |
| BOOK-05 | **NEEDS BUSINESS CONFIRMATION** | Is any staff capacity or daily-limit override allowed? | No override. Manual staff booking uses the same atomic rules as public booking. |
| BOOK-06 | **NEEDS BUSINESS CONFIRMATION** | Is customer self-service management required, and which cancellation/reschedule actions are allowed? | The former `/ma-reservation` demo remains removed. Confirmation is read-only apart from external calendar/directions/contact actions. |

## Schedule, rooms and pricing

| ID | Status | Decision required | Current safe behavior |
| --- | --- | --- | --- |
| SCHED-01 | **NEEDS BUSINESS CONFIRMATION** | Does the difference between 60-minute gameplay and 90-minute scheduled slots represent a 30-minute reset buffer? | Preserve 60-minute room content and the verified 90-minute schedule algorithm as separate facts. |
| SCHED-02 | **NEEDS BUSINESS CONFIRMATION** | Are separate weekday/weekend generation windows required? | Keep one approved generation window; do not recreate the ignored legacy weekend input. |
| SCHED-03 | **NEEDS BUSINESS CONFIRMATION** | Should whole-room/all-dates schedule clearing be exposed? | Keep it out of the UI until an authoritative all-dates impact preview and scoped confirmation are approved. |
| ROOM-01 | **NEEDS BUSINESS CONFIRMATION** | What are the create/archive/delete rules for rooms and operational groups with schedules/history? | Existing rooms may edit only approved content/media fields. Identifiers, capacity, duration and operational grouping remain frozen. |
| ROOM-02 | **NEEDS BUSINESS CONFIRMATION** | Are legacy chapter `price` and `remise` fields obsolete? | Price bookings exclusively through effective `PriceRule` records and immutable snapshots. |
| PRICE-01 | **NEEDS BUSINESS CONFIRMATION** | How may a future scheduled price version be corrected or cancelled? | Allow creation of future-effective versions; do not update/delete existing rules or snapshots. |
| PRICE-02 | **NEEDS BUSINESS CONFIRMATION** | Should public price listings filter future/expired active rows by effective date? | Preserve the current listing behavior; booking quotes remain effective-date authoritative. |
| PRICE-03 | **NEEDS BUSINESS CONFIRMATION** | Is multi-currency required? | Preserve TND presentation and stored snapshots. Do not introduce a second client currency rule. |

## Staff, access and customer data

| ID | Status | Decision required | Current safe behavior |
| --- | --- | --- | --- |
| ACCESS-01 | **NEEDS BUSINESS CONFIRMATION** | Approve the final production role/permission matrix, including Reception, Manager and Game Master boundaries. | Keep the conservative seeded permission sets; backend guards remain authoritative. |
| ACCESS-02 | **NEEDS BUSINESS CONFIRMATION** | What assignment model allows a Game Master to see or mutate only assigned sessions? | Game Master has Today/schedule/catalogue visibility but no booking/customer PII or booking mutation. |
| ACCESS-03 | **NEEDS BUSINESS CONFIRMATION** | How may a staff email address be corrected while preserving identity/audit guarantees? | Current staff update excludes email changes. |
| ACCESS-04 | **NEEDS BUSINESS CONFIRMATION** | Is runtime role-definition editing required? | Role definitions remain seed/database managed; staff may assign existing approved roles only. |
| DATA-01 | **NEEDS BUSINESS CONFIRMATION** | What retention/deletion periods apply to customers, bookings, archived legacy records, notifications, audit events and exports? | Preserve records required for booking history and audit; no new destructive workflow. |
| DATA-02 | **NEEDS BUSINESS CONFIRMATION** | How should the two active/future reservations with missing slot references and the orphan source slots be reconciled? | Keep the quarantine unchanged and follow the documented two-person reconciliation process. This remains a production cutover blocker. |

## Venue, public content and Team Building

| ID | Status | Decision required | Current safe behavior |
| --- | --- | --- | --- |
| VENUE-01 | **NEEDS BUSINESS CONFIRMATION** | Confirm exact street address, public email, opening/holiday hours, arrival instructions, parking and accessibility details. | Omit unknown facts rather than inventing them. |
| ROOM-03 | **NEEDS BUSINESS CONFIRMATION** | Confirm per-room age guidance, intensity interpretation, physical requirements and supported hosting languages. | Display only restored/approved catalogue fields and editorial copy that does not invent those policies. |
| MEDIA-01 | **NEEDS BUSINESS CONFIRMATION** | Confirm ownership/licensing and optimized masters for all room media. | Continue using the restored media set and explicit neutral fallback state in development. |
| TEAM-02 | **NEEDS BUSINESS CONFIRMATION** | Define allowed Team Building status transitions, sales ownership, packages, SLA and quote rules. | Preserve durable leads and audited updates; do not infer pricing, package duration or a transition graph. |
| AVAIL-01 | **NEEDS BUSINESS CONFIRMATION** | Should the API expose cross-date next availability? | Show only results for the queried day; never fake “tomorrow” or scarcity claims. |

## Notifications and deployment policy

| ID | Status | Decision required | Current safe behavior |
| --- | --- | --- | --- |
| NOTIFY-01 | **NEEDS BUSINESS CONFIRMATION** | Select the production email provider, sender/DNS, staff distribution, templates, retry ownership and booking-confirmation SLA. | Keep the local no-network sink and opt-in private credential mailbox for development; never claim production delivery. |
| NOTIFY-02 | **NEEDS BUSINESS CONFIRMATION** | Is browser push required, and what consent/device-revocation policy applies? | Keep push optional and disabled until VAPID/provider configuration is approved. |
| DEPLOY-01 | **NEEDS BUSINESS CONFIRMATION** | Approve production DNS, reverse proxy/TLS ownership, secrets custody, monitoring, backup RPO/RTO, media storage and rollback window. | Development only; no production infrastructure or cutover. |

## Decisions already closed

- The staff dashboard lives under `/dashboard` in the existing `apps/web`; deployment isolation is no longer an open design question.
- Prisma schema and migrations remain centralized under `apps/api/prisma`; domain behavior stays in owning API modules rather than a duplicate global model layer.
- Public room, price, venue, availability, success-rate and booking facts are API/database backed. Static adapters and fake booking pages are not fallback data sources.
- `TEAM-01` is closed: Team Building participant limits are venue-backed PostgreSQL settings. The 4–300 values are seed/bootstrap defaults, and authorized staff can manage them through Settings.
- French, English and Arabic public routes are implemented, with Arabic rendered RTL. This does not settle room-hosting-language policy.
