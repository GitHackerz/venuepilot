# Pricing parity

## Production behavior proved from source and restored data

The legacy public site reads the `prices` endpoint (`Theroomfrontend/src/services/priceService.js:getAllPrices`) and renders those rows in `PackPricing/Price.js` and `ScenarioDetails/ScenarioDetails.js`. The dashboard export independently hard-codes the same tiers in `TheRoomDash/src/pages/ReservationsPage.js:getPricePerPerson` (lines 57–61).

| Party size | Legacy `prices` collection | Dashboard export | New `PriceRule` | Result |
| --- | ---: | ---: | ---: | --- |
| 2 | 40 TND/person | 40 TND/person | 40,000 millimes/person | MATCH |
| 3 | 35 TND/person | 35 TND/person | 35,000 millimes/person | MATCH |
| 4+ | 30 TND/person | 30 TND/person | 30,000 millimes/person | MATCH |

Restored Mongo source IDs are `6799062efe818905cd652d3f`, `67990637fe818905cd652d42`, and `67990643fe818905cd652d45`. The seeded PostgreSQL rules retain those source IDs and the legacy effective date.

## Historical ambiguity

Every restored Chapter has `price: 40` except Mafia, which has `price: 0`; all have no effective discount. The public flow does not use Chapter price/remise to calculate the displayed tier, while the Price collection and dashboard export agree. Therefore the Price collection is the operational pricing source. Chapter price is retained as historical evidence only and must not silently override the tiers. Mafia's zero is specifically ambiguous, not evidence of a free booking.

## Booking-time price

Legacy reservations do not persist a price. Historical prices can only be inferred from party size and the known tier table. New bookings persist `PriceSnapshot` with unit amount, total, currency, rule ID, party size, and calculation time in the same transaction as the booking. Later `PriceRule` changes do not change an existing snapshot; this is covered by `reservation-parity.integration.spec.ts`.

**Result: PARITY PASS** for the currently proven public tiers. Historical price inference remains explicitly labeled as inference.
