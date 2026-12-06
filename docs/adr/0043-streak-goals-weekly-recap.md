# 0043. Personal Streak goal and weekly recap on You — no leaderboards (#280)

- **Status**: Accepted (2026-12-05; proposed in #280)
- **Date**: 2026-12-05
- **Deciders**: repository owner
- **Supersedes**: none
- **Related issues**: #280; #89 (multiplayer stays out of scope). Builds on ADR 0033 (derived counts, never stored), ADR 0011 (the metric is route views only)

## Context

Duolingo's retention engine is streaks plus leagues; Bica has a bare Streak and a daily reminder. The gap is addressable without breaking the no-account, device-only promise (#33): a weekly recap of finished Lessons, Palavras reviews and Streak on You, plus an optional personal goal. Nothing punitive, nothing social. Every recap number must come from progress the device already stores — ADR 0033's rule is derived at render time, never stored.

## Decision

- **Weekly recap on You** (`src/components/weekly-recap.tsx`, rendered on `/me`): a "This week" card over the last 7 days including today — Lessons finished, Palavras reviews, current Streak — derived at render time by `weeklyRecap` (`src/lib/weekly-recap.ts`) from `completed[].completedAt` and `cards[].lastGraded`. No recap data is stored.
- **`SrsCard.lastGraded` (optional day key)** set by `gradeCard` on every grade (again/hard/knew), because reviews have no other timestamp. Absent on cards graded before #280, so old data needs no migration; it rides the card through QR transfer with whichever card row wins the merge.
- **Personal goal** (`weeklyGoal: number | null`, 1..7 sessions per week, null = no goal) in the existing progress store only — `setWeeklyGoal` clamps to 1..7 and clears on 0/null. A "session" is a distinct day with a finished Lesson or a graded card inside the window. Merge rule: a goal set on this device wins, otherwise the other device's is adopted. The UI is a −/+ stepper plus a progress bar; no comparison with anyone.
- **Transfer schema** (`src/lib/transfer-schema.ts`): both fields are optional (`lastGraded: observedDay.optional()`, `weeklyGoal: count(7).nullable().optional()`), same convention as `savedWords` — old senders omit them, old receivers reject them; envelope stays `v: 1`.
- **Out of scope, unchanged**: no leaderboards, no other learners, no server state, no new collection beyond ADR 0011's route views (#89). Works offline — everything reads localStorage.

## Options Considered

| Option                                                                               | Pros                                                                                      | Cons                                                               |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Derive the recap from existing fields, add only `lastGraded` + `weeklyGoal` (chosen) | Recap counts real reviews; smallest change inside the one persisted store; old data valid | `lastGraded` is one new card field (optional, schema-guarded)      |
| Per-day activity log in the store                                                    | Exact session history                                                                     | Unbounded growth, a new stored shape — against the AC and ADR 0033 |
| Count reviews without any new field                                                  | Zero schema change                                                                        | Impossible: cards carry no grade timestamp                         |
| Server-side recap or social comparison                                               | Richer metrics                                                                            | Violates #33 (device-only) and #89 (no multiplayer surface)        |

## Consequences

- The recap is correct offline and after a QR transfer (merge rules above); a goal set on one device follows the other unless that device has its own.
- Metric per #280: 7-day Streak retention and reminder opt-in rate, read as route views under ADR 0011 — no new analytics events.
- `scripts/weekly-recap.test.mjs` pins: `lastGraded` on every grade, the 7-day window boundaries, session-day counting, goal clamping, both merge rules, and schema acceptance/rejection (old shape passes, `weeklyGoal` > 7 and future `lastGraded` fail).
- The Streak stat card on You is unchanged; the recap restates it in the weekly context. GLOSSARY gains a Weekly recap entry.
