# VenuePilot — UX, Brand, and Conversion Audit

**Audit date:** 3 August 2026  
**Audited URL:** <https://venuepilot.example/>
**Scope:** Public production homepage; desktop and 390 px mobile layouts; the date/slot reservation entry and first contact-information step.  
**Method:** Live visual, interaction, semantic, metadata, and console review. No booking was submitted and no payment or external communication was initiated.

## Executive conclusion

VenuePilot is not a hotel or a generic hospitality venue. It is a **Tunisia-based, themed escape-room operator in Menzah 7** selling shared, timed, immersive entertainment for friends, families, celebrations, and corporate teams. The redesign should therefore be a **premium cinematic booking experience**, not a copied luxury-hotel site.

The current site has good raw ingredients: a memorable dark/orange world, six clearly named scenarios, visible player limits and price tiers, an availability surface, a location, and a meaningful Instagram audience. Its central conversion problem is that it communicates atmosphere before it communicates a confident path to a session. The primary booking route makes visitors choose a date, parse mixed availability/call-only times, then enter personal details before seeing a clear price total, booking summary, policies, or confirmation expectation.

The recommended product decision is simple: make **“find a session”** the primary action everywhere. Ask for date, group size, and language first; return only eligible scenarios and real available times; then make the reservation transparent, reversible, and trustworthy. Keep the high-stakes cinematic identity, but temper graphic horror with clear suitability filters so the brand can sell to both thrill-seekers and corporate/family groups.

### The five highest-value changes

| Priority | Change | Why it matters | Expected effect |
|---|---|---|---|
| Critical | Replace the current slot-first/contact form with a guided availability → room → details → review → confirmation flow. | Customers need to know that a room is suitable, genuinely held, and what it costs before sharing contact data. | Fewer abandoned enquiries; fewer staff corrections; better booking confidence. |
| Critical | Put a compact availability finder in the first viewport and make it the persistent mobile CTA. | The current hero gives no immediate date/group-size action, and the 390 px view opens directly into a scenario sequence without a visible booking CTA. | A much shorter path from intent to a viable session. |
| High | Add clear session information: duration, difficulty, theme intensity/age guidance, language, group range, total price, location, and policies. | The site has scenario names and long descriptions, but decision-making information is fragmented or absent. | Better scenario fit; fewer unsuitable bookings and support calls. |
| High | Establish a real design system and replace raw Instagram/map embeds with purposeful, performance-controlled modules. | The current orange/dark look is recognizable but inconsistent in hierarchy, cards, media, and interaction states. | A more premium, reliable first impression and a faster page. |
| High | Fix trust and accessibility fundamentals: branded email, footer/legal links, labelled controls, focus states, mobile menu semantics, and booking status copy. | These are basic credibility and inclusion signals at the moment a visitor considers entering personal data. | Stronger trust and a usable path for more customers. |

---

## 1. Business discovery

### What VenuePilot operates

VenuePilot sells **in-person escape-room sessions** in Menzah 7, Tunisia. The site presents six themed rooms: *Saw Chapter 1*, *Saw Chapter 2*, *Pirates des Caraïbes*, *Le Cannibal*, *Guantánamo*, and *Mafia*. Most rooms are framed as 60-minute collaborative challenges. The public price table is per player: 40 TND for two, 35 TND for three, and 30 TND for four or more. The booking cards show group ranges of 2–9 depending on the scenario.

The business also sells a distinct **team-building** outcome: collaboration, communication, shared memories, and team cohesion. It is not currently given a separate lead-capture or booking journey.

### Likely customer segments and jobs-to-be-done

| Segment | Job to be done | What must convince them |
|---|---|---|
| Friends / students | “Give us a memorable thing to do tonight.” | Fast date/time discovery, price per group, intensity, social proof, simple mobile booking. |
| Couples / small groups | “Find a two-person experience that feels special.” | Clear minimum group rules, mood, duration, location, confidence that the session is private. |
| Families / birthday planners | “Choose something exciting but appropriate and easy to organise.” | Age/intensity guidance, duration, accessibility, practical information, party extras and cancellation rules. |
| Horror/thriller fans | “Put us inside a convincing, high-stakes story.” | Production quality, teaser footage, difficulty, success rate used carefully, authentic player reaction. |
| HR, managers, and event organisers | “Deliver a low-friction team activity with a clear business outcome.” | Capacity, formats, quote request, invoice/payment options, host support, case studies and logistics. |

### Emotional promise and positioning

The strongest emotional promise is **controlled adrenaline with collective triumph**: _enter another world, solve under pressure, leave with a shared story_. The current horror imagery can credibly express suspense and immersion, but it should not be the entire brand. For a broader market, the experience must also feel safe, expertly hosted, social, and easy to organise.

**Proposed value proposition**

> Tunisia’s cinematic escape rooms for teams who want to think fast, work together, and leave with a story worth retelling.

Support it with specific proof only where verified: Menzah 7 location, six themed worlds, 2–9 players by room, French/English hosting, and real review/rating data.

### Current strengths

- An ownable dark/ember palette and lock-in-the-“O” logo create immediate category recognition.
- Six rooms provide meaningful variety rather than a one-product proposition.
- The site exposes prices and player ranges instead of forcing a contact inquiry.
- A date selector and availability legend show an intent to enable self-service booking.
- Scenario success-rate badges make the experiences feel like distinct challenges.
- The Instagram embed shows an existing audience (the audited embed displayed 21.8K followers), which can become useful social proof after it is curated and verified.
- The Menzah 7 positioning, Google Map, phone, and social links answer basic location/contact questions.

