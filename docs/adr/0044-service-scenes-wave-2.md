# 0044. Service Scenes wave 2 — empadronamento, IMT, IRS, Segurança Social (#281)

- **Status**: Accepted (2026-12-05; proposed in #281)
- **Date**: 2026-12-05
- **Deciders**: repository owner
- **Supersedes**: none (extends ADR 0032)
- **Related issues**: #281, #173, #227. Depends on the ADR 0032 pattern; metric read under ADR 0011

## Context

Wave 1 of Service Scenes shipped two scenes (#173 marcar consulta, #227 pedir o NIF). The Resident is the core persona (D0), and residents hit public services constantly — the Next-release bet is four more scenes: empadronamento at the junta de freguesia, exchanging a driving licence at the IMT, the IRS declaração, and a Segurança Social appointment. Each follows the ADR 0032 contract: offline scripted scene on Practice under "Cenas de serviço", a 1:1 Conversas partner carrying the você register (ADR 0021), and a required `lessonId` whose vocab feeds Palavras.

## Decision

- Four new `ServiceScene` entries in `src/data/service-scenes.ts` — `service-empadronamento`, `service-imt`, `service-irs`, `service-seguranca-social` — all A2, 8 minutes, 8 lines, images reused from the existing precached set (`doorway.jpg`, `street.jpg`, `ticket.jpg`, `office.jpg`; no new image pipeline run).
- Four new A2 lessons in `src/data/a2.ts` (unit `a2-life`, orders 15–18), each the scene's `lessonId`: `a2-empadronamento`, `a2-imt`, `a2-irs`, `a2-seguranca-social`. Each has a vocab section (≥5 items + a pt×br note, so the four ids join `NOTED_LESSONS`), grammar, dialogue, culture and a 5-question quiz — words feed Palavras on completion via the existing ADR 0016 mechanism.
- Four new Conversas partners in `src/data/scenarios.ts` — `empadronamento` (home), `imt-carta` (travel), `irs-declaracao` (work), `seguranca-social` (home) — all A2, `register: "você"`, ≥3 goals, opener; each scene's `scenarioId` points at its 1:1 partner and each setting ends with "Falam de você.".
- No changes to `practice.tsx`, `scene/$id.tsx`, `getScriptedScene` or the chat core: the ADR 0032 rendering is generic and already covers the new entries. No server, config, dependency or CI change. All offline except the Conversas partner.
- GLOSSARY's Service Scenes entry lists both waves.

## Options Considered

| Option                                             | Pros                                                                                                          | Cons                                                                                                       |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Four new scenes + four new paired lessons (chosen) | AC asks for a 1:1 lesson per scene; Palavras metric is per paired lesson; keeps each scene's vocabulary tight | Largest content PR of the wave; Portuguese wording is a human review gate                                  |
| Pair all four with the existing `a2-papeis`        | No new lessons                                                                                                | One lesson cannot teach four services; contract test allows it but the AC says "each paired with a Lesson" |
| New images via `scripts/scene-regen`               | Thematic art                                                                                                  | Separate pipeline, slow; existing precached images fit (counter/street/office)                             |
| One Conversas partner for all four                 | Less chat surface                                                                                             | Breaks the 1:1 scene↔partner contract pinned by `service-scenes.test.mjs`                                  |

## Consequences

- Practice's "Cenas de serviço" grows to six scenes; `/speak` gains four A2 partners across home/travel/work. Everything works offline except the partners.
- Gate from the issue: proceed only if the ADR 0011 re-score (#283) shows resident-dominant service/CIPLE traffic. The re-score tool shipped in #284; the verdict lives in the Bica document library — this PR records the gate as pending there, not as passed.
- `scripts/service-scenes.test.mjs` gains a wave-2 contract test pinning each scene's lesson, partner, topic, register, image, line count and coverage; the existing generic contract re-validates all six scenes. `pt-notes.test.mjs` `NOTED_LESSONS` grows by the four lesson ids.
- Portuguese wording (lines, settings, openers, goals, lesson prose) remains a human gate for the repo owner, as in #173.
