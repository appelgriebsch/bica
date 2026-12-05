# 0034. Ditado in Rádio: one sentence at a time, typed, device pt-PT voice only

- **Status**: Accepted (2026-12-01; proposed in #237)
- **Date**: 2026-12-01
- **Deciders**: repository owner
- **Supersedes**: none
- **Related issues**: #237. Builds on ADR 0011 (route views only — the /listen view count is the metric, no new events), ADR 0012/0013 (slow replay), D2 (device TTS only, no recorded audio) and D4 (the Glossary term Ditado) from the #237 decisions

## Context

DIPLE writing expects dictated texts and Palavras dictates single words only; with D2 removing recorded audio, a dictation mode can live only where a device pt-PT voice exists. Rádio bulletins already carry a full pt-PT script that the learner has just heard, so their sentences are the natural dictation material.

## Decision

- `src/routes/listen/$id.tsx` gains a Ditado phase between listening and the quiz: the bulletin script is split into sentences (`splitSentences` in `src/lib/utils.ts`), each played one at a time at `LISTEN_SLOW_RATE` (ADR 0013) with a replay button, typed into an input and marked with the existing `answersMatch` matcher. After the last sentence the quiz starts as before; the stored completion still records the quiz score only.
- The Ditado entry point is rendered only when the device has a pt-PT voice (`usePtVoiceStatus()`); the global `PtVoiceNotice` explains its absence. `pickPtVoice` never returns a pt-BR or bare "pt" voice, so there is no fallback.
- Without a pt-PT voice the Rádio page keeps the transcript toggle and hides the audio controls (D2): the bulletin play button and the Slower/Natural switch are not rendered, replaced by the `NO_VOICE_NOTE` line.
- `GLOSSARY.md`: the term Ditado now means this Rádio dictation step (D4); "ditado popular" stays the word for a proverb.
- `scripts/radio-ditado.test.mjs` pins: every bulletin script yields at least two sentences, each sentence self-matches `answersMatch`, and the Glossary keeps the Ditado entry.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| A. Sentences derived from the bulletin script (chosen) | No new content to author or level; the learner just heard these sentences | Long C1 bulletins give more sentences |
| B. A curated `ditado` list per bulletin | Full control over sentence difficulty | Nine new content blocks to write and level-check |
| C. Ditado as a separate route | Cleaner URL | The metric is /listen views (ADR 0011); a phase keeps one route per bulletin |

## Consequences

- Rádio now trains the ear on whole sentences offline with device TTS only; where no pt-PT voice exists the page degrades to transcript + quiz, exactly as D2 requires.
- No new analytics: /listen route views already count (ADR 0011).