### Current weaknesses and conversion opportunities

- The brand message is all atmosphere and little decision support above the fold.
- Horror-forward room names and imagery are not filtered by suitability, age, or intensity. That narrows the apparent audience and makes family/HR buyers self-select out.
- The reservation model asks for details without first presenting a final session/price summary or clear hold/policy state.
- Some displayed time slots are telephone links while an “available” time opens a form; this mixes availability, manual booking, and calling without explaining the difference.
- The site is one long page with long scenario paragraphs, so browsing six rooms is effortful on mobile.
- The team-building offer has no dedicated corporate conversion path.
- The footer credits a third party and uses `info@escapium.com`, which is visibly inconsistent with VenuePilot’s domain and undermines confidence.
- No public FAQ, reviews/testimonials, safety/age policy, cancellation policy, privacy policy, or terms were found in the audited page footer.

---

## 2. Live UX audit

### Evidence observed

The production site is a single-page French experience with anchor navigation for Accueil, Scénarios, Teambuilding, Nos Tarifs, À propos, and Contact. A `Réserver Maintenant` button scrolls to an on-page reservation area. The date picker had no visible label, `min`, or `max` attribute in the inspected DOM. Selecting an available *Saw Chapter 1* 12:30–02:00 slot opened a form for name, email, country code, phone, number of people, and language; it did not show a total, terms, cancellation/rescheduling path, payment, confirmation preview, or booking reference before the final submit.

At the tested 390 px viewport, the top of the page began in the scenario sequence with a hamburger/close control and no visible immediate booking CTA or hero proposition. Six autoplay scenario videos were present; one had no usable decoded dimensions during inspection. The booking cards also showed a media/empty-state presentation while loading at that breakpoint. This is a real mobile-risk observation, not a claim that every device will reproduce it.

### Issues, impact, and action

| Area | Finding | Why it hurts users and conversion | Priority | Recommended correction |
|---|---|---|---|---|
| First visit | The desktop hero is a large logo and a generic paragraph, with no date/group-size booking tool, location, duration, price cue, or room differentiation. | Visitors must scroll to understand availability and practical fit. | Critical | Lead with a concise promise plus a three-field availability finder; keep cinematic media as supporting atmosphere. |
| Mobile first view | At 390 px, the observed page starts in a scenario view, with only an unlabeled menu control visible and no clear booking CTA. | Mobile is likely the dominant leisure-acquisition channel; the conversion path is visually absent at the point of intent. | Critical | Preserve a 56 px mobile header with logo + “Find a session”; retain a compact hero and sticky booking action. |
| Booking logic | A user selects a date then sees room cards with mixed `tel:` times and form-opening times. | The meaning of availability, pending status, booked status, and phone links is unclear. Customers cannot predict the next step. | Critical | Return one explicit status per time: Available / Request required / Sold out. Give each a visible explanation and a consistent action. |
| Booking review | The form follows slot selection without an immutable session summary, total amount, deposit/payment choice, hold timer, terms, or cancellation rules. | Users are asked for personal data before the value and commitment are clear; staff may receive invalid group-size requests. | Critical | Add a persistent summary card: room, date, start/end, group count, price breakdown, language, policy, and editable links. |
| Scenario discovery | Six full, text-heavy cards require substantial scrolling; *Saw Chapter 1* and *Saw Chapter 2* share near-identical copy. | Content is hard to scan and makes rooms feel less differentiated. | High | Use browse cards with 3–4 decision facts, filters, a 30–50 word hook, and an optional detail drawer/page. Write distinct room narratives. |
| Suitability | No clear age rating, intensity, accessibility, fear-content, or physical requirement indication is visible. | Families, first-timers, and HR buyers cannot safely select a room; horror themes can surprise or exclude. | High | Add neutral structured badges: “Thriller”, “High intensity”, “Ages 16+”, “First-timer friendly”, “FR/EN”, “Wheelchair access: confirm”. |
| Team building | The corporate offer is a paragraph and embedded Instagram profile. | A high-value buyer has no quote CTA, capacity, package, lead time, or proof of outcomes. | High | Build a dedicated `/team-building` landing page with group sizes, formats, a quote form, case studies, and response SLA. |
| Pricing | Per-person tiers appear separate from room selection; the booking form has no dynamic total. | A group organiser must calculate the total and cannot confirm the price before submitting. | High | In the finder and summary, calculate “4 players × 30 TND = 120 TND” plus taxes/extras if applicable. |
| Trust | The public contact email is `info@escapium.com`; the footer primarily credits an agency; no policy/review modules were visible. | Brand inconsistency is especially damaging at a contact-data step. | High | Use a VenuePilot-domain inbox, add address/hours, verified reviews, policies, and a concise “what happens next” explanation. |
| Navigation | Desktop labels wrap awkwardly; the one-page nav exposes many choices before an intent has formed. | It competes with the booking action rather than supporting it. | Medium | Use logo, “Experiences”, “Groups”, “Location”, and a dominant booking CTA; move secondary anchors into the footer. |
| Content hierarchy | The global page `H1` is “Réservation,” while the actual homepage proposition is not an H1. | The semantic hierarchy and search intent do not represent the business. | Medium | Use one homepage H1 such as “Escape rooms in Tunis for teams who love a challenge”; make reservation section H2. |
| Accessibility | The date input, previous/next arrows, mobile navigation control, and booking fields lack clear accessible labelling in the inspected view; no skip link was found. | Keyboard and screen-reader customers cannot confidently use critical controls. | High | Use associated labels, `aria-label` for icon-only controls, focus-visible states, correct dialog semantics, and a skip-to-content link. |
| Accessibility | The page’s `lang` attribute was `en` while primary content is French. | Pronunciation and language tooling are incorrect. | Medium | Set `lang="fr-TN"`; use `lang="en"` only around English snippets. |
| Media | Six autoplay videos are used for scenario cards, with no posters visible in the inspected DOM. | This increases mobile data/CPU use and can produce weak loading states or poor readability. | High | Ship responsive poster images, defer video until near viewport, mute/loop only on intent-capable devices, and respect reduced motion/data. |
| Social content | Raw Instagram and map iframes add third-party visual/technical inconsistency. | They cost performance and put conversion-critical content outside VenuePilot’s design/control. | Medium | Replace Instagram with a curated 3–6 image gallery and direct follow CTA; lazy-load map behind “View map.” |
| Footer | Footer does not finish the booking story or include legal/help links. | Visitors have no safety net after scrolling. | Medium | Add address, hours, phone, email, FAQ, policies, social, language switcher, and a final “Find a session” CTA. |
| Feedback states | No visible loading, error, hold-expiry, empty-availability, or post-booking success journey was observed. | Customers do not know whether a slot is held or what to do when no time exists. | High | Design and test all operational states, including waitlist/call fallback and a deterministic confirmation page. |

