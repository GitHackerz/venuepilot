# Dashboard information architecture

## Primary navigation

The always-visible operational group is: Today, Bookings, Schedule, Rooms, Customers, Team Building and Notifications. A collapsed Management group contains Pricing, Reports, Staff & Access, Integrations, Audit Log and Settings. Entries are filtered by API permissions, while direct API access remains server-protected.

Desktop uses a fixed compact sidebar and utility header. Mobile uses a bottom bar for Today, Bookings, Schedule, Alerts and More; More presents the remaining permitted destinations in a sheet. Mobile never compresses desktop tables horizontally.

## Page responsibilities

| Destination | Primary question | Primary action |
| --- | --- | --- |
| Today | What needs attention and what happens next? | Open the next or pending booking |
| Bookings | Find and operate a reservation quickly | Create a manual booking or open a result |
| Booking detail | What is its current truth and what may I do? | One server-allowed transition |
| Schedule | Which slots exist and are available? | Generate, edit, block or clear confirmed scope |
| Rooms | What public room content is authoritative? | Edit allowed content/media metadata |
| Customers | What is this guest's booking history? | Open a booking or call the guest |
| Team Building | Which enquiry needs follow-up? | Advance/assign the lead |
| Notifications | What operational event is unread? | Open its underlying entity |
| Pricing | Which rules apply and when? | Create a future-effective version |
| Reports | What volume and demand occurred? | Filter authoritative aggregates; booking CSV export remains in Bookings |
| Staff & Access | Who can access which capabilities? | Invite, deactivate or assign roles |
| Integrations | Which supported providers are configured? | Open only available configuration/help |
| Audit Log | Who changed which operational record? | Filter and inspect a redacted event |
| Settings | Which modeled venue/security values may change? | Save one validated section |

## Interaction rules

- Search/filter/page state is encoded in the URL.
- Desktop tables have mobile row/card equivalents.
- Destructive or broad schedule actions show affected counts and require confirmation.
- Status always includes text; color is secondary.
- Empty, unavailable, forbidden, expired-session and stale-version states are distinct.
- The first mobile viewport prioritizes urgent attention, next booking and today’s timeline.
