# VenuePilot portfolio overview

VenuePilot is a portfolio case study in building a connected booking and venue operations product. A guest can discover experiences, check availability, and request a reservation. Staff can manage the work behind those requests from a permission-aware dashboard.

The demo content uses an escape-room venue. The public site and product name describe the platform; the current data model and booking rules still reflect that sample vertical.

## Product surfaces

### Public experience

- Localized home, catalogue, experience detail, pricing, FAQ, location, and team enquiry pages.
- Availability search by date, group size, and experience language.
- Reservation details and token-scoped confirmation.
- French, English, and Arabic with RTL support.

### Staff operations

- Today view, schedule, bookings, manual booking, and customer records.
- Pricing, team-building leads, notifications, reports, integrations, audit, and venue settings.
- Role and permission checks enforced by the API.
- Installable dashboard PWA with a scoped offline shell.

## System shape

```mermaid
sequenceDiagram
  actor Guest
  participant Web as Next.js
  participant API as NestJS
  participant DB as PostgreSQL
  Guest->>Web: Search date, group, and language
  Web->>API: Request availability
  API->>DB: Read venue, experiences, slots, bookings
  DB-->>API: Current inventory
  API-->>Web: Eligible slots and booking states
  Guest->>Web: Submit reservation details
  Web->>API: Create reservation with idempotency key
  API->>DB: Validate and write booking transaction
  DB-->>API: Persisted booking
  API-->>Web: Confirmation token and summary
```

## Engineering decisions shown in the code

- API-owned booking validation keeps the browser from deciding inventory or reservation state.
- Database constraints and transactional service rules protect slot capacity and repeat submissions.
- Venue and catalogue facts are read from PostgreSQL rather than duplicated as public UI constants.
- Shared Zod contracts give web and API a common request and response boundary.
- Staff routes use server-side session checks and API permission enforcement.
- Migration reports and parity tooling make legacy-data conversion inspectable.

## Scope

This repository is a portfolio demonstration, not a claim of a production deployment. External providers and deployment infrastructure require environment-specific setup. The seed data and business timezone are sample-vertical-specific; supporting unrelated venue categories would require expanding the current `Room` domain model.

## Screenshot set

The images in [`docs/screenshots`](screenshots) were captured from the optimized local Next.js production build after seeding the local development database. They show the redesigned home hero at desktop and mobile sizes, a lower home section, the catalogue and booking flow, staff sign-in, and the signed-in schedule dashboard with seeded slots.