### Information architecture

The current single-page route is sufficient for a simple brochure, but not for two distinct revenue motions. Split the experience into clear decision paths:

```text
Home
├── Find a session (date + group size + language)
├── Experiences
│   ├── All rooms / filters
│   └── Scenario detail (one page per room)
├── Groups & team building
├── Prices & FAQ
├── Location & contact
└── Manage booking (confirmation / reschedule / cancel)
```

Use route-level scenario pages for discovery and SEO, but keep booking in a focused drawer/route with preserved context. Do not make users read six long cards to find a suitable session.

### Desktop and mobile strategy

- **Desktop:** Use the large canvas for cinematic video, a 12-column grid, side-by-side decision facts, and a persistent booking summary. Keep the first screen human—not a full logo billboard.
- **Mobile:** Treat one-handed booking as the main product. Use 16 px minimum body type, 44×44 px targets, a bottom sticky “Find a session” button, cards in a single column, and a native-feeling date picker. Show poster images first; autoplay video is enhancement only.
- **Responsive rules:** Do not simply shrink the desktop grid. At `<768 px`, reduce navigation to logo + menu + booking CTA, preserve content order (promise → availability → proof → rooms), and never hide the value proposition.

---

## 3. UI and visual audit

### Current visual diagnosis

The site has a recognisable **black / charcoal / neon-orange** base, orange outlines, rounded cards, white text, a dramatic logo treatment, scenario photos/videos, and a glowy booking section. That creates a credible thriller mood. It does not yet operate as a coherent premium system because visual treatments repeat without a clear hierarchy: outlines, rounded containers, glow, media, and dense text compete for attention; cards do not consistently signal the most important decision; and the mobile page relies too heavily on video surfaces.

The existing design should not be converted into beige hotel minimalism. The opportunity is to make it more deliberate: **less glow, more hierarchy; fewer frames, stronger imagery; fewer words, better facts.**

### Component-level observations

| Element | Current impression | Direction |
|---|---|---|
| Color | Orange on deep black is distinctive but overused as outline, CTA, and glow. | Reserve ember orange for action and key status; use warm off-white, graphite surfaces, and restrained amber highlights. |
| Typography | Readable in places but scenario text is dense and headings/cards lack a consistent scale. | Use a single functional UI sans plus an optional expressive display face; establish a strict scale and line length. |
| Photography/video | The themed scenes are the best brand asset, but autoplay video has no visible poster strategy and uneven imagery. | Commission/crop consistent 16:9 and 4:5 stills; use video as a progressive enhancement. |
| Cards | Orange strokes make every card feel equally important. | Give cards one job: explore, choose, review, or prove. Use surface/elevation and spacing before border colour. |
| Buttons | Strong orange CTA is appropriate; arrow/icon controls are not self-explanatory or labelled. | Create primary, secondary, tertiary, destructive, and icon-button variants with predictable hover/focus/loading states. |
| Forms | Basic fields appear only after slot selection and lack contextual guidance. | Use labelled fields, inline validation, input masks, clear requiredness, and a summary alongside. |
| Motion | Atmospheric motion exists in video, but no defined motion language is evident. | Use 160–300 ms transitions; avoid motion that impedes scanning or distracts from slots. |

---

## 4. Brand positioning

### Brand test

