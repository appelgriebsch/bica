# 0045. Rádio volume at B1–B2 with Ditado on the new bulletins (#282)

- **Status**: Accepted (2026-12-05; proposed in #282)
- **Date**: 2026-12-05
- **Deciders**: repository owner
- **Supersedes**: none
- **Related issues**: #282, #253, #237. Extends ADR 0036 (play-twice) and ADR 0034 (Ditado); metric under ADR 0011

## Context

Listening volume trails the main pt-PT rival (Practice Portuguese ships 126 podcast episodes). Bica's Rádio has exam-style A2/B1 bulletins (#253) but thin B1–B2 depth. The fix is cheap, offline, S-sized content: more bulletins, and Ditado on them — which needs no new content, because ADR 0034 derives Ditado sentences from each bulletin's own script.

## Decision

- Six new exam-style bulletins in `src/data/radio.ts`, following the #253 pattern (station, title/titlePt, kicker, pt-PT `script`, full English `translation`, precached image, 4-question quiz with `explain`, mixed kinds):
  - B1: `radio-condominio-b1` (building works), `radio-greve-b1` (metro strike), `radio-saude-b1` (flu campaign)
  - B2: `radio-economia-b2` (inflation), `radio-incendios-b2` (wildfire prevention), `radio-justica-b2` (court backlog)
- Play-once/twice and the always-available transcript are route features (ADR 0036) — no route change; Ditado on each new bulletin comes from the existing script-splitting (ADR 0034), still hidden without a device pt-PT voice, never pt-BR. AC2 holds by construction and is pinned by test.
- Works offline after first load: bulletins are static data in the precached bundle; images reused from `public/scenes/` (stairwell, tram, centro-saude, market, miradouro, books) — no precache change.
- GLOSSARY's Rádio entry names both waves. `scripts/radio-bulletins-282.test.mjs` pins the six ids, levels, completeness, topic coverage and Ditado sentences; `radio-bulletins-253.test.mjs` count pins updated (21 total: 2 A1, 5 A2, 8 B1, 5 B2, 1 C1); `radio-ditado.test.mjs` already iterates all bulletins.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| Six data-only bulletins, Ditado derived from scripts (chosen) | No route/lib change; Ditado AC free; offline; smallest diff | B2 scripts are authored, so wording is a human review gate |
| Curated `ditado` list per bulletin | Controlled difficulty | Rejected in ADR 0034 already — scripts are the material |
| Recorded audio per bulletin | Same voice everywhere | Violates D2 (device TTS only); file size in the SW precache |
| Podcast-style long episodes | Matches rival volume | Not exam-style; large precache; out of S scope |

## Consequences

- Rádio grows to 21 bulletins; `/listen` plays per Level and Ditado completion are read as route views under ADR 0011 — no new analytics events.
- The #253 count test and the new #282 guard pin the shape; any future wave updates both, per repo convention.
- Portuguese wording of the six scripts is a human gate for the repo owner (as with #253/#173).
