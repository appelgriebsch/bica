# 0052. Bounded same-day catch-up window for the Daily reminder

- **Status**: Accepted (2026-12-22; proposed in #380)
- **Date**: 2026-12-22
- **Deciders**: repository owner
- **Supersedes**: none; amends the same-day catch-up semantics of ADR 0048
- **Related issues**: #380, #339, #311

## Context

ADR 0048 bounds the same-day catch-up only by the UTC day of subscription
creation: `queryDue` guards with `date(occurrence_utc) >= date(created_at)` and
`expectedPushDelivery` mirrors the day-granular rule. An occurrence many hours
before creation on the same UTC day therefore stays due at the next hourly
cron. Reported case: a Daily reminder set at 22:20 local for 08:00 fired — and
labelled on You — a 23:00 delivery the same evening instead of waiting for the
next morning. Verified by `scripts/reminder-catchup-window.test.mjs` (two repro
tests failing on the old semantics, real SQL via node:sqlite). Re-subscribing
keeps the original `created_at` (`ON CONFLICT DO UPDATE` does not touch it), so
a creation-anchored bound would not cover later time changes. Normal delivery
is never later than 59 minutes because the cron runs hourly at minute 0.

## Decision

An occurrence is due only when it is at most 60 minutes (inclusive) before the
cron instant. The rule lives in `queryDue` (src/lib/push-store.ts) and is
mirrored in `expectedPushDelivery` (src/lib/reminder.ts) with the same
inclusive boundary. The cron instant derives from the existing bind
parameters; no schema or signature change.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| Cron-anchored 60-minute window (chosen) | Kills only the backfill artifact; keeps the "just missed it" nudge; covers time changes; no schema change | Late catch-up beyond 60 minutes no longer fires (matters after cron outages); existing #339 test expectations change |
| Creation-anchored bound | Small SQL change | Does not cover time changes (`created_at` persists); breaks the ADR 0048 16:05 example |
| Clock-hour window (reporter's guess) | Matches the reporter's wording | Time-zone-messy anchor; behaves almost identically to 60 minutes for new setups |
| No catch-up (always next occurrence) | Simplest rule | Breaks the ADR 0048 small-miss example and existing tests |
| Label-only fix | Tiny diff | The label would lie; ADR 0048 forbids client/server drift |

## Consequences

- Evening setups for early-morning times wait for the next morning, in
  delivery and in the You label.
- Occurrences more than 60 minutes late no longer fire; after a cron outage,
  reminders resume at the next occurrence instead of backfilling.
- The exactly-60-minute boundary is inclusive on both sides; contract tests and
  `scripts/reminder-catchup-window.test.mjs` pin it.
- Existing #339 `queryDue` cases that asserted unbounded late catch-up are
  updated to the new window.
- Revisit if the cron interval changes or if outage catch-up beyond 60 minutes
  becomes a requirement.