| Desired quality | Current signal | Gap | Recommendation |
|---|---|---|---|
| Premium | Strong contrast and custom-feeling logo. | Too many glowing outlined boxes and mixed media reduce polish. | More editorial space, sharper imagery, and deliberate component hierarchy. |
| Trust | Prices, phone, location, and booking availability are present. | No policies/reviews in the booking path; off-brand email. | Add verified proof, clear operations, and consistent contact identity. |
| Elegance | Dark palette has potential. | Horror wording and visual density dominate. | Make suspense one “experience” layer, not the entire interface. |
| Modernity | React app and date/slot selection exist. | Console shows legacy `ReactDOM.render` warning; interaction states lack maturity. | Modernise product architecture and UI state handling. |
| Hospitality | Team-building intent is warm and welcoming. | Practical host/service information is light. | Explain welcome, briefing, duration, support, languages, and post-game moment. |
| Professionalism | Dedicated rooms and corporate copy exist. | No dedicated corporate funnel or operational proof. | Add a B2B page, quote flow, case studies, invoicing/response expectations. |

**Target emotional sequence:**

1. _This looks exciting and professionally made._
2. _I can find the right room for my group in under a minute._
3. _I understand what I will pay and what will happen next._
4. _This is safe, organised, and worth inviting people to._
5. _I want to share this after we play._

### Recommended design direction: Cinematic Contemporary Escape

Combine **Modern Boutique Hospitality** (clarity, welcome, confidence), **Editorial Luxury** (large type, controlled space, art-directed photography), and **Neo-minimalism** (direct booking UI, calm surfaces). Borrow Apple/Linear-level restraint in the product UI—not Apple’s white aesthetic—and let the scenarios deliver the theatricality.

Avoid “Vercel black” as a destination: a black UI alone does not signal quality. VenuePilot’s own ember colour, physical sets, and collaborative stories are the differentiators.

### Inspiration patterns to adopt

| Reference | Pattern worth borrowing | VenuePilot adaptation |
|---|---|---|
| Airbnb | Search-first entry and transparent date/guest selection. | “Date / players / language” finder with eligible-room results. |
| Aman / The Hoxton | Editorial photography, calm information rhythm, confident practical detail. | Premium full-bleed scenario stills paired with duration, intensity, group size, and price. |
| Soho House | Member-like sense of occasion and event storytelling. | Turn birthdays, first-timers, and corporate groups into tailored landing blocks. |
| Apple | One primary action and disciplined visual hierarchy. | One orange booking action per view; everything else becomes contextual secondary action. |
| Linear | Dense information that still scans quickly. | Slot grid with compact, unambiguous statuses and keyboard-friendly controls. |
| Stripe | Clear error/help states and trust-preserving form flows. | Booking review, inline validation, policy disclosure, and explicit confirmation state. |
| Framer | Controlled reveal and high-quality media composition. | Subtle entrance motion, poster-to-video transitions, and no gratuitous parallax. |
| Ace Hotel | Character without sacrificing human warmth. | Keep each room’s personality while explaining welcome, staff, and logistics. |

---

## 5. Proposed design system

### Color tokens

The system defaults to dark because it is aligned with the brand. Use a light utility surface only where form legibility demands it.

| Token | Hex | Use |
|---|---:|---|
| `bg.canvas` | `#0B0C0E` | Main dark canvas |
| `bg.surface` | `#15171B` | Cards, nav, dialogs |
| `bg.surface-raised` | `#20232A` | Hovered/selected cards |
| `bg.soft` | `#2A2D33` | Inputs and subtle controls |
| `brand.ember` | `#FF6428` | Primary CTA and selected state |
| `brand.ember-hover` | `#FF7A45` | Hover/focus fill |
| `brand.ember-deep` | `#B83A0B` | Active/pressed state |
| `accent.gold` | `#E6B448` | Sparse premium highlight; never a booking status |
| `text.primary` | `#F7F5F2` | Main text |
| `text.secondary` | `#C9C6C2` | Supporting text |
| `text.muted` | `#979A9F` | Meta text |
| `border.default` | `#383B42` | Default boundaries |
| `border.strong` | `#555961` | Focus-adjacent structural boundary |
| `success` | `#2FA875` | Available/confirmed only |
| `warning` | `#E2A43A` | Pending / action needed |
| `error` | `#D64D4D` | Validation/error/sold-out exception |
| `info` | `#5A93F5` | Neutral booking help |

Use semantic text on these surfaces with a minimum 4.5:1 contrast ratio for normal text. Do not encode availability with colour alone; add text and an icon/shape.

**Light utility palette:** `#FCFAF7` canvas, `#FFFFFF` surface, `#1A1C20` text, `#6E7178` muted text, `#DED9D2` border, with the same ember/success/warning/error semantic colours tested for contrast.

### Typography

- **UI/body:** `Manrope` (400, 500, 600, 700), with `system-ui`, `Noto Sans Arabic` fallback for future Arabic content.
- **Display:** `DM Serif Display` (400) only for editorial room/occasion moments; never for forms, rates, or dense navigation.
- **Data/slot time:** `Manrope` with tabular numerals (`font-variant-numeric: tabular-nums`).

| Role | Size / line height | Weight / tracking |
|---|---|---|
| Display XL | clamp(48px, 6vw, 80px) / 0.98 | 400 / -0.03em |
| H1 | 48px / 1.05 desktop; 36px mobile | 700 / -0.03em |
| H2 | 36px / 1.12 desktop; 28px mobile | 700 / -0.02em |
| H3 | 24px / 1.2 | 700 / -0.01em |
| Title | 18px / 1.35 | 700 / 0 |
| Body | 16px / 1.55 | 400 / 0 |
| Small/meta | 14px / 1.45 | 500 / 0.01em |
| Eyebrow | 12px / 1.2 | 700 / 0.08em uppercase |

