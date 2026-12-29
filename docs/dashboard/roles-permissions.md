# Staff roles and permissions

The UI consumes permission keys returned by the authenticated session and never branches on role names. NestJS guards are the authority. Initial role presets are deliberately conservative and can be adjusted centrally in PostgreSQL.

The rollout seed keeps legacy aliases: `administrator` has the same full-access preset as `owner`, and `subadmin` has the same preset as `manager`.

| Capability | Owner / administrator | Manager / subadmin | Reception | Game Master |
| --- | :---: | :---: | :---: | :---: |
| Today read | ✓ | ✓ | ✓ | ✓ |
| Schedule read | ✓ | ✓ | ✓ | ✓ |
| Schedule write | ✓ | ✓ | — | — |
| Booking read/write | ✓ | ✓ | ✓ | — |
| Booking export | ✓ | ✓ | — | — |
| Customer read/write | ✓ | ✓ | ✓ | — |
| Room catalogue read | ✓ | ✓ | — | ✓ |
| Room catalogue write | ✓ | ✓ | — | — |
| Team Building read/write | ✓ | ✓ | — | — |
| Notification inbox/read state | ✓ | ✓ | ✓ | ✓ |
| Pricing read | ✓ | ✓ | — | — |
| Pricing write | ✓ | — | — | — |
| Reports read | ✓ | ✓ | — | — |
| Staff/roles read | ✓ | ✓ | — | — |
| Staff/roles write | ✓ | — | — | — |
| Integrations read | ✓ | ✓ | — | — |
| Audit read | ✓ | ✓ | — | — |
| Venue settings read | ✓ | ✓ | — | — |
| Venue settings write | ✓ | — | — | — |

Because no staff-to-session assignment model currently exists, Game Master receives Today/schedule visibility but no customer PII or booking mutation in the initial preset. A later assignment model can unlock only assigned-session operations without weakening global access.

Critical rules:

- Deactivation revokes active sessions.
- Staff invitations use one-time expiring activation/recovery tokens; passwords are never emailed or displayed.
- Permission changes take effect on the next API request because sessions resolve current roles from PostgreSQL.
- Export, PII, pricing, staff and audit permissions are independently enforced.
- MFA remains unavailable until a complete backend enrolment/recovery policy is approved.
