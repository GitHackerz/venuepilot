# Mobile PWA behavior

## Install experience

The dashboard exposes a French manifest scoped to `/dashboard/`, starts at Today, uses standalone display and derives its icons from the approved VenuePilot keyhole mark. Installation is offered from Settings/profile and at most one dismissible contextual suggestion; browser permission is never requested on page load.

## Offline safety

- The service worker scope is `/dashboard/` and never intercepts `/v1`.
- Only the neutral offline document and static icon assets are pre-cached.
- Authenticated HTML, API payloads, customer PII and query data are not persisted in Cache Storage.
- An offline banner disables mutations. A failed mutation never shows success and is not queued for background replay.
- Reconnection reloads current operational truth.
- Logout clears dashboard client/session state, asks the service worker to clear its safe cache and disassociates current push subscriptions. The safe offline shell is re-primed only after a later authenticated dashboard session mounts.

## Updates

The worker uses versioned caches, deletes obsolete dashboard caches on activation and does not silently replace an active session. When a new worker waits, the UI offers “Actualiser”; accepting activates the worker and reloads once under the new controller.

## Push

Push is designed to be opt-in after sign-in. The current settings screen explains the capability but does not invoke the browser prompt because no approved VAPID public key or sender is configured yet. Once enabled, subscriptions belong to one authenticated user/device; logout, deactivation, and password changes/resets revoke them. Payloads must contain a generic operational message and an internal dashboard route, not customer names, phone numbers, email addresses or free-form notes.

The persistent inbox remains authoritative. Push failures do not lose the inbox item, and unsupported/denied browsers continue through focus/reconnect refetch. Bounded polling is not currently implemented.

## Mobile acceptance

Test at 430×932, 390×844 and 360×800: sign in, Today, next booking, one-tap call, an allowed booking transition, Schedule, room inspection, notification deep link, installability, offline mutation blocking and logout/back-navigation safety.