Limit normal body-copy measures to 60–70 characters and write scenario hooks to fit 2–3 lines before a “See details” action.

### Spacing, radii, elevation, and grid

- **8 px spacing scale:** 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96, 128.
- **Radii:** 8 px controls; 12 px inputs and small cards; 16 px room cards; 24 px hero/media panels; `999 px` chips and pills. Avoid arbitrary radius variation.
- **Elevation:** `0` flat; `1` subtle 0 1px 2px rgba(0,0,0,.28); `2` 0 8px 24px rgba(0,0,0,.30); `3` 0 20px 50px rgba(0,0,0,.42). Use an ember glow only as a focused selected/hero accent, never as default decoration.
- **Grid:** desktop 12 columns, 24 px gutters, max 1280 px; tablet 8 columns, 20 px gutters; mobile 4 columns, 16 px gutters and 20 px page padding.

### Component specification

| Component | Essential specification |
|---|---|
| Buttons | 48 px high desktop / 48–52 px mobile; primary ember, secondary dark outline, tertiary text; loading spinner preserves label width; icon-only buttons have an accessible label. |
| Inputs / text areas / selects | Visible label above field, helper/error below; 48 px minimum height; focus ring `0 0 0 3px rgba(255,100,40,.35)`; do not rely on placeholder as label. |
| Cards | Base surface + 1 px border; one primary interaction; selected state uses ember inset/focus and a check indicator, not just a glow. |
| Room card | 16:9 poster, theme/intensity badges, group range, duration, language, “from” price, primary “See times.” |
| Availability card | Shows date, start/end, availability label, group compatibility, total price, and selected state. Any “call to book” status is explicit. |
| Reservation summary | Sticky on desktop / fixed review footer mobile; includes editable room/date/group/language, price breakdown, cancellation highlight, and secure/confirmation note. |
| Testimonial | Full name or first name + source/date + room played; never an unverified decorative quote. |
| Gallery | Curated, optimised images with captions/alt text; use “Open gallery” rather than third-party feed embed. |
| Navbar / footer | Navbar has logo, 3–4 intent links, language switcher, booking CTA. Footer has business info, help/policies, social, copyright—not agency-first credits. |
| Modal / dialog / toast | `role="dialog"`, labelled title, focus trap, Escape close, return focus; toasts announce status and never contain the only critical confirmation. |
| Date picker / calendar | Date label, locale `fr-TN`, timezone `Africa/Tunis`, disabled past/full slots, keyboard navigation, selected-day summary, and no ambiguous arrow-only controls. |
| Booking widget | Start with date + players + language; show room/slot results after valid search; preserve selected values across steps. |
| FAQ / accordion | 44 px target, clear expanded state, predictable keyboard behavior. |
| Chips / badges | Theme, difficulty, age, language, availability; never pack critical information into colour-only chips. |
| Tabs / breadcrumbs / pagination / carousel | Use only where content needs them. Prefer filters over a room carousel; carousels need visible controls, labels, and no auto-advance. |
| CTA section | One message, one benefit, one action: “Ready to plan your escape? Find a session.” |

---

## 6. Ideal landing page

| Section | Purpose and content | Layout / visual hierarchy | Motion / CTA |
|---|---|---|---|
| 1. Utility + header | Menzah 7, FR/EN, direct phone if desired; logo, Experiences, Groups, Location. | Compact, high-contrast header. Desktop CTA right; mobile logo + menu + CTA. | Sticky after scroll. CTA: **Find a session**. |
| 2. Hero + availability finder | H1, one-line value promise, “60 min · 2–9 players · Menzah 7”, date/player/language finder, cinematic poster/video. | 7/5 split desktop; stacked mobile. Finder is the visual anchor, not an afterthought. | Poster fades to video only when appropriate. Submit: **Show available sessions**. |
| 3. Proof strip | Verified rating/review count, number of rooms, languages, years/teams only if factual. | Four small facts; no invented statistics. | None or 120 ms fade. |
| 4. Choose your world | Theme filters: Thriller, Adventure, Heist, First timer, High intensity. | 3-up desktop / horizontal filter + one-column cards mobile. | Image hover zoom ≤2%. CTA: **See times**. |
| 5. How it works | Book, arrive for briefing, escape, celebrate. | Three or four step sequence with concise illustrations/icons. | Sequential reveal only when reduced motion is off. |
| 6. Occasion blocks | Friends, birthdays, team building. | Editorial panels with distinct, inclusive imagery. | CTA: **Plan a group event**. |
| 7. Team-building proof | Capacity, objectives, package/quote pathway, real case study or testimonial. | Light/quiet contrast panel to reset the dark rhythm. | CTA: **Request a team quote**. |
| 8. Live availability | Full booking widget for visitors who explored before deciding. | Results left; sticky selection summary right on desktop. | Slot selection gets 160 ms feedback. |
| 9. Pricing, transparent | Per-person tiers plus dynamically calculated examples. | Three concise price cards; links to policy/FAQ. | CTA: **Find my total**. |
| 10. Gallery and reviews | Curated real sets, teams, reactions; verified source context. | Editorial grid with accessible lightbox. | CTA: **Explore the platforms**. |
| 11. Location + FAQ | Address, parking/arrival details, map on demand, common questions. | Practical layout; map does not dominate. | CTA: **Get directions**. |
| 12. Final conversion + footer | Reassurance, phone fallback, policies and help. | Quiet closing surface with one prominent action. | CTA: **Find a session**. |

