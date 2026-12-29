# Public business-data source audit

Audit date: 9 September 2026; source reconciliation: 10 September 2026. Scope: all public rendering in `apps/web`, its contracts, the public API presenters/services, and the PostgreSQL schema. “Derived” means the UI computes presentation from API values without introducing a second business rule. The reconciliation updated implementation facts only; it did not rerun the browser or live-database checks recorded below.

## Source matrix

| Public value | UI location | Current source | Expected source | Status | Action |
|---|---|---|---|---|---|
| Venue name | Homepage JSON-LD, location, room practical info, footer, confirmation | `Venue.name` → `/v1/public/venue` or booking snapshot | PostgreSQL `Venue` | Pass | Static `siteConfig.name` is used only when venue data is unavailable for non-business metadata/brand fallback. |
| Room names | Homepage, catalogue, detail, booking, confirmation | `RoomTranslation.name` → catalogue/booking API | PostgreSQL `RoomTranslation` | Pass | None. |
| Published room count | Homepage trust strip, catalogue result count | Length of published `/v1/public/rooms` response | PostgreSQL `Room.publicationStatus` | Pass | No literal room count remains. |
| Room synopsis/description | Cards and room detail | `RoomTranslation.synopsis/description` | PostgreSQL `RoomTranslation` | Pass | None. |
| Room category | Cards, filters, detail, booking, confirmation | `Room.category`, localized by the catalogue presenter | PostgreSQL category plus API presentation localization | Pass | Known French category values map to FR/EN/AR; unknown categories pass through instead of being fabricated. |
| Difficulty/intensity | Cards and detail facts | `Room.intensity` | PostgreSQL `Room` | Pass | Localized labels are editorial UI copy. |
| Success rate | Card secondary fact and detail | `Room.successRate` | PostgreSQL `Room` | Pass | Kept as requested, but demoted below practical fit. |
| Minimum/maximum players per room | Cards, detail, booking filtering | `Room.minPlayers/maxPlayers` | PostgreSQL `Room` | Pass | Room-detail default party size now uses that room’s minimum. |
| Catalogue player range | Homepage and filters | Min/max derived from the published room response | Published room API | Pass | No literal `2–9` in public components. |
| Default catalogue party size | Homepage, reservation and catalogue availability | Intersection-derived `commonPartySize` from published rooms | Published room API | Pass | No arbitrary default party size is inserted if the catalogue is unavailable. |
| Team-building participant limits | Team page/form, lead validation and staff Settings | `Venue.teamBuildingPolicy` from persisted venue fields | PostgreSQL `Venue.teamBuildingMinParticipants/teamBuildingMaxParticipants` | Pass | The 4–300 seed values are bootstrap defaults. Public inputs and API validation consume the same staff-manageable venue policy. |
| Room duration | Homepage aggregate, cards, detail, FAQ | `Room.durationMinutes` | PostgreSQL `Room` | Conflict | Public claims are now derived. Backend schedule generation still creates 90-minute intervals while room records advertise 60 minutes; see gaps below. |
| Session start/end | Booking, confirmation and calendar link | `SessionSlot.startsAt/endsAt` through availability/booking API | PostgreSQL `SessionSlot` | Pass | UI performs only timezone-aware formatting. |
| Availability/status | Finder, catalogue hints, room detail, reservation | Availability service over slots and active bookings | PostgreSQL slots/bookings plus frozen API logic | Pass | `AVAILABLE` and `PHONE_ONLY` remain server decisions. Failures are not presented as “no sessions.” |
| Current-date room availability | Catalogue cards | One availability response for current/selected date and party | Availability API | Pass with scope | Copy says the result is for that day; it does not claim a cross-date global “next.” |
| Cross-date next availability | Room cards/detail | Not available | New read-only API capability | Gap | Do not fake. A bounded next-availability endpoint is needed before promising “tomorrow” or “Friday.” |
| Availability search horizon | Date inputs | Shared `bookingSearchHorizonDays` contract used by API and first-party pages | Shared frozen contract | Pass with static policy | Inputs set both authoritative minimum and maximum, and reject out-of-range deep links before requesting availability. |
| Unit price used in availability | Finder/reservation | `PriceQuote.unitPrice` from availability API | Effective PostgreSQL `PriceRule` | Pass | Repeated price was removed from each time button. |
| Booking total | Sticky summary and confirmation | `PriceQuote.totalPrice` / persisted `PriceSnapshot.totalAmount` | Server quote and PostgreSQL snapshot | Pass | `party × unit = total` is display-only and the displayed total remains the API value. |
| Pricing tiers | Pricing page | `/v1/public/pricing` from active `PriceRule` records | Effective PostgreSQL `PriceRule` | Partial | UI is fully API-driven. The list service does not apply `effectiveFrom/effectiveTo`; changing it is frozen domain work. |
| Pricing examples | Pricing page | Tier minimum × API unit amount | Pricing API | Pass | This is labeled presentation, not a competing quote. |
| Currency | All money formatting | API money DTO currently emits literal `TND` | PostgreSQL `PriceRule.currency` / `PriceSnapshot.currency` | Gap | Presenters and contract should eventually carry stored ISO currency. Not changed under the frozen backend rule. |
| Reservation reference/status/details | Confirmation | Token-scoped booking API | PostgreSQL `Booking`, `SessionSlot`, `PriceSnapshot`, `Venue` | Pass | Status labels/descriptions and available actions now match each API status. |
| Booking conflict | Reservation | API `SLOT_UNAVAILABLE` response followed by a fresh availability request | Frozen atomic booking logic | Pass | Date, party, language and safe uncontrolled contact values remain in place. |
| Customer daily limit | Reservation | API `CUSTOMER_DAILY_LIMIT` | Frozen booking rule | Pass | UI explains the state and offers phone management; rule unchanged. |
| Booking retry identity | Reservation submission | Client UUID retained for unchanged retry | API idempotency contract | Pass | Key resets only after the selection or entered form data changes. |
| Phone | Footer, location, room detail, booking, confirmation | `Venue.phone` or booking venue snapshot | PostgreSQL `Venue` | Pass | One API source; LTR isolation is used in RTL layouts. |
| Email | Location | `Venue.email` | PostgreSQL `Venue` | Pass/no data | Current value is null, so the row is omitted. |
| Street address | Location/confirmation | `Venue.streetAddress`, with neighborhood/city where appropriate | PostgreSQL `Venue` | Pass/no data | Current street value is null; no address is invented. |
| Neighborhood/city | Footer, location, room detail, confirmation | `Venue.neighborhood/city` | PostgreSQL `Venue` | Pass | Omitted when the venue request fails. |
| Coordinates | Location map and homepage JSON-LD | `Venue.latitude/longitude` | PostgreSQL `Venue` | Pass | OpenStreetMap embed is constructed from the authoritative coordinates. |
| External map URL | Location/confirmation | `Venue.mapUrl` | PostgreSQL `Venue` | Pass | None. |
| Business hours | No public claim | No schema/API field | PostgreSQL venue-hours model | Gap | Deliberately omitted. Owner must provide authoritative hours before display/structured data. |
| Country code | Venue API/JSON-LD | Presenter/contract literal `TN` despite a DB column | PostgreSQL `Venue.countryCode` | Gap | Frozen backend presentation issue; document and centralize in a later approved change. |
| Timezone | Date/search formatting and API | Frozen `Africa/Tunis` policy; DB also has `Venue.timezone` | PostgreSQL venue or one explicit domain policy | Partial | Semantics were not changed. Duplicated literals remain a backend-contract cleanup item. |
| Team-building lead details | Public form | User input validated by shared request contract/API DTO | PostgreSQL `TeamBuildingLead` | Pass | Form min/max comes from the venue API policy. |
| Team-building duration | No longer displayed | Previously inferred from normal rooms | Dedicated authoritative policy/content | Pass | Removed because custom-event duration is not known. |
| Room hero/gallery media | Cards and detail | `MediaAsset` records attached to `Room` | PostgreSQL `MediaAsset` | Pass | Image assets and video posters are handled; a video without a poster gets an explicit neutral fallback. |
| Missing room media | Cards/detail | API emits neutral brand keyhole with `isFallback:true` | Explicit API fallback state | Pass | UI labels it; room OG and sitemap do not present fallback branding as room imagery. |
| English/Arabic media alt | All room images | `MediaAsset.alt`, with API presentation repair for known legacy English French-prefix data | Localized DB alt | Partial | Arabic is authoritative; English receives a localized generic room-name alt until source records are corrected. |
| Homepage hero art | Homepage | `/media/hero-venuepilot.png` | Project hero artwork | Pass | Composed with a right-side focal point and dark copy-safe space. |
| Logo | Header/footer and staff dashboard | VenuePilot text wordmark in shared UI components | Code-based brand mark | Pass | No legacy client logo is rendered by the current app. |
| Active/inactive rooms | Catalogue, homepage, sitemap | API filters `Room.publicationStatus=PUBLISHED` | PostgreSQL `Room` | Pass | The UI does not carry its own slug list. |
| Room routes in sitemap | `sitemap.xml` | Published room slugs from API | Catalogue API/PostgreSQL | Pass | No fake `lastModified`; locale alternates are generated from the same room list. |
| Sitemap/OG room images | Sitemap and detail metadata | DB room media when not fallback; video poster when supplied | Catalogue API/PostgreSQL media | Pass | Fallback keyhole is omitted as room-specific social/search imagery. |
| Room SEO title/description | Detail metadata | `RoomTranslation.name/seoDescription` | PostgreSQL `RoomTranslation` | Pass | Visible and metadata content use the same room response. |
| Homepage structured data | JSON-LD | Venue API fields plus static canonical site config | PostgreSQL venue + deployment config | Pass with omissions | Null email/street/hours are omitted rather than invented. |
| FAQ structured data | FAQ JSON-LD | Same array rendered on screen; dynamic duration/capacity from catalogue | Published catalogue + localized editorial copy | Pass | DB-dependent questions are omitted during catalogue failure. |
| Public loading/empty/error states | All API-backed public routes | Request outcome, not fallback business literals | API outcome | Pass | Catalogue empty, no filter match, no availability, pricing empty, invalid token and service failure are differentiated. |

