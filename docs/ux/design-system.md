# Public design system

## Direction comparison

### A. Cinematic ticket desk — selected

A photographic, editorial top layer transitions into a calm cream “ticket desk” for availability and checkout. Oversized type and cinematic stills create desire; compact controls and session tickets create speed. This direction best preserves the existing brand while making booking visibly functional.

### B. Archive of mysteries

An evidence-board language with folders, stamps, labels, and case-file panels. It is distinctive, but repeated containers would add visual noise and risk turning every route into a themed interface.

### C. Midnight screening room

A nearly monochrome film-program aesthetic with horizontal showtimes and marquee typography. It is elegant and fast, but too close to a cinema schedule and less effective at communicating private, story-led rooms.

## Selected principles

1. **Drama above, calm below.** Marketing surfaces use dark photography; transactional surfaces use warm paper with dark ink.
2. **One accent does the work.** Ember red marks primary actions and selected states. Antique gold is reserved for metadata and quiet emphasis.
3. **Editorial, not ornamental.** Large type, asymmetry, image crops, and hairlines establish character; avoid stacked generic cards and decorative noise.
4. **Sessions are tickets.** A time choice always carries room, time, price, and status close together.
5. **Progress is visible, not gated.** Booking is a three-stage page rather than a multi-page wizard: choose, identify, confirm.

## Tokens

| Role | Token | Value |
| --- | --- | --- |
| Night | `--night` | `#0b0b0a` |
| Coal | `--coal` | `#151513` |
| Paper | `--paper` | `#eee9de` |
| Booking paper | `--paper-deep` | `#d8cfbe` |
| Muted ink | `--ink-muted` | `#625e55` |
| Ember | `--rust` | `#bd3f24` |
| Ember on dark | `--rust-on-dark` | `#e06a4a` |
| Gold | `--gold` | `#c9a56b` |
| Dark hairline | `--line` | `rgba(238,233,222,.16)` |
| Paper hairline | `--ink-line` | `rgba(23,22,19,.24)` |

Display typography uses Cormorant Garamond; interface and body typography use Manrope; Arabic uses Noto Kufi Arabic. Headlines use balanced wrapping. Controls and metadata use compact uppercase only where appropriate; normal sentences keep sentence case.

## Layout and components

- Maximum shell: 1280px; mobile gutter: 16px; desktop gutter: 20px minimum.
- Sticky header: 72px desktop, 64px mobile. Mobile keeps a visible compact booking action alongside menu.
- Hero: image-led, content anchored low, booking command bar attached to the lower composition.
- Poster grid: two-column editorial rhythm on desktop; one column on small screens.
- Date strip: six equal day buttons plus a clearly labelled calendar fallback.
- Party picker: 2–9 as direct buttons, with at least 44px targets.
- Availability group: room poster, eligibility facts, three primary session tickets, optional “more times.”
- Booking summary: sticky desktop ticket; sticky mobile continuation bar after selection.
- Notices: icon/text treatment with `role=status` or `role=alert` as appropriate; never rely on colour alone.

## Motion

Motion is limited to 160–240ms hover/focus/selection transitions and image scale on capable pointers. `prefers-reduced-motion` removes nonessential transitions. No scroll hijacking, reveal choreography, or continuous animation.

## Internationalisation and RTL

- All controls and recovery messages are localised in French, English, and Arabic.
- Logical CSS properties (`inline`, `block`, `inset-inline`) are used for layout and borders.
- Dates, times, and TND values are formatted through `Intl` with the active locale and `Africa/Tunis` time zone.
- Language changes preserve the current pathname and booking query parameters.