### Landing-page wireframe

```text
[Location · FR/EN]                  [Logo] [Experiences] [Groups] [Location] [Find a session]
─────────────────────────────────────────────────────────────────────────────────────────────
| H1: Escape rooms in Tunis, made for teams who love a challenge.  | [Cinematic room still] |
| 60 min · 2–9 players · Menzah 7                                  |                       |
| [Date] [Players] [Language] [Show available sessions]            |                       |
─────────────────────────────────────────────────────────────────────────────────────────────
[Verified rating] [6 worlds] [FR / EN] [Clear group pricing]
─────────────────────────────────────────────────────────────────────────────────────────────
Choose your world                 [Filters]
[Room card] [Room card] [Room card]
How it works  →  Group events  →  Live availability  →  Price & FAQ  →  Location  →  Footer
```

---

## 7. Reservation experience redesign

### Proposed end-to-end flow

```text
1. Availability search
   Date + players + language + optional theme/intensity
          ↓
2. Eligible rooms and live times
   Only rooms that fit group size; show total price and status
          ↓
3. Choose a session
   Place a short, visible soft hold; show booking summary
          ↓
4. Guest details and extras
   Name, email, phone; optional birthday/team-building needs
          ↓
5. Review and payment choice
   Confirm price, policies, payment/deposit method
          ↓
6. Confirmation
   Reference number, calendar add, map, arrival instructions, manage-booking link
```

### Step detail

1. **Availability search:** Default to today in `Africa/Tunis`; allow future dates; explain no-session dates. Number of players validates against each room’s min/max before a room is shown. The language selector should reflect actual staffing availability rather than being an unconstrained preference.
2. **Room and time selection:** Each result answers, at a glance: “Can we play this?”, “When?”, “How long?”, “How intense?”, and “What will it cost us?” Example: `Pirates des Caraïbes · 4 players · 18:30–19:30 · 120 TND total · Adventure · FR/EN`.
3. **Hold state:** If inventory is truly reserved during checkout, say `Held for 08:00`; otherwise say `We’ll confirm this request by email/SMS`. Never imply a confirmed reservation before the operational system supports it.
4. **Guest details:** Keep required fields to contact essentials. Explain why phone is requested. Use country-code defaults based on locale but allow changes. Validate email and Tunisia-friendly phone numbers inline.
5. **Extras:** Only add monetisable/operational extras that exist: birthday setup, private event, invoice request, photo package, language preference. Do not invent room upgrades.
6. **Review and payment:** Provide card/deposit/pay-on-site options only when supported. The future Stripe path should begin with a deposit or payment link, not a forced full payment if the business does not want that policy.
7. **Confirmation:** Send an on-screen confirmation plus branded email via Resend. Include exact local time, room, guest count, total/deposit, address/map, arrival time, rules, cancellation deadline, and manage-booking URL.
8. **Manage booking:** Tokenised secure link lets the organiser reschedule/cancel within policy, with clear fee/refund outcomes and a support fallback.

### Operational states to design

| State | Required experience |
|---|---|
| Loading availability | Skeleton room/time cards with text announcement; never leave blank boxes. |
| No results | “No sessions for 5 players on Tue 12 Aug.” Offer nearest dates, compatible rooms, call/WhatsApp only if that channel is staffed, and waitlist. |
| Slot taken | Preserve search, explain that the time was just booked, surface the nearest alternative. |
| Validation error | Field-level message plus a summary at top after submit; focus the first error. |
| Network failure | Keep entered data locally in the session; explain retry and support alternative. |
| Hold expiry | Provide a clear countdown and return to results without losing filters. |
| Success | Reference, clear status (`confirmed` vs `request received`), add-to-calendar, directions, support. |
| Cancellation/reschedule | State the policy outcome before the irreversible final confirmation. |

### Reservation wireframe

```text
← Back                           Step 2 of 4: Choose a session
Date [Tue, 12 Aug]  Players [4]  Language [FR]     [Change]

Eligible for your group
[Pirates] Adventure · 2–6 · 60 min       18:30  [120 TND total] [Select]
[Mafia]    Thriller  · 3–9 · 60 min       19:00  [120 TND total] [Select]

                                               Your escape
                                               Pirates des Caraïbes
                                               Tue 12 Aug · 18:30–19:30
                                               4 players · French
                                               120 TND total
                                               [Continue]
```

---

## 8. Motion design specification

- **Page entry:** 180–240 ms opacity/translate (8–16 px) for only the hero copy and finder. Do not animate every card at once.
- **Hover/focus:** 160 ms colour/elevation transition; 2% media scale maximum on pointer devices. Keyboard focus is always more visible than hover.
- **Slot selection:** 140 ms selection fill/check state, with `aria-live` announcement such as “18:30, Pirates des Caraïbes selected.”
- **Step transition:** 220 ms crossfade/slide between booking steps while the summary stays visually stable. Never use a spinner as the sole feedback after a slot click.
- **Image loading:** Blur/low-quality placeholder → sharp poster. Video begins only after the poster has rendered and only if motion/data preferences allow it.
- **Skeletons:** Match final card dimensions and include accessible loading text; do not show empty dark blocks.
- **Reduced motion:** Respect `prefers-reduced-motion`; replace video with poster, remove parallax/reveals, retain essential selection/status feedback.

