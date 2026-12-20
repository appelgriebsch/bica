# 0051. C2 level addition — extend the CEFR spectrum beyond C1 (#364)

- **Status**: Accepted
- **Date**: 2026-12-20
- **Deciders**: Andreas Gerlach with the user (plan produced via the solution-engineer skill)
- **Supersedes**: none
- **Related issues**: #338 (original), #364 (planning issue)

## Context

The Path currently ends at C1. C2 (mastery) is the final CEFR level. The original issue #338 proposed a large content undertaking with a RICE score of 50 — the lowest of all roadmap items — citing very small audience, high content creation effort, and potential conflict with #88 ("More C1 Lessons," marked out-of-scope).

Primary-source research against the existing curriculum revealed:

- **C1 is thin**: 3 lessons (vs 15–22 for A1/A2/B1), 1 rádio bulletin (vs 5–8), 1 reading (vs 2–8), 4 grammar drills (vs 6–8). The #88 out-of-scope note may need revision.
- **The pattern is well-established**: each CEFR level has its own data file (`a1.ts` through `c1.ts`), aggregated in `curriculum.ts`. Adding C2 is additive, not architectural.
- **TypeScript exhaustiveness** catches any missed `CefrLevel` cases at compile time.

The solution-engineer skill was applied. The user confirmed: proceed with a minimal viable C2 matching C1's depth, skip Conversas scenarios and placement check for this pass, and record this ADR.

## Decision

Add C2 as the sixth CEFR level with content matching C1's depth as the baseline: 3–5 lessons, 3–4 grammar drills, 1–2 rádio bulletins, 1–2 reading pieces, and 1 verb desk. This completes the CEFR spectrum A1–C2. C2 Conversas scenarios and placement check questions are explicitly deferred to follow-up issues.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| **Minimal viable C2 matching C1 depth (chosen)** | Proportionate effort; consistent with existing curriculum; completes the spectrum; fits one ticket | C1 itself is thin — adding C2 may highlight the gap; small audience |
| Full C2 content (matching B1 depth: 16+ lessons, 8+ rádio, 8+ readings) | Comprehensive C2 offering | Very high effort for very small audience; RICE score doesn't justify; contradicts "minimal viable" directive |
| Defer/reject C2 entirely | Effort redirected to A2/B1 content for the masses | CEFR spectrum remains incomplete; signaling value lost; #338 stays open indefinitely |
| Add C2 but also fill C1 gaps first | Addresses C1 thinness; more balanced curriculum | Doubles scope; delays C2; #88 conflict unresolved |

## Consequences

- `CefrLevel` type extends from 5 to 6 values. TypeScript exhaustiveness checking catches any missed cases.
- `cefrRank`, `levels`, and `units` in `curriculum.ts` gain C2 entries. `progressByLevel` and the Path page include C2 automatically (they map over `levels`).
- New file `src/data/c2.ts` with 3–5 lessons. Additions to `grammar.ts`, `radio.ts`, `reading.ts`, `verbs.ts`.
- UI strings in `path.tsx`, `__root.tsx`, `grammar/index.tsx` updated from "A1 through C1" to "A1 through C2".
- `GLOSSARY.md` Level term updated from A1–C1 to A1–C2.
- All C2 content must pass repo-defined expert review (lexicography-linguistics, language-tutoring) before merge.
- **C1 thinness flagged**: C1 has 3 lessons vs B1's 16. The #88 out-of-scope note may need revision in a separate discussion.
- **Small audience accepted**: C2 is a signaling/ambition feature. Very few learners will reach it. This is a deliberate product decision.
- Revisit when: C2 content ships and completion metrics show whether further investment is warranted, or when the C1 thinness question is resolved.
