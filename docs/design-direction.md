# VenuePilot public experience — design direction

Status: approved implementation direction for the production rebuild  
Date: 2026-09-07  
Evidence: deployed prototype, `venuepilot.example`, the 2026-09-04 legacy audit, the restored MongoDB copy, and the checked-in media set

## North star

**Cinematic editorial booking desk.**

The public site should feel like the quiet moment before a theatre door closes: large real imagery, precise editorial typography, controlled tension, and very little visual noise. The booking product should feel calmer than the marketing surface—closer to a well-designed ticket desk than a themed form.

The memorable structural idea is a recurring **threshold line**: a thin vertical or horizontal rule that separates story from decision. On the homepage it divides the headline from the image; on room pages it separates narrative from facts; in booking it becomes the progress line. It replaces decorative orange outlines as the main connective device.

## Product hierarchy

1. **Homepage creates desire.** Visitors understand that this is a private, 60-minute escape-room experience in Menzah 7 and can immediately start with a date and group size.
2. **Catalogue enables comparison.** Rooms are compared by verified genre, duration, and player range. Success rates, age guidance, language support, and live availability appear only when approved or returned by the API.
3. **Room pages establish fit.** One real poster leads into story, decision facts, spoiler-free expectations, pricing, practical information, and availability.
4. **Booking removes uncertainty.** Every step keeps room, date, time, group, language, unit price, total, and status visible.
5. **Confirmation closes the loop.** A durable booking reference, exact status, session facts, directions, calendar action, and support path replace a toast.

## Visual system

### Palette

| Token | Value | Use |
|---|---:|---|
| Obsidian | `#080908` | Primary canvas |
| Graphite | `#111210` | Product and secondary surfaces |
| Charcoal | `#1A1B18` | Elevated controls |
| Bone | `#F1EADF` | Primary text |
| Ash | `#AAA49B` | Secondary text |
| Ember | `#F15A2A` | Primary action, active selection, brand punctuation |
| Ember dark | `#A83B1E` | Hover/pressed and tonal artwork |
| Brass | `#B59A68` | Rare editorial marker; never a second CTA colour |
| Success | `#78A789` | Confirmed/available status only |
| Warning | `#D6A25E` | Request/attention state |
| Danger | `#D86A5D` | Errors and destructive state |

Orange is not a border system. Neutral lines use low-contrast bone/white at 10–16% opacity. Ember appears on the principal action, the selected state, short rules, and occasional headline punctuation.

### Typography

- Display: a high-contrast editorial serif for Latin headlines, used at restrained line lengths and never for controls.
- Interface/body: a legible modern grotesk with open forms and tabular numerals for times and prices.
- Arabic: a dedicated Arabic family paired by visual weight, with no artificial letter spacing and true RTL composition.
- Scale: one hero size, one section-title size, one subheading size, body, and compact metadata. Avoid a different oversized heading in every section.

### Shape and surface

- Default radius: 10px for controls, 16px for functional panels, 2–6px for poster/editorial frames.
- Room cards are poster/ticket compositions, not generic rounded boxes.
- Booking panels use quiet graphite surfaces and clear grouping, without glass effects or glow.
- Shadows are deep and diffuse only where an object visibly lifts; most hierarchy comes from spacing, tone, and scale.

### Grid and spacing

- Desktop: 12-column grid, maximum content width 1320px, 24px gutters, generous 96–144px section rhythm.
- Mobile: 4-column grid, 16px page edges, 56–88px section rhythm, essential actions within one-thumb reach.
- Media may bleed to viewport edges; controls and text remain aligned to the grid.

## Five implementation concepts

### 1. Homepage first viewport

- Full-bleed real room poster occupies the right two-thirds on desktop and the upper 46–52% on mobile.
- A dark directional mask creates a clean reading field without obscuring the source image.
- Headline: **“La porte se ferme. Votre histoire commence.”**
- Literal support line explains the product: private 60-minute escape-room experiences in Menzah 7 for 2–9 players depending on the platform.
- One ember primary action: **Trouver une session**. Secondary text link: **Découvrir les expériences**.
- The availability finder is a ruled strip anchored to the lower edge: date, group size, language, submit. It is not a floating card and never claims availability before the API responds.
- No badges, glow field, floating facts, or blocking loader.