---

## 9. CRO program

### Conversion interventions

1. **Make availability the message.** Repeat “Find a session” rather than generic “Réserver maintenant,” then show a real result in one action.
2. **Show total group price early.** Per-person price is useful, but organisers decide on total spend.
3. **Add proof near action.** Use verified Google/review-platform rating, actual player quotes, real team photos, and staff/host credentials—never fabricated figures.
4. **Reduce choice overload.** Filter rooms by group fit and theme; surface a “Best for your group” recommendation with a transparent reason.
5. **Answer practical objections.** Duration, arrival time, age/intensity, language, location, parking, privacy, cancellation, and “what if we are late?” belong before/within booking.
6. **Create honest urgency.** “Only 1 session left on Saturday” is acceptable only from live inventory. Do not use fake countdowns.
7. **Separate B2C and B2B.** Corporate buyers need quote, capacity, invoice, date flexibility, and proof—not a consumer slot grid alone.
8. **Measure the funnel.** Track `availability_started`, `availability_results_viewed`, `slot_selected`, `details_started`, `booking_submitted`, `booking_confirmed`, `booking_failed`, and call/WhatsApp fallbacks. Include room, group size, date lead time, device, and language; do not send raw contact data to analytics.

### Experiments after the MVP is stable

- Hero: editorial room still vs people-in-the-moment image, with the same finder.
- CTA label: `Voir les créneaux` vs `Trouver une session`.
- Default results: all eligible rooms vs a personalised recommended room first.
- Price framing: “from 30 TND/person” plus total vs total-first.
- Team-building page: quote form above fold vs proof/case study first.

Run one meaningful test at a time and judge success by completed confirmed bookings, not button clicks.

---

## 10. Accessibility checklist — WCAG 2.2 AA target

- [ ] Set the root language to `fr-TN`; mark English/Arabic passages correctly.
- [ ] One meaningful H1 per page; sequential heading levels; landmarked `header`, `main`, `nav`, and `footer`.
- [ ] Add a visible-on-focus “Skip to content” link.
- [ ] Every input has a persistent label; icon-only menu/calendar controls have accessible names.
- [ ] Meet 4.5:1 normal-text contrast and 3:1 large-text/UI contrast in every state.
- [ ] Provide visible, non-clipped keyboard focus; never remove outlines without a stronger replacement.
- [ ] All actions work by keyboard: filters, time slots, date picker, dialog, booking steps, and map trigger.
- [ ] Use native controls where possible; otherwise provide correct role/state/value semantics.
- [ ] Dialog focus is trapped and restored; Escape closes noncritical dialogs.
- [ ] Do not depend on colour for availability or errors; pair label, icon, and colour.
- [ ] All meaningful room images have accurate alt text; decorative media has empty alt; video has poster and optional captions where spoken content matters.
- [ ] Respect reduced-motion and reduced-data preferences; no timing limit without extension/clear warning.
- [ ] Inline validation identifies the field and describes resolution; errors are announced accessibly.
- [ ] Touch targets are at least 44×44 CSS px with adequate spacing.
- [ ] Test with VoiceOver/NVDA, keyboard-only, 200% zoom/reflow, and a real low-end mobile device before release.

---

## 11. SEO and performance recommendations

### SEO

The observed homepage has a canonical URL, `robots.txt`, and a one-URL sitemap. It has a French description but an English document language, one H1 for “Réservation,” no detected JSON-LD structured data, and no observed Open Graph/Twitter metadata in the inspected head.

1. Create indexable pages for each room, team building, prices/FAQ, location, and contact; give each unique title, H1, metadata, and internal links.
2. Use local intent in titles naturally: e.g., `Escape game à Tunis (Menzah 7) | VenuePilot` and room-specific pages such as `Saw Chapter 1 — escape room thriller à Tunis`.
3. Implement `LocalBusiness` or `EntertainmentBusiness`, `FAQPage` where appropriate, `Event` only for real bookable events, and `Product` only if search policy and booking data truly support it. Include address, phone, opening hours, geo/location, price range, and same-as social links.
4. Add Open Graph image/title/description and a room-specific social image set.
5. Publish genuinely useful local content only if it can be maintained: first-time escape-room guide, team-building guide, birthday planning guide, and transport/arrival information.
6. Localise French first; add English pages with `hreflang` when content is genuinely translated; introduce Arabic only with a complete RTL-quality plan.

### Performance

- Establish budgets: LCP ≤2.5 s, INP ≤200 ms, CLS ≤0.1 at 75th percentile; initial route JavaScript ≤200 KB gzipped where feasible; one hero media request of controlled size.
- Convert scenario media to responsive AVIF/WebP posters and optimised MP4/WebM variants; do not preload six autoplay videos.
- Give every image/video a defined aspect ratio to prevent layout shift.
- Lazy-load below-the-fold images, video, Instagram replacement gallery, and map. Use a static map preview with user-initiated embed load.
- Serve media through an image/video transformation service and cache with immutable versioned URLs.
- Use modern font loading with `font-display: swap`, subsetting, and only required weights.
- Instrument real-user Web Vitals by route/device and inspect conversion impact alongside the metrics.
- Address the observed legacy React warning during the migration; it is not by itself a customer-facing defect, but it is a signal to modernise deliberately.

---

## 12. Technical architecture

### Recommended production stack

