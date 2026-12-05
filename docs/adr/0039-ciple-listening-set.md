# 0039. CIPLE A2 listening practice set: device voice, played twice, reading fallback (#256)

- **Status**: Accepted (2026-12-01; proposed in #256)
- **Date**: 2026-12-01
- **Deciders**: repository owner
- **Supersedes**: none
- **Related issues**: #256 (slice of EPIC #86). Builds on ADR 0011 (route views only), ADR 0013 (rates), D2 (device TTS only), ADR 0033 (unlock derives from completions), and the #253 play-twice pattern on /listen

## Context

Listening is 30% of the CIPLE, and the written/oral slices of #86 left it out. CIPLE listening items are announcements and short dialogues heard twice — exactly what the device voice can do under D2.

## Decision

- `src/data/ciple-listening.ts` defines `ciple-a2-listening`: six items (announcements + short dialogues, pt-PT, A2), each with text, translation and one choice question.
- New route `/ciple/listening`: locked until Level A2 is complete (same derived gate as `/ciple`); each item plays **twice** at `LISTEN_NATURAL_RATE` via `speakPt` (stop between passes cancels the second, same `playingRef` guard as #253), then its question; a result screen scores and links back to Rádio. Labelled "Prática, não é o exame oficial".
- Without a pt-PT voice (`usePtVoiceStatus() === "none"`) the audio controls are not rendered, the page says it is a reading set instead, and the texts, translations and questions stay (D2).
- `/ciple` links to the listening set from its locked and result cards. `scripts/ciple-listening.test.mjs` pins the item count/shape, the twice-play, the A2 gate, the no-voice fallback and the label.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| A. Dedicated set route reusing speakPt twice per item (chosen) | Exam-shaped, offline, D2-compliant | New route, but small and pattern-matched to /listen |
| B. Reuse /listen bulletins as the listening set | Zero new route | Bulletins are longer than CIPLE items; AC asks for the CIPLE format |
| C. Recorded audio for exact exam cadence | Identical every time | Violates D2 (device TTS only) |

## Consequences

- The EPIC's four skills are now all covered after Level A2: writing (#228 review Scene + #226 set), reading/writing set (#226), oral (#224), listening (#256).
- No new storage, no new AI call, no new analytics events.
