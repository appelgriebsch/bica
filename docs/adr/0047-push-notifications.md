# 0047. Web Push for daily reminders — amend ADR 0002 for anonymous push subscriptions (#311)

- **Status**: Accepted (2026-12-19; proposed in #311)
- **Date**: 2026-12-19
- **Deciders**: repository owner
- **Supersedes**: the "no database" half of ADR 0002 addendum (#33), for push subscriptions only
- **Related issues**: #311 (EPIC), #312–#316 (sub-tickets)

## Context

The daily reminder (`src/components/daily-reminder.tsx`, `src/lib/reminder.ts`) schedules notifications with page-context `setTimeout`. On iOS, Safari suspends or kills the JS context when the PWA is backgrounded, so `setTimeout` callbacks never fire. Notifications only arrive when the app was recently opened. Root cause confirmed by `scripts/reminder-ios.test.mjs` (3 tests, all passing).

ADR 0002's addendum (#33) removed all server storage: no accounts, no D1, no database. Progress is device-only. This decision stays. But reliable notifications on iOS require the Web Push API, which needs a server to send pushes through APNs/FCM — and that server needs to store push subscriptions.

The question is not "accounts vs. no accounts" (push needs no accounts). It is "are we willing to store one anonymous table server-side?"

## Decision

Amend ADR 0002 to allow **one anonymous D1 table** for push subscriptions. No accounts, no progress data, no identity. The "no accounts" principle is unchanged; only "no database" is partially relaxed, for this one table only.

- **Storage**: Cloudflare D1, table `push_subscriptions` keyed by SHA-256 hash of the push endpoint URL. Columns: `id` (hash PK), `endpoint`, `p256dh`, `auth`, `reminder_utc`, `time_zone`, `enabled`, `last_sent_date`, `created_at`. No user identity, no progress, no study content. An atomic write caps the table at 10,000 rows while allowing existing subscriptions to update.
- **Sending**: `web-push` library on Cloudflare Workers (`nodejs_compat` already set in `wrangler.toml`). VAPID keys as Worker secrets. Only allowlisted browser push-service HTTPS endpoints are accepted.
- **Scheduling**: Cloudflare Workers cron trigger, hourly. Drains due candidates in keyset-paginated batches of at most 100, uses concurrency 5 and a 10 s timeout per delivery, and compares `last_sent_date` with each subscriber's local day. Structured run logs carry counts and bounded error categories without endpoints or keys.
- **Study suppression**: Client calls `POST /api/push/studied` with the endpoint hash and local `studyDate`. Server sets `last_sent_date` to that local day after checking it against the stored IANA zone. Failed reports stay pending on the device and retry later. The endpoint hash is the only identifier — no auth needed.
- **Timezone**: Client converts local `HH:MM` to UTC before sending and stores its IANA time zone. Every app open and visibility change reensures the subscription and re-syncs the offset to handle DST and subscription rotation.
- **Cleanup**: Cron deletes subscriptions that return `410 Gone` from the push service. The next app open or visibility change re-creates the browser and server subscription; `pushsubscriptionchange` also notifies open clients.
- **Fallback**: Devices without `pushManager` (iOS < 16.4) keep the existing local `setTimeout` behavior as progressive enhancement.
- **Client reports study activity** (not server-side tracking): the server never learns what the user studied, only that they studied. Progress stays on-device.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| Web Push with D1 (chosen) | Actually fixes iOS; SQL queries for "who is due"; cheap at scale | Amends ADR 0002; new dependency (`web-push`); VAPID key management |
| Web Push with KV | No SQL needed | Per-operation pricing blows free tier at ~1K users; no query language — must list-all-keys or pre-bucket by hour (race conditions) |
| Periodic Background Sync API | No server needed | Not supported on iOS Safari — doesn't solve the problem |
| Badging API | No server needed | Not supported on iOS; still needs running JS — doesn't solve the problem |
| Accept limitation, improve catch-up UX | Zero infrastructure | Doesn't solve the core problem — notifications still don't fire when app is closed |
| Server sends unconditionally (no study reporting) | Less client code | Users who already studied still get buzzed — breaks the "only if empty" promise |

## Consequences

- **ADR 0002 is amended, not reversed.** "No accounts" and "progress is device-only" stay. One anonymous table is the exception. A future reader should understand this was a deliberate, minimal exception for a platform limitation, not a slide back toward server-side state.
- **New dependency**: `web-push` (pinned, CVE-checked before merge). Adds to the bill of materials in `THIRD-PARTY.md`.
- **New infrastructure**: D1 binding, cron trigger, VAPID secrets. All additive — rollback means removing the cron trigger and dropping the table.
- **VAPID key loss** means all subscriptions must be re-created. Document the rotation procedure.
- **iOS 16.4+ required** for Web Push. Older devices fall back to local notifications (current behavior).
- **Cost**: at ~1K users, D1 stays on the free tier. At ~100K users, ~$11/month. KV would cost ~$41/month at the same scale.
- **Revisit when**: iOS supports Periodic Background Sync, or when the push subscription table approaches the 10K-row cap (archive expired subscriptions before raising the cap).