## Intentional static content

These values are correctly kept in localized content or static assets: navigation and button labels; marketing headlines; explanatory copy; `Entrez. Observez. Échappez-vous.`; visual step labels; the original logo; the neutral keyhole artwork; route slugs; presentation result limits; and design tokens. They do not claim mutable business state.

## Frozen/API gaps requiring an owner decision

1. **Duration conflict:** all current room rows expose 60 minutes, while `ScheduleService` generates 90-minute slots. A live database sample found only six 60-minute intervals per room versus roughly 1,847–2,006 90-minute intervals per room. Booking calendars use `SessionSlot.endsAt`. This cannot be corrected safely as UI polish.
2. **Pricing listing dates:** quoting honors effective dates; the public pricing-list query currently filters only `active`. Decide whether future/expired active tiers should be hidden before changing domain behavior.
3. **Currency authority:** currency exists in `PriceRule` and `PriceSnapshot`, but current API presenters/contracts fix `TND`. Decide whether multi-currency is in scope, then remove the duplicate literals in one backend change.
4. **Venue policy:** business hours are absent; street address and email are null. Provide verified values/modeling before those facts appear publicly.
5. **Availability discovery:** the API has no cross-date next-slot read model. First-party date controls and the API now enforce the same shared 180-day search ceiling.
6. **Legacy English media alt data:** seeded English alt values contain a French prefix. The presenter prevents that text reaching users, but the stored values should be corrected in an approved data migration.
7. **Static business assertions:** private-session, validation/contact flow and “sessions by reservation” wording are localized editorial claims, not configuration. Confirm them with the owner before production sign-off.

No booking invariant, price rule, schedule rule, sibling blocking, customer daily limit, transition, archive rule, player-capacity rule, timezone behavior or migration behavior was changed during this audit.

## Live PostgreSQL verification

The audit database contained six `PUBLISHED` rooms and no other publication state; three active price rules (2 players/40 TND, 3/35 TND, 4+/30 TND); and one venue with phone, map URL and coordinates but null street address/email. Each room declared 60 minutes. Interval sampling confirmed six 60-minute rows per room and 1,847–2,006 90-minute rows per room, which is why the duration conflict is treated as a release-blocking owner decision rather than “fixed” in presentation code.
