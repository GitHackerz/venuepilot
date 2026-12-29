# Dashboard visual and interaction QA

## Coverage matrix

The acceptance target covers Today, booking list/detail/manual creation, Schedule, Rooms, Customers, Team Building, Notifications, Pricing, Reports, Staff & Access, Integrations, Audit Log, Settings, Profile, sign-in/recovery and the offline shell. The dated observations below are historical evidence, not proof that the current final tree has completed the entire target.

Required viewports:

| Class | Viewports |
| --- | --- |
| Desktop | 1440×900, 1280×800 |
| Tablet | 1024×768, 768×1024 |
| Mobile | 430×932, 390×844, 360×800 |

## Visual acceptance

- The dashboard uses a calm graphite operational canvas, warm neutral text and one restrained orange action color.
- Data density stays compact but controls remain at least 44×44 CSS pixels on touch screens.
- Today shows urgent work only when present; the next booking and chronological timeline dominate the first mobile viewport.
- Desktop tables have deliberate mobile lists/cards with no primary horizontal-scroll workflow.
- Status uses text plus restrained neutral/warning/success/danger treatment, never color alone.
- Empty, loading, unavailable, forbidden and expired-session states preserve page context and present a next action.
- Long names, emails, references and notes wrap or truncate without widening the viewport.
- Safe-area insets protect mobile bottom navigation, action bars and update banners.

## Interaction acceptance

- Keyboard traversal, skip link, focus visibility, active navigation and focus return pass throughout the shell.
- Dialogs/sheets trap focus, close with Escape, restore focus and prevent background scrolling.
- Destructive schedule, archive, decline and deactivation actions require a scoped confirmation.
- URL query parameters preserve list filters, dates, tabs and pagination across reload/back navigation.
- Form errors are inline, programmatically associated and focus the first invalid field.
- Session expiry returns to sign-in with a safe return path; forbidden actions are removed from the UI and rejected by the API.
- Offline state blocks mutations and never produces an optimistic success message.

## PWA acceptance

- Manifest resolves with dashboard scope/start URL and 192, 512 and maskable branded icons.
- Service worker scope is `/dashboard/`; authenticated HTML and `/v1` responses are absent from Cache Storage.
- Update prompt activates the waiting worker once and reloads without a loop.
- Push permission appears only after an explicit staff action.
- Notification click opens only a same-origin `/dashboard` destination.
- Logout followed by browser Back does not reveal protected data or a service-worker-cached page.

## Evidence to record

Store final screenshots and browser traces under `docs/qa/screenshots/` and `output/playwright/`. Record route, viewport, role, API state and result for every failure or exception. A production push smoke test requires HTTPS, real VAPID keys and an approved provider and therefore remains a deployment gate unless explicitly configured.

## Historical observed local QA — 2026-09-09

The authenticated pass used the local API on `127.0.0.1:4000` and an isolated Next development server on `localhost:3010`, with a temporary owner account. The API allowlist included port 3010 for this run. No booking, schedule, room, customer, pricing or Team Building record was changed; the temporary account and its sessions were removed after validation.

### Routes and responsive behavior

- Authenticated navigation loaded Today, Bookings, manual booking, Schedule, Rooms, Customers, Team Building, Notifications, Pricing, Reports, Staff & Access, Integrations, Audit Log and Settings from the protected API without a runtime error or an API error state.
- At 1440×900, 1024×768 and 768×1024 the desktop navigation remained visible. At 430×932, 390×844 and 360×800 it was replaced by the mobile navigation. Schedule, Rooms and Settings had no document-level horizontal overflow at any of those sizes.
- Schedule used desktop tables at 768 px and above and mobile cards at 430 px and below. The authenticated route sweep at 390×844 found no visible primary tables or document-level overflow across all fourteen protected routes.
- The platform catalogue loads only its first available hero image eagerly with high fetch priority. Next development mode can still report Saw I as the LCP at 1440×900 because the second row begins inside that viewport; this is a development performance observation, not a functional failure.
- The notification “Non lues” control produced `/dashboard/notifications?unread=true`, retained `aria-pressed="true"`, and reloaded its data without an error.
- Opening “Gérer la journée” focused its close control. Escape closed the native dialog and returned focus to the triggering button. The impact check remained read-only.

The Playwright Chromium suite passed 3/3. It covers unauthenticated route protection and PWA assets, every protected route at 1440×900, the first seven operational routes at 1280×800, 1024×768, 768×1024, 430×932, 390×844 and 360×800, mobile navigation, logout/Back protection and the independent French public site.

### Accessibility

The first axe-core WCAG 2 A/AA pass identified two contrast nodes on the Today page and one unnamed compact booking link on mobile:

- `.ds-button > span`, text “Nouvelle réservation”: `#1e211e` on `#bd3f24`, 3.01:1.
- `.modules-module__QmqTbW__button`, text “Nouvelle réservation”: `#1e211e` on `#a63e26`, 2.58:1.
- `.ds-topbar__new` had no accessible link name in its compact mobile state.

After the primary-link color specificity and compact-link accessible-name fixes, axe reported zero confirmed violations on Today and manual booking at 1440×900 and on Schedule, Rooms and Settings at 390×844. Mobile runs retained only incomplete contrast checks where axe could not determine an obscured background (one node on Schedule, five on Rooms and one on Settings); these were not confirmed violations.

### Session, PWA and caching

- Login reached the authenticated Today view. Logout returned to `/dashboard/connexion`; browser Back redirected to `/dashboard/connexion?reason=expired` and did not reveal Settings or another protected view.
- The manifest returned the manifest MIME type with dashboard start URL/scope, standalone display and 192, 512 and maskable icons. The active worker controlled the dashboard scope.
- Before logout, Cache Storage contained only `/dashboard/offline.html` and the three dashboard icons. It contained no `/v1` response or protected dashboard document. After logout, the dashboard cache was empty.
- With Chromium offline emulation, reloading Settings returned the static “Vous êtes hors connexion” shell with no application scripts or protected settings data. Returning online restored Settings.
- An authenticated integrations response returned `Cache-Control: private, no-store, max-age=0, must-revalidate`, `Pragma: no-cache` and `Expires: 0`.
- Browser notification permission remained `default`; navigation did not prompt for it. Production push enablement was not tested because VAPID keys and a delivery provider are intentionally not configured.
- Worker activation after the explicit “Actualiser” action uses a page reload. Staff should save in-progress edits before applying an available update.

Temporary screenshots from that viewport run were captured under `/tmp/venuepilot-dashboard-qa/`; they were evidence for the 9 September run only and are not checked into the repository. The current full-development pass must store its final evidence under `docs/qa/screenshots/`.
