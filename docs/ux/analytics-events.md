# Public funnel analytics events

This is an implementation-ready event contract, not a provider commitment. Do not include names, email addresses, phone numbers, notes, booking tokens, or full booking references in analytics payloads.

| Event | Trigger | Allowed properties |
| --- | --- | --- |
| `public_home_viewed` | Home page becomes visible | `locale`, `viewport_group` |
| `booking_search_started` | Visitor submits/changes a complete date + party search | `surface`, `locale`, `date_offset`, `party_size`, `preferred_room` boolean |
| `booking_results_viewed` | Availability resolves | `surface`, `eligible_room_count`, `available_slot_count`, `phone_only_count` |
| `booking_room_expanded` | Visitor reveals more sessions or compares rooms | `room_slug`, `action` (`more_times`/`compare_rooms`) |
| `booking_slot_selected` | A bookable session is selected | `surface`, `room_slug`, `date_offset`, `time_bucket`, `party_size`, `unit_price_millimes` |
| `booking_details_started` | First contact field receives input | `room_slug`, `party_size` |
| `booking_request_submitted` | API request starts | `room_slug`, `party_size`, `locale` |
| `booking_request_succeeded` | API returns a booking | `room_slug`, `party_size`, `locale`, `status` |
| `booking_request_failed` | API returns an error | `error_code`, `recoverable`, `room_slug` |
| `booking_conflict_recovered` | Visitor selects an alternative after conflict | `error_code`, `room_slug`, `alternative_rank` |
| `confirmation_action_clicked` | Calendar/directions/share/phone action is used | `action`, `room_slug`, `locale` |
| `team_lead_submitted` | Team-building request succeeds | `locale`, `participant_bucket` |

## Privacy and quality rules

- Generate no persistent visitor identifier solely for this funnel.
- Keep `date_offset` relative (0, 1, 2…) rather than recording a sensitive exact event date.
- Bucket times (`morning`, `afternoon`, `evening`) and participant counts where exact values are unnecessary.
- Emit success only from the resolved API response, never from a button click.
- Deduplicate submission events with a local interaction id; never send the API idempotency key.
- Respect consent and do-not-track policy before loading a third-party analytics SDK.

