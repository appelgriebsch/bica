# 0037. CIPLE A2 practice set: timed, offline, unlocked after Level A2 (#226)

- **Status**: Accepted (2026-12-01; proposed in #226)
- **Date**: 2026-12-01
- **Deciders**: repository owner
- **Supersedes**: none
- **Related issues**: #226 (slice of EPIC #86). Builds on ADR 0011 (route views only — the set route view is the metric), ADR 0033 (unlock derives from stored completions), #178 (the `task` kind) and #228 (writing review handoff)

## Context

The CIPLE reading + writing paper is 45% of the exam and bica already has the parts: notices and short texts (Uma página), the `task` kind with model answer and self-check, and the Quiz. What is missing is one exam-shaped, timed, offline set that unlocks after Level A2 and tells the learner which part is weaker.

## Decision

- `src/data/ciple.ts` defines the set `ciple-a2`: reading = two notices + two short texts (`read-talho`, `read-aviso-horario`, `read-mensagem`, `read-aviso-evento`), writing = two `task` items (`read-tarefa-mensagem`, plus the new A2 `read-tarefa-postal`, an informal 40–60-word postcard). Practice label "Prática, não é o exame oficial" everywhere it appears.
- New route `/ciple` (`src/routes/ciple.tsx`): locked until `isLevelComplete(completed, "A2")` (derived, nothing new stored); optional 75-minute countdown timer; reading items run their own quizzes through the existing `QuizBlock`; writing items reuse the exported `TaskBlock` (now with an optional `onCheckedChange` progress callback); the result compares the reading score with the writing self-check and names the weaker part, linking back to Uma página on Practice.
- Practice gains a "Practice set" card linking to `/ciple`, showing locked/unlocked.
- Fully offline; no AI call (D1); the writing tasks can still hand off to the #228 review Scene from their own page.
- `scripts/ciple-set.test.mjs` pins the composition, the A2 gate (including that the gate really locks), the practice label and the Practice link. GLOSSARY "CIPLE A2 practice" now points at the tree.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| A. Compose the set from existing Uma página pieces (chosen) | No duplicate content; quizzes and tasks already level-checked | The set depends on those pieces staying A2 |
| B. Author new exam-only texts for the set | Fully exam-shaped | Duplicated content to maintain |
| C. Score writing automatically | Objective result | Needs an AI call — violates D1; self-check + weaker-part heuristic stands |

## Consequences

- Residents get an exam-shaped, timed, offline reading+writing rehearsal after A2; the result points at the weaker part.
- Unlock state and Progress by Level stay derived from stored completions (ADR 0033); no new storage.