### 2. Experience showcase and cards

- Homepage uses one featured 4:5 poster plus a clipped horizontal rail of secondary posters, not a 3×2 grid.
- Each poster has an editorial index (`01`), room title, genre, duration, and player range placed outside or in a protected lower band.
- Hover on precise pointers adds at most 2° tilt, a 1.025 image scale, and a local light that follows the pointer. Metadata never requires hover.
- Catalogue uses a calmer comparison grid with filters for genre, intensity, group size, and experience level.
- Mobile disables tilt and shows all decision facts with 44px targets.

### 3. Room detail

- Opening frame uses one full-height real poster with the platform name set like a film title and a narrow facts rail.
- Below the fold, the threshold line connects story, spoiler-free expectations, gallery, suitability, pricing, practical information, FAQ, and availability.
- A compact booking action becomes sticky only after the opening facts are understood.
- Room colour comes from the photography through a sampled tonal accent; global controls remain ember.

### 4. Booking and availability

- Visual tone becomes calmer and brighter in hierarchy while remaining dark.
- Desktop uses a wide working column and a 360–400px sticky ticket summary. Mobile uses one column and a persistent compact summary bar.
- Four steps: search, session, details, review. The progress line reuses the threshold motif.
- Results are time-led rows with room poster thumbnail, verified fit facts, explicit availability status, unit price, total, and one select action.
- Loading uses dimensionally accurate skeleton rows plus accessible text; conflicts preserve the search and offer the nearest alternatives.
- The final review is receipt-like, with editable rows and one unambiguous submit action.

### 5. Mobile homepage

- 56px header: mark, **Réserver**, menu. No oversized pill navigation.
- Edge-to-edge poster, compact two-line headline, literal product line, and a full-width booking action remain in the first viewport.
- Finder opens as an accessible bottom sheet or continues into the booking route with preserved choices.
- Experience discovery is a snap-aligned poster rail with visible next-card affordance; no hover-only content.
- A bottom booking action appears after the hero and yields to forms, dialogs, and the footer.

## Navigation

- Desktop: logo; Expériences; Groupes; Tarifs; Visiter; locale switcher; Réserver.
- Mobile: logo; Réserver; menu. Locale selection lives in the menu and is keyboard/screen-reader accessible.
- Transparent over a suitable hero, then a compact opaque graphite header after scroll. Blur is optional and restrained.

## Motion language

- 160–260ms transitions using transform and opacity.
- One opening sequence: image settles, headline resolves, finder becomes available. The page is usable immediately.
- Poster media motion begins only on deliberate hover intent and only when reduced-motion/data preferences allow it.
- Booking step transitions keep the summary stable and announce state changes.
- No splash screen, scroll-jacking, bouncing CTA, perpetual floating, blanket “fade up” system, or essential motion.

## Factual-content rules

The restored source confirms six room records, their 60-minute duration, per-room player bounds, media paths, Menzah 7 map identity, and the 40/35/30 TND price tiers. The public rebuild may use these with source metadata and migration traceability.

The following remain intentionally absent or qualified until a business owner confirms them:

- success rates;
- age, pregnancy, epilepsy, claustrophobia, and accessibility guidance;
- actual playable languages and language-dependent staffing;
- opening hours, parking, and arrival lead time;
- cancellation, rescheduling, no-show, and payment policies;
- review aggregates, customer counts, testimonials, and corporate capacities;
- live availability when the API cannot provide an authoritative result.

## Accessibility and performance guardrails

- WCAG 2.2 AA target, correct locale and direction, visible focus, semantic landmarks, associated labels, announced async states, 44px targets, keyboard-complete booking.
- Posters always render before optional video; no below-fold autoplay grid.
- Server Components own indexable content. Client components are limited to navigation, finder inputs, filters, booking, and necessary motion.
- LCP ≤2.5s, CLS ≤0.1, INP ≤200ms at p75 remain design constraints, not post-build cleanup.

