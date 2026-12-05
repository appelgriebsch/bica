# 0041. Palavras grades again/hard/knew with intervals past 30 days (#254)

- **Status**: Accepted (2026-12-01; proposed in #254)
- **Date**: 2026-12-01
- **Deciders**: repository owner
- **Supersedes**: the binary grade and the fixed `STEPS = [1, 3, 7, 14, 30]` of the original srs.ts (kept as the head of the new ladder)
- **Related issues**: #254. Builds on ADR 0005 (QR transfer, strict bounded schema), ADR 0011 (route views only — the metric is /review views per session)

## Context

`srs.ts` graded a card binary (knew or not) and capped intervals at 30 days, so known cards returned every month forever. The review pile filled with cards the learner already knows.

## Decision

- `src/lib/srs.ts`: `Grade = "again" | "hard" | "knew"`. `STEPS` extends to `[1, 3, 7, 14, 30, 90, 180, 365]`. `knew` steps up the ladder as before; `hard` keeps the ease and grows the interval ×1.2 (min 1, capped at 365); `again` is the old lapse (interval 0, ease 0, due today, lapses + 1).
- `gradeCard(card, grade, today)` replaces the boolean; `progress-store.gradeVocab(cardId, grade)` follows. Stored cards keep the same shape, so **existing cards migrate without loss** — an old `ease: 5` card simply continues to `ease: 6` → 90 days.
- `src/routes/review.tsx`: three buttons — Again / Hard / I know this. Only "again" re-queues the card for one more try today; `known` counts only "knew".
- `src/lib/transfer-schema.ts`: caps raised to `MAX_EASE = 8`, `MAX_INTERVAL = 365`, `DUE_DAYS_AHEAD = 370`. The envelope stays `v: 1` — old payloads still validate (Send progress works); only payloads with the new long intervals need the new app on the receiving side.
- `scripts/srs-grades.test.mjs` pins the ladder past 30 days, the three grades, lossless migration of an old card, schema acceptance of both old and new cards, and the three UI buttons.
- GLOSSARY Palavras entry mentions the three grades.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| A. Three grades on the existing ladder, caps extended (chosen) | Minimal change; old cards valid; offline | Hard's ×1.2 is a heuristic, not full SM-2 |
| B. Full SM-2 (ease factor float, fuzz) | Battle-tested | New fields/migration for little gain at this pile size |
| C. Longer fixed steps only, no hard grade | One-line change | No middle grade; AC asks for again/hard/knew |

## Consequences

- Known cards now space out to 90/180/365 days; the review pile thins out. Send progress keeps working; cross-version transfers of long-interval cards need both devices on this version (noted in the schema caps).
