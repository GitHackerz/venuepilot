# Intentional behavior changes

## Confirmed intentional changes

### Customer daily booking limit

`INTENTIONAL CHANGE — max customer active bookings/day: 3 → 1`

- **Legacy:** at most three pending plus approved reservations for the exact email and phone pair on the slot's calendar day. The same scenario and chapter could not be repeated on that day.
- **New:** at most one active reservation for the normalized email and phone pair on the `Africa/Tunis` business date. Active means `PENDING`, `CONFIRMED`, or `CHECKED_IN`. `DECLINED`, `ARCHIVED`, `CANCELLED`, `COMPLETED`, and `NO_SHOW` do not count.
- **Identity normalization:** email is trimmed and lowercased. Phone punctuation is removed and an international `00` prefix is canonicalized to the same digits as `+`. No country code is guessed, and neither email nor phone alone identifies a customer.
- **Enforcement:** `Booking.businessDate` is immutable, a per-customer/day `dailyLimitKey` is unique for new active bookings, and the service also checks all active rows—including imported legacy rows—before creation or reactivation.
- **Conflict:** public attempts return HTTP 409 with code `CUSTOMER_DAILY_LIMIT`.
- **Reason:** current business decision.
- **Status:** APPROVED.

The legacy same-scenario + same-chapter check in `TheRoomBack/controllers/reservationController.js:createReservation` is documented rather than erased. It is logically superseded for public bookings because the broader approved one-per-day rule fires first for the same exact normalized identity.

No other business divergence is approved by this audit. Current unresolved owner decisions are consolidated in `docs/business/open-decisions.md`; items marked **NEEDS BUSINESS CONFIRMATION** must not be decided implicitly during implementation.
