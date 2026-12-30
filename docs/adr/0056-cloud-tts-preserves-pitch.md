# 0056. Cloud TTS playback preserves pitch (amends ADR 0053)

- **Status**: Accepted
- **Date**: 2026-12-30
- **Deciders**: Andreas Gerlach with the user (plan produced via the support-engineer and solution-engineer skills)
- **Supersedes**: in part ADR 0053 (the `preservesPitch = false` decision and its Options Considered row)
- **Related issues**: #415, #385

## Context

User report, 2026-12-30: Online voice sounds fine in normal mode, but slow mode (the snail button) sounds very unnatural. Evidence chain: `src/components/use-speak-playback.ts` sends `SLOW_RATE = 0.5` (`src/lib/tts.ts`, value set by ADR 0013) through `speakPt()` to `speakCloud()`, and `src/lib/tts-cloud.ts:117-118` sets `audio.playbackRate = rate` with `audio.preservesPitch = false`.

MDN (`HTMLMediaElement.preservesPitch`): the property «determines whether or not the browser should adjust the pitch of the audio to compensate for changes to the playback rate»; boolean, default `true`; Baseline widely available since December 2023. Browser compatibility (BCD): Chrome/Edge 86+ (2020), Firefox 101+ (2022), Safari 17.2+ unprefixed; older Safari ignores the unprefixed property and keeps the `true` default. Without compensation, playback at rate 0.5 shifts every frequency by factor 0.5 — one octave down. Normal rates (0.86–0.96) shift pitch only ~1–2 semitones, which is why normal mode sounded acceptable and slow mode did not.

ADR 0053 chose `preservesPitch = false` to «match local TTS pitch-shift behavior per ADR 0013» and rejected `preservesPitch = true` («More natural sound») as inconsistent. That premise is false: ADR 0013 documents tempo mapping only (Windows SAPI steps, Apple AVSpeechSynthesizer, Android `setSpeechRate`); on-device TTS re-synthesizes speech at `utterance.rate` with natural pitch. There is no local pitch shift to match.

Root cause verified by `scripts/tts-cloud-pitch.test.mjs`: two tests (rates 0.5 and 0.88) assert `preservesPitch === true` and fail on the old code for exactly this reason; all 51 pre-existing TTS tests pass.

## Decision

- `src/lib/tts-cloud.ts`: `audio.preservesPitch = true` at every rate. One line; no signature, cache, or server changes — pitch preservation is a playback-time property, so the text-keyed LRU cache is unaffected.
- Keep the shared `SLOW_RATE = 0.5` for cloud slow mode: linear half-speed is about 0.57× of normal cloud playback, close to on-device slow on Apple/Android per ADR 0013. A cloud-specific gentler rate is a new decision, only if the listening check shows time-stretch artifacts.
- Update the existing pin in `scripts/tts-cloud.test.mjs` (`false` → `true`, rename the test to «with pitch preservation»); `scripts/tts-cloud-pitch.test.mjs` stays as the regression test.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| A. `preservesPitch = true` in `speakCloud` (chosen) | One line; platform feature, Baseline widely available; natural pitch at every rate; no prefix code or fallback needed (old Safari already defaults to `true`) | Time-stretch artifacts at 0.5 vary by browser engine; real-device listening check required |
| B. Server-side slow synthesis (TTS API speed parameter) | No client-side time-stretch | API support unverified; extra latency and cost; cache key must include the rate |
| C. Web Audio time-stretch worklet | Full control of the algorithm | Far more code; the platform feature already covers the job |
| D. Raise the slow rate, keep `preservesPitch = false` | Fewer semitones of shift | Still pitch-shifted and unnatural; treats the symptom, not the cause |

## Consequences

- Slow and normal cloud playback keep Gabriela's natural pitch on every Speak button, the /listen Slow toggle, and Ditado — consistent with on-device playback, which never pitch-shifts. Statement vs. question intonation stays distinguishable at slow tempo.
- Normal-mode cloud audio sounds slightly different (natural pitch instead of ~1–2 semitones down) — accepted by the user.
- Old Safari (<17.2) is unaffected: it ignored the unprefixed property and already used the `true` default, so the defect never manifested there.
- Risks accepted: time-stretch quality at 0.5 is browser-dependent (mitigated by the ADR 0013-pattern listening check on Chrome, Safari, Firefox, iOS Safari, Android Chrome); browsers mute audio below `playbackRate` 0.5 (MDN playbackRate guide), so `SLOW_RATE` must not be lowered without a new decision.
- Revisit when: the listening check shows audible artifacts at 0.5, or Mistral's TTS API gains a verified speed parameter (option B).
