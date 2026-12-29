# VenuePilot

**A multilingual booking and venue operations case study.** VenuePilot brings public experience discovery, live availability, reservations, and staff operations into one product built with Next.js, NestJS, and PostgreSQL.

The repository is presented as a portfolio project. Its working demo uses an escape-room venue as sample content; the venue profile, catalogue, prices, schedules, and reservations are backed by the database.

## Product tour

The product includes a multilingual public experience and a full staff operations dashboard. The screenshots below show the breadth of the product; the [complete screenshot gallery](docs/screenshots/README.md) includes desktop and mobile views for every captured page.

| Discovery | Booking | Operations |
| --- | --- | --- |
| ![VenuePilot home page with cinematic hero](docs/screenshots/venuepilot-home-desktop.png) | ![VenuePilot reservation flow](docs/screenshots/venuepilot-booking-desktop.png) | ![VenuePilot staff schedule with sample availability](docs/screenshots/venuepilot-dashboard-schedule-desktop.png) |
| Home and multilingual presentation | Catalogue, experience details, and reservation | Schedule, bookings, and manual booking |
| ![VenuePilot experience catalogue](docs/screenshots/venuepilot-catalogue-desktop.png) | ![VenuePilot experience detail page](docs/screenshots/venuepilot-experience-detail-desktop.png) | ![VenuePilot staff manual booking workflow](docs/screenshots/venuepilot-dashboard-manual-booking-desktop.png) |
| ![VenuePilot Arabic homepage on mobile](docs/screenshots/venuepilot-home-ar-rtl-mobile.png) | ![VenuePilot booking flow on mobile](docs/screenshots/venuepilot-booking-mobile.png) | ![VenuePilot dashboard schedule on mobile](docs/screenshots/venuepilot-dashboard-schedule-mobile.png) |

## What it demonstrates

- French, English, and Arabic public experiences, including right-to-left layout.
- Experience catalogue and detail pages with venue-managed content.
- Date, group-size, language, and live availability search.
- Reservation flow with server-owned validation and booking state.
- Staff dashboard for daily operations, bookings, customers, schedules, pricing, reports, settings, and access control.
- Installable dashboard PWA with offline shell behavior.
- Shared Zod contracts between the web app and API.
- PostgreSQL data model, Prisma migrations, transactional booking rules, and legacy migration tooling.

## Architecture

```mermaid
flowchart LR
  Guest[Guest] --> Web[Next.js public app]
  Staff[Staff member] --> Web
  Web --> API[NestJS API]
  API --> Contracts[Shared Zod contracts]
  API --> DB[(PostgreSQL via Prisma)]
  Legacy[Legacy MongoDB export] --> Migration[Migration tooling]
  Migration --> DB
```

The web app and staff dashboard live in `apps/web`. The API owns authentication, permissions, validation, availability, booking rules, and persistence in `apps/api`. Shared request and response schemas live in `packages/contracts`.

See [the portfolio overview](docs/portfolio-overview.md) for the product scope and technical decisions, [the architecture notes](docs/architecture.md) for API and data flows, and [the screenshot/QA notes](docs/qa/README.md) for capture details.

## Run locally

Requirements: Node.js 22.12+, pnpm 11.3.0, and Docker with Compose.

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
pnpm install
pnpm db:up
pnpm db:migrate
DATABASE_URL='postgresql://venuepilot:venuepilot_dev@127.0.0.1:55432/venuepilot' pnpm db:seed
pnpm dev
```

The web app runs at `http://localhost:3000`, the API at `http://localhost:4000/v1`, and API documentation at `http://localhost:4000/docs`.

## Quality commands

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm build
```

## Project structure

```text
apps/web                 Next.js public experience and staff dashboard/PWA
apps/api                 NestJS API, Prisma schema, migrations, seed, migration tools
packages/contracts       Shared Zod request and response contracts
packages/config          Shared TypeScript configuration
docs                     Architecture, portfolio, migration, and QA notes
```
