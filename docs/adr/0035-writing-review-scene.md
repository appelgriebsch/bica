# 0035. Writing review as a Conversas Scene (#228)

- **Status**: Accepted (2026-12-01; proposed in #228)
- **Date**: 2026-12-01
- **Deciders**: repository owner
- **Supersedes**: none
- **Related issues**: #228 (slice of #86, "F2 for written-answer feedback"). Builds on ADR 0017 (Corrections), ADR 0021 (register), ADR 0022 (topics), ADR 0011 (route views only — the metric is /speak views of the Scene), and the D1 decision from #228

## Context

CIPLE-style writing practice (Uma página `task` items, #178) is self-check only: prompt, model answer, checklist, all offline. CIPLE Ready and Aprender give AI feedback on written answers. D1 settles the route: writing and oral feedback run as Conversas Scenes — no new AI call, AGENTS.md unchanged.

## Decision

- Two new `SpeakScenario`s in `src/data/scenarios.ts`: `escrita-mensagem` (A2, topic home, register você) and `escrita-email` (B1, topic work, register você). The goal of each is reviewing one written message: the learner pastes or writes one short message; the partner answers in character; "Finish scene — see my corrections" sends the transcript to the existing `reviewScene`, so the feedback lands in **As tuas correções** through the same Mistral call, Turnstile gate, burst and daily caps as every other Scene (D1, ADR 0017). No server code changes.
- `ReadingTask` gains an optional `scenarioId` (`src/data/types.ts`); `read-tarefa-mensagem` sets it to `escrita-mensagem`, and the task block on `/read/$id` renders an online-gated link to `/speak/$id`. It is a link only — nothing is sent until the learner opens the Scene and sends a line.
- `scripts/writing-review.test.mjs` pins: the A2/B1 scenes exist with valid topic and você register, every task `scenarioId` resolves to a real Scene, the A2 task links to the A2 scene, and the reading page never calls a chat server function.
- GLOSSARY.md: the Scene and Uma página entries mention the writing-review Scenes.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| A. Stock Scene + existing reviewScene (chosen) | Zero server changes; corrections reuse the ADR 0017 path, gate and caps (D1) | The learner must press "Finish scene" to see feedback |
| B. Partner returns corrections in its reply | Feedback feels immediate | A second prompt path; feedback would not land in As tuas correções (breaks AC2) |
| C. New writing-review AI endpoint | Tailored prompt | Violates D1 (no new AI call) and doubles the cap surface |

## Consequences

- Written answers get AI feedback inside the existing Conversas budget; Uma página tasks can hand off to a live review Scene with one link, and nothing leaves the device until the learner opens it.
- Metric needs no new events: /speak route views of the Scene (ADR 0011).
