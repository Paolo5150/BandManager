# Development Log

This log summarizes the 69 commits on the `dev` branch from 24/11/2026 through 07/12/2026. The commits are authored by Paolo; related changes are grouped into milestones rather than listed individually.

## 17/12/2026 — Schedule confirmation attention indicator

- Added an admin-only attention badge to the Schedule navigation item when past scheduled events are waiting for confirmation.
- Added the indicator to both desktop and mobile dashboard navigation, with accessible labeling and an orange exclamation badge.

## 14/12/2026 — Per-band recording storage limits

- Low-fund notification sent 3 days o 1 day before an upcoming event.

## 07/12/2026 — Per-band recording storage limits

- Added a band-specific storage-usage display using the `storage_usage_by_band` RPC and each band's `storage_limit_bytes`.
- Added a server-side upload check that rejects a recording when current usage plus the file size would exceed the band's configured limit.
- Added a new logo.
- Removed 'Unavailability', everything is added in 'Schedule' page.

## 06/12/2026 — Email authentication and band identity

- Added email sign-up and confirmation, onboarding, and password recovery flows, with callback URLs built from the request origin.
- Added band-name editing and displayed the current band name in the dashboard branding.
- Hardened band scoping in backend operations and updated invitations to create shareable links that members distribute themselves.

## 05/12/2026 — Studio availability

- Added studio management to the schedule: admins can maintain studio details and create weekly recurring or date-specific availability, including room and time information.

## 02/12/2026 — Scheduled event reminders

- Added a `CRON_SECRET`-protected route for reminders three days and one day before scheduled events. Recipients are confirmed band members who are not marked unavailable for the event date.

## 27/11/2026–28/11/2026 — PWA, notifications, and account settings

- Added PWA metadata, icons, install prompting, and a service worker.
- Implemented web-push subscription management and notifications for schedule changes, new membership requests, and finance updates.
- Added secured notification endpoints for trusted callers, plus a scheduled low-funds notification route.
- Added account details, including editing the profile name while displaying the account phone number as read-only.

## 25/11/2026–27/11/2026 — Shared band context and music features

- Consolidated backend access around the signed-in member's confirmed band context and tightened role and band scoping across app operations.
- Improved schedule and unavailability date handling, including Sydney-specific date/time and display helpers.
- Added per-member song ratings and MP3 recording uploads, playback, signed download links, and deletion using Supabase Storage.

## 24/11/2026 — Application and band-management foundation

- Started from a Next.js App Router scaffold and added Supabase Auth sign-up and login, band creation, session cookies, and token refresh.
- Built onboarding and band membership workflows: members can request to join, and admins can review, confirm, remove, and assign roles.
- Added the initial dashboard, event calendar, event confirmations, and role-based controls for managing events.
- Added member balances and ledger transactions, a song list with Deezer search, and editable song sets containing songs and breaks.
- Refined the dashboard layout for smaller screens and added date handling, schedule summaries, and member unavailability management.

## Architecture and data notes

- The application uses Next.js App Router pages and server actions, with Supabase Auth, PostgREST, and Storage calls made from the server. Session tokens are stored in cookies; server credentials are not sent to client components.
- The reviewed Git history contains no committed SQL schema or migration files. Supabase tables, policies, and database functions are configured outside this repository. The README documents relevant Auth callback setup and the requirement that `memberships.phone` allow `NULL` for email-only accounts.