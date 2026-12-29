# Booking funnel: before and after

## Funnel model

| Stage | Before | After | Expected effect |
| --- | --- | --- | --- |
| Intent | Hero links to a separate reservation page | Date, players, and language are available in the home hero | Removes one navigation decision |
| Search | Date input + party select + submit | Six-day strip + compact calendar fallback + player buttons | Faster repeatable choices, better mobile ergonomics |
| Compare | Every slot for every room is shown | Eligible rooms show the nearest three bookable sessions; more is optional | Reduces scanning and vertical travel |
| Room-first | Preferred room is merely sorted first | Preferred room is the only expanded result until “compare other rooms” | Preserves visitor intent |
| Select | Slot changes summary far to the side/below | Selected session becomes a prominent ticket summary and mobile sticky bar | Keeps state visible |
| Details | Form appears after selection | Form appears as the next numbered stage and keeps values during recovery | Clear progress without a wizard |
| Conflict | Raw API error | Friendly localised explanation, automatic availability refresh, nearby alternatives | Recovery without restarting |
| Complete | Generic confirmation list | Reference-led confirmation ticket with calendar, directions, share, and phone actions | Stronger confidence and follow-through |

## Target interaction paths

### Availability-first

1. Choose a date from the six-day strip or calendar.
2. Choose 2–9 players.
3. Keep or change the current language.
4. View eligible rooms and their nearest available sessions.
5. Pick a time.
6. Enter name, email, and phone; add an optional note.
7. Review the persistent session ticket and request the booking.
8. Receive the pending reference and next-step actions.

Target: 45–90 seconds for a visitor who has contact details ready.

### Room-first

1. Open an experience.
2. Review story, duration, group range, and price.
3. Choose date and players in the platform availability panel.
4. Pick a real session for that room.
5. Continue to reservation with room/date/party/slot encoded in the URL.
6. Enter details, review, and request.

The booking route remains scoped to the chosen room. “Compare other rooms” is an explicit secondary action.

## Error and edge-state behavior

- **No eligible rooms:** retain date and players; offer another date and a phone action.
- **Only phone-only sessions:** show the exact time with a call action, not a disabled booking button.
- **Slot taken during submission:** keep contact fields, refresh live availability, clear only the invalid slot, and show the closest alternatives.
- **One active booking per day:** explain the rule in the visitor’s language and offer phone management; never suggest bypassing it with different details.
- **API unavailable:** keep the current inputs and provide retry plus phone contact.
- **Invalid confirmation URL:** explain that the secure link is incomplete or expired and link back to booking/home.

## Measurement hypothesis

The redesign should reduce time-to-first-results, results-to-slot-selection time, and abandonment between selection and contact submission. Event definitions and privacy boundaries are in `analytics-events.md`.

