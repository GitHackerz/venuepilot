# Public experience review

Audit date: 2026-09-08  
Scope: public website and reservation journey only. The operations dashboard and booking business rules are out of scope.

## Method

The live local experience was reviewed with the API and Next.js application running together. The complete public journey was inspected at 1440×900, 1280×800, 390×844, and 360×800 in French, with spot checks in English and Arabic/RTL. Evidence is stored in `docs/ux/screenshots/before/`.

## What already works

- The existing art direction has a credible cinematic foundation: strong imagery, an editorial serif, warm neutral text, and restrained red/gold accents.
- The main navigation, locale support, responsive room cards, private-session promise, and API-backed prices/availability are already real rather than decorative prototypes.
- Room pages expose the essential facts clearly and the booking API correctly returns live status and quotes.
- The booking request is a small form and does not force account creation or payment.

## Highest-friction findings

1. **The fastest action is below the fold.** The home hero asks visitors to leave the page for booking instead of letting them answer the three decisive questions—date, group size, language—in place.
2. **Search results become a wall of options.** A typical date renders roughly fifty time links across six rooms with equal visual weight. This makes comparison slower and pushes important choices off-screen.
3. **Room-first intent is weakened.** Entering booking from a room page only sorts that room first; unrelated rooms remain fully expanded. The interface does not feel scoped to the platform the visitor chose.
4. **Mobile loses the primary action.** The desktop “Réserver” control disappears into the menu, and no sticky continuation action appears after a slot is selected.
5. **The booking page starts with oversized marketing space.** The large generic page hero delays the actual controls and makes the functional route feel like another brochure page.
6. **Availability is detached from room storytelling.** Room detail pages show a generic booking link but no nearby live date/session signal.
7. **Conflict recovery is technical.** A race or daily-limit response can expose the API message. The visitor’s entered details are not paired with a clear recovery action or fresh alternatives.
8. **Catalogue discovery is undifferentiated.** Six equal cards follow a large generic header. There is no quick filter by group fit or category, and no visual hierarchy between choices.
9. **Transactional hierarchy is weak.** Selection, summary, notice, and contact form are separated into boxes of similar importance. On mobile the summary becomes another long section instead of a compact persistent state.
10. **Some presentation details needed hardening.** The follow-up refinement moved money formatting to locale-aware helpers, added form semantics and decorative-icon treatment, and made locale switches preserve the current query string and fragment. See `docs/ux/ui-refinement-audit.md` for the later evidence.

## Surface-by-surface notes

### Home

Keep the cinematic hero and strong headline. Compress the mobile hero, keep one dominant action, and place a three-input booking command bar at the lower edge of the hero. Results should reveal a curated set of session choices rather than every slot.

### Experiences

Replace the generic 3×2 catalogue with a more editorial poster grid and useful, modest filters. Only use API facts: category, player range, duration, intensity when present, and starting price.

### Room detail

Keep the split hero, but bring a live availability panel directly below it. Room-first continuation must remain scoped to this room by default, with an explicit escape hatch to compare other rooms.

### Reservation

Start with the controls, not a full marketing hero. Use a short date strip, player buttons, and a language control. Show a few best available times per room, reveal more only on demand, and make the selected session persistent. Contact details remain visible after a conflict.

### Confirmation

Treat the reference as the main artifact. Make date, room, party, price, pending status, directions, calendar, share, and phone management immediately scannable. A missing or invalid reference needs a deliberate recovery page rather than a generic empty error.

### Secondary pages

Team building needs a clearer tailored-request story and validated facts only. Pricing should explain private-session pricing and use locale-aware money formatting. FAQ needs faster scanning and visible disclosure affordances. Visit needs direct phone/map actions without overstating unverified address or accessibility details.

## Accessibility and trust requirements

- Maintain visible focus, 44px minimum targets, semantic labels, input names/autocomplete, and polite live regions.
- Preserve a usable no-motion experience and avoid scroll-driven animation.
- Format time, dates, and money with `Intl` in the active locale and venue time zone.
- Never manufacture urgency, availability, reviews, capacity, accessibility, or operational facts.
- Preserve all booking rules in the API. The interface may explain and recover from them, but may not work around them.
