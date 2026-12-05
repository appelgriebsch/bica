# 0036. Rádio: six more exam-style bulletins (A2/B1) and a play-twice option (#253)

- **Status**: Accepted (2026-12-01; proposed in #253)
- **Date**: 2026-12-01
- **Deciders**: repository owner
- **Supersedes**: none
- **Related issues**: #253. Builds on ADR 0011 (route views only — the /listen view count is the metric), ADR 0012/0013 (replay and rates), D2 (device TTS only), and the #237 Ditado phase on the same page

## Context

Bica had 9 Rádio bulletins while CIPLE/DEPLE-style radio texts are a core exam genre and Practice Portuguese has 950+ bulletins. The ear needs more exam-style listening at A2–B1, and exam listening rules allow a second pass — the app only offered one.

## Decision

- `src/data/radio.ts` gains six bulletins, three A2 (`radio-tempo-a2` weather, `radio-noticias-a2` short news, `radio-aviso-a2` service notice) and three B1 (`radio-tempo-b1` weather front, `radio-noticias-b1` short news, `radio-cultura-b1` cultural notice) — 15 in total, each with script, translation, precached image and a quiz of at least three questions. Content is pt-PT and level-fit; no new images, so the precache set is unchanged.
- `src/routes/listen/$id.tsx` gains a **Play twice** toggle next to Slower/Natural (aria-pressed, same style). When on, `play()` speaks the bulletin twice at the chosen rate; a stop between passes cancels the second pass via a `playingRef` guard. The toggle lives inside the voice-gated controls, so without a pt-PT voice the transcript remains the only fallback, as D2 requires.
- `scripts/radio-bulletins-253.test.mjs` pins the counts per level, the weather/news coverage, bulletin completeness, and the play-twice + transcript controls.
- GLOSSARY.md: the Rádio entry mentions the play-twice option.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| A. Toggle that plays the script twice (chosen) | One control, exam-like second pass, works with Slower | Two full passes can feel long on C1 bulletins |
| B. A separate "Play again" button | Explicit replay | Two controls doing almost the same thing |
| C. New recorded audio for the bulletins | Always identical sound | Violates D2 (device TTS only) |

## Consequences

- Rádio now has 15 bulletins with A2/B1 exam-style coverage (weather, short news, notices); Progress by Level and Practice counts derive automatically (ADR 0033).
- The transcript toggle stays available in every voice state, so the text fallback never disappears.
