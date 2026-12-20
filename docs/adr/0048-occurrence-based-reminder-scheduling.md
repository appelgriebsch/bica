# 0048. Occurrence-based reminder scheduling and local-day suppression (#339)

- **Status**: Accepted (2026-12-20; proposed in #339)
- **Date**: 2026-12-20
- **Deciders**: repository owner
- **Supersedes**: none; amends the scheduling semantics in ADR 0047
- **Related issues**: #339, #311, #315

## Context

ADR 0047 stores `reminder_utc` as an `HH:MM` value and an IANA `time_zone`. The hourly cron compares that value with the current UTC `HH:MM`. This comparison resets at UTC midnight.

A diagnostic with a Berlin `00:30` reminder stored as `23:30 UTC` returned zero rows after the reminder became due. The same query returned zero at `00:00`, `01:00`, and on later days. Arbitrary local reminder minutes therefore do not work reliably across UTC day boundaries.

The owner decided to keep arbitrary reminder times and the hourly cron. Full-hour input is rejected because it still fails in non-whole-hour time zones. Same-day catch-up is allowed: a 16:00 reminder enabled at 16:05 may be delivered around 17:00 that day.

The label on `You` must use the same scheduling semantics as the server. It must describe an expected window, not guarantee exact delivery.

## Decision

- **Occurrence-aware due selection**: `queryDue` computes `occurrence_utc`, the most recent occurrence of `reminder_utc` at or before the cron instant. A row is due only when that occurrence is due.
- **Creation-day guard**: `date(occurrence_utc) >= date(created_at)` prevents backfill before the subscription's UTC creation day. An earlier occurrence on the same UTC day remains eligible for same-day catch-up.
- **Occurrence metadata**: `queryDue` returns `occurrenceUtc` to `runPushCron` without a schema change.
- **Occurrence-local-day suppression**: `lastSentDate` comparisons and `markSent` use the occurrence's subscriber-local day, not the delivery day. A late catch-up must not suppress a different local day's reminder.
- **Matching client estimate**: `expectedPushDelivery(time, now)` mirrors these semantics for the label on `You`. A contract test links the helper to the hourly schedule in `wrangler.toml`.
- **Unchanged scope**: arbitrary reminder minutes and the hourly cron remain. No schema migration or new scheduler service is introduced. A 30-minute cron evaluation is deferred.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| Occurrence-aware query and matching client helper (chosen) | Fixes UTC rollover without a schema change; preserves same-day catch-up; keeps the current infrastructure | SQL and client semantics can drift; requires contract tests and occurrence metadata |
| Restrict input to full hours | Simplifies selected values | Rejected by the owner; still fails in non-whole-hour time zones; existing values need migration |
| Run cron every 30 minutes | Reduces the maximum delay | Does not fix the rollover bug; doubles invocations and D1 read attempts; lowers the cron CPU-time allowance |
| Store a full next-run timestamp | Represents one occurrence directly | Requires schema migration and recurring-schedule maintenance; more invasive than the current fix |

## Consequences

- Berlin `00:30`, stored as `23:30 UTC`, is excluded before its first occurrence and included after UTC midnight.
- A subscription is not backfilled before its UTC creation day. Earlier occurrences on that same day remain eligible for catch-up.
- Late catch-up records the occurrence's local day, so it does not suppress a later local day's reminder.
- The SQL and client helper can drift. Contract tests must cover UTC rollover, creation-day boundaries, non-whole-hour time zones, DST, and day changes.
- The label remains an estimate. Delivery failures, study suppression, batch limits, and cron propagation can still delay a notification.
- Due-query read behavior changes. CPU and D1 metrics must be checked during staging rollout.
- Revisit this decision if the cron interval changes or if occurrence-based semantics cannot represent a required DST case.
