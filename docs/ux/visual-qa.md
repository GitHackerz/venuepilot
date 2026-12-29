# Visual QA log

Status: historical pass. Audited on 8 September 2026 against the running local web and API applications. This is evidence for that dated public-UX pass, not a substitute for the final verification recorded in `docs/qa/development-readiness.md`.

## Evidence

Baseline captures are stored in `docs/ux/screenshots/before/`. Post-change captures are stored in `docs/ux/screenshots/after/` and cover:

- Home at 1440×900, 1280×800, 390×844, and 360×800, plus Arabic RTL at 390×844.
- Experience catalogue and room detail at 1440×900 and 1280×800.
- Availability-first and room-first booking, selected states, and conflict recovery at desktop and mobile sizes.
- Booking in Arabic RTL at 390×844.
- Successful confirmation at 1440×900 and 390×844.
- Arabic mobile navigation at 390×844.
- Team building, pricing, FAQ, and visit pages at 1280×800.
- Original-logo/keyhole follow-up at 1440×900 and 390×844, plus database-fact catalogue and room-detail captures at 1280×800.

The small Next.js badge visible in some captures is development tooling and is absent from production builds.

## Acceptance matrix

| Surface | 1440×900 | 1280×800 | 390×844 | 360×800 | RTL | Keyboard | Runtime |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Home + finder | pass | pass | pass | pass | pass | pass | pass |
| Experiences | pass | pass | pass | pass | pass | pass | pass |
| Room detail | pass | pass | pass | pass | pass | pass | pass |
| Booking | pass | pass | pass | pass | pass | pass | pass |
| Confirmation | pass | pass | pass | pass | pass | pass | pass |
| Mobile navigation | n/a | n/a | pass | pass | pass | pass | pass |
| Secondary pages | pass | pass | pass | pass | pass | pass | pass |

## Behaviour verification

- No horizontal page overflow at the 390px and 360px booking breakpoints.
- Home keeps the booking controls and primary action in the first mobile viewport.
- Sticky desktop summary and mobile continuation bar do not obscure controls or focused content.
- Interactive controls meet the 44×44px target and have visible keyboard focus.
- The mobile drawer closes with Escape, restores trigger focus, and releases the body scroll lock.
- Arabic direction, control order, prices, numerals, and date labels remain readable.
- Availability and price facts come from the API. A missing API response produces an explicit error state rather than invented slots.
- Room-first mode remains scoped to the selected room unless the visitor explicitly chooses to compare rooms.
- A simulated `SLOT_UNAVAILABLE` response retained customer fields, cleared only the invalid slot, refreshed alternatives, and displayed localized guidance.
- A successful booking traversed the public UI through confirmation, including reference, total, next step, calendar, directions, share, and phone actions.
- The synthetic booking, customer, and notification data created for that check were removed, and the temporarily blocked slot was restored to its original open state.

## Automated checks

- Axe: zero violations on French home, French booking, French room detail, and Arabic home.
- Next.js development diagnostics: no compilation, configuration, session, or browser-console errors.
- Lint at the time of this audit: pass. The current workspace lint command uses Biome.
- TypeScript workspace type-check: pass.
- Vitest: 3 web tests and 20 API unit tests pass; 13 database integration tests pass.
- Production build: contracts, Nest API, and Next.js 16.3.4 pass; 31 static pages generated.
