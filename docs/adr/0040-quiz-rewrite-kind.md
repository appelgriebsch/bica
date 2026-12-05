# 0040. Quiz kind "rewrite": sentence rewriting from a given opening (#255)

- **Status**: Accepted (2026-12-01; proposed in #255)
- **Date**: 2026-12-01
- **Deciders**: repository owner
- **Supersedes**: none
- **Related issues**: #255. Builds on ADR 0011 (route views only — the metric is /grammar views)

## Context

Part III of the DIPLE writing paper is sentence rewriting: the learner rewrites a sentence starting from a given opening. The Quiz had choice/truefalse/listen/type but no rewrite kind.

## Decision

- `QuizQuestion.kind` gains `"rewrite"` with an optional `startWith` field — the given pt-PT opening the answer must begin with (`src/data/types.ts`).
- `QuizBlock` treats rewrite exactly like a typed answer (`isTyped`), checked with the existing `answersMatch` against `accept`, and additionally renders a "Start with: …" line above the input showing the opening (`src/components/quiz-block.tsx`).
- Two B2 drills use it: `gram-b2-se-tivesse` (rewrite into se + imperfeito do conjuntivo + condicional) and `gram-b2-condicional-composto` (rewrite into the full past-counterfactual pair), appended as q9 in each.
- `scripts/quiz-rewrite.test.mjs` pins: ≥2 B2 drills use rewrite, every rewrite has `startWith` + `accept` whose entries start with the opening and self-match, and QuizBlock renders the kind. GLOSSARY Quiz entry mentions the kind.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| A. New kind on the existing Quiz, matcher unchanged (chosen) | Smallest change; DIPLE-shaped; reuses answersMatch normalization | None material |
| B. Prefix-strict matching (answer must start with opening) | Enforces the opening | answersMatch already normalizes; the opening is shown and accept entries start with it — strictness adds code for little gain |
| C. AI-scored rewriting | Flexible | Violates the no-new-AI-call rule for quizzes; not needed |

## Consequences

- Grammar drills can now rehearse the DIPLE rewrite format offline; any Lesson/Rádio/Uma página quiz can use the kind too.