| Technology | Fit for VenuePilot |
|---|---|
| Next.js + TypeScript | App Router supports performant pages, route-level SEO, server rendering, typed domain logic, and a gradual migration from the current client-rendered app. |
| Tailwind CSS + shadcn/ui | Fast, token-driven component implementation without surrendering the custom cinematic brand; shadcn components remain owned code. |
| Framer Motion | Enough for restrained, accessible transitions and shared booking-step layout without a bespoke animation system. |
| React Hook Form + Zod | Low-rerender, typed, shared client/server validation for booking fields and clear error states. |
| TanStack Query | Useful for availability refresh, mutation states, optimistic/non-optimistic updates, and cache invalidation. |
| Server Actions / Route Handlers | Secure reservation mutations and email/payment triggers without exposing privileged business logic. |
| PostgreSQL + Prisma | Relational integrity for rooms, slots, holds, reservations, payments, blackout periods, staff/language capacity, and audit history. |
| Stripe (future-ready) | Deposits/payment links/webhooks when the commercial policy is ready. Keep payment behind a provider interface to accommodate local methods. |
| Cloudinary | Controlled image/video transformation, posters, responsive delivery, and asset governance. |
| Resend | Branded transactional email with delivery visibility for confirmation/reminder/reschedule messages. |
| Vercel | Strong fit for Next.js preview deployment, caching, image optimisation, and CI/CD. |

### Domain model and booking integrity

```text
Scenario(id, slug, theme, intensity, durationMinutes, minPlayers, maxPlayers, languages, active)
Session(id, scenarioId, startsAtTz, endsAtTz, capacity, status, basePolicy)
SlotHold(id, sessionId, expiresAt, guestToken)
Reservation(id, sessionId, status, partySize, language, totalAmount, currency, contactId)
Payment(id, reservationId, provider, status, amount, providerReference)
Blackout(id, scenarioId?, startsAt, endsAt, reason)
```

Use a database transaction and row-level/session-level lock strategy for the final reservation mutation. A UI-selected time is never inventory. Treat time as timezone-aware `Africa/Tunis`; store UTC plus IANA timezone context; log every status transition. Make idempotency keys mandatory for payment/reservation completion.

### Migration path

1. Inventory current content, room data, prices, and availability rules; agree on real operational statuses and policies.
2. Build the design system and content model in a new Next.js codebase/route set.
3. Launch marketing pages and room pages first; keep the current booking flow as a fallback only if necessary.
4. Implement availability API and staff/admin tooling with a controlled pilot on one or two rooms.
5. Migrate all booking traffic after concurrency, confirmations, cancellation, and monitoring are proven.

---

## 13. Roadmap

### MVP — approximately 6–8 weeks after content/policy decisions

| Phase | Outcome |
|---|---|
| 0. Discovery (1 week) | Confirm room facts, real availability ownership, durations, price/tax policy, age/safety guidelines, languages, payment policy, reschedule policy, and legal copy. Establish baseline analytics. |
| 1. Foundations (1–2 weeks) | Brand tokens, accessible component library, copy/content system, image/poster production, SEO page model. |
| 2. Acquisition pages (1–2 weeks) | New responsive home, scenario detail pages, team-building landing page, FAQ/location/footer, analytics events. |
| 3. Booking core (2–3 weeks) | Availability search, eligible result set, reservation summary, validated details, confirmation email/page, staff notification, empty/error states. |
| 4. QA + launch (1 week) | Device/browser/accessibility test matrix, real booking dry runs, analytics/dashboard verification, redirects, content review, performance budget check. |

### Phase 2

- Online deposits/payment links, refunds, and payment webhooks.
- Self-service reschedule/cancel portal.
- Corporate quote and account workflow, invoicing, package/venue options.
- Waitlist/last-minute inventory recovery.
- Gift cards, birthday/event extras, referral codes only after the core flow is reliable.
- CRM integration, automated pre-arrival/post-game messages, review request program.
- Arabic localisation and RTL implementation after content and operational support are ready.
- Staff availability console, reporting, and scenario-level demand/yield analytics.

---

## 14. Success criteria

Do not measure the redesign by visual approval alone. Within 30–60 days of stable traffic, compare against a pre-launch baseline:

- Availability-search start rate from homepage.
- Search-to-slot selection rate.
- Slot selection-to-confirmed booking rate.
- Booking completion rate by device, language, room, group size, and lead time.
- Support contacts caused by availability, pricing, age suitability, and rescheduling confusion.
- LCP, INP, CLS, accessibility defects, and booking error rate.
- Team-building qualified-lead rate and quote-to-booked conversion.

The release is successful when it makes a credible promise, helps visitors find an eligible session quickly, and produces a confirmed, well-understood booking without staff having to repair the transaction afterward.

---

## Appendix: audit boundaries and source notes

- This document distinguishes observed facts from recommendations. It does not assume the venue offers payment, parking, Arabic hosting, accessibility accommodations, deposits, or extras until VenuePilot confirms them.
- The audit covered public pages/interactions available on 3 August 2026. It did not submit a reservation, test authenticated/admin systems, inspect server-side availability logic, or run a synthetic performance score.
- Public technical observations: `https://venuepilot.example/robots.txt` permits crawling; the XML sitemap contains only the homepage; a canonical is present; no JSON-LD was detected in the inspected page; console output included a legacy `ReactDOM.render` warning and an iframe `allowTransparency` prop warning.
