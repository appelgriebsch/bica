# 0038. CIPLE oral practice as three Conversas Scenes (#224)

- **Status**: Accepted (2026-12-01; proposed in #224)
- **Date**: 2026-12-01
- **Deciders**: repository owner
- **Supersedes**: none
- **Related issues**: #224 (slice of EPIC #86). Builds on ADR 0017 (Corrections), ADR 0020 (spoken answers, on-device recognition gate), ADR 0021 (register), ADR 0022 (topics), ADR 0011 (route views only — the metric is /speak views of the three Scenes), and D1/D3 from #224

## Context

The CIPLE A2 oral has three parts — identificação, simulação, atualidade — and residents need to rehearse it. Conversas plus Corrections can mirror all three with no new AI call (D1); spoken answers already exist behind the on-device pt-PT recognition gate (ADR 0020), so typed-by-default needs no new code.

## Decision

- Three new `SpeakScenario`s at A2, examiner partner, register você: `exame-identificacao` (social), `exame-simulacao` (health, receptionist role-play), `exame-atualidade` (home, opinion on a current topic). Each carries `examPractice: true` (new optional field on `SpeakScenario`).
- The practice label "Prática, não é o exame oficial" renders as a setting line, a pill on the `/speak` card, and the `/speak/$id` kicker. The stock flow is untouched: typed composer by default, `MicButton` only with on-device pt-PT recognition, "Finish scene — see my corrections" → As tuas correções via `reviewScene` (same call, gate and caps).
- `scripts/ciple-oral.test.mjs` pins the three scenes (level, register, label, goals, images) and the label rendering. GLOSSARY Scene entry mentions the oral practice scenes.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| A. Three stock Scenes with an examPractice flag (chosen) | No server change; typed + optional mic + Corrections all existing | The exam framing lives in content, not a dedicated route |
| B. A dedicated /ciple-oral route with its own timer | Exam-shaped shell | Duplicates the Scene page; metric stays /speak views either way |
| C. New AI examiner endpoint | Tailored examiner behavior | Violates D1 (no new AI call) |

## Consequences

- Residents can rehearse all three CIPLE oral parts as labelled practice inside the existing Conversas budget; nothing changes for non-exam scenes.
