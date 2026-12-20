# 0051. CEFR spectrum completion — C1/B2 expansion precedes C2 addition (#364, #367)

- **Status**: Accepted (revised 2026-12-20)
- **Date**: 2026-12-20
- **Deciders**: Andreas Gerlach with the user (plan produced via the solution-engineer skill)
- **Supersedes**: none
- **Related issues**: #338 (original C2), #364 (C2 planning), #367 (EPIC: C1+B2 expansion), #88 (reversed out-of-scope)

## Context

The Path currently ends at C1. C2 (mastery) is the final CEFR level. The original issue #338 proposed adding C2 with a RICE score of 50 — the lowest of all roadmap items.

Primary-source research against the existing curriculum revealed:

- **C1 is the thinnest level**: 3 lessons (vs 15–22 for A1/A2/B1), 1 rádio bulletin (vs 5–8), 1 reading (vs 2–8), 1 unit. B2 is also thin: 5 lessons, 2 readings, 1 unit.
- **#88 ("More C1 Lessons") was closed as out-of-scope** on the grounds that learners rarely reach C1. Gap analysis during C2 planning showed this reasoning was flawed — a level this thin undermines the CEFR spectrum regardless of audience size.
- **The pattern is well-established**: each CEFR level has its own data file, aggregated in `curriculum.ts`. All changes are additive.

The solution-engineer skill was applied twice. First for C2 planning (#364), then for C1/B2 gap analysis (#367). The user confirmed: C1 and B2 expansion happens **before** C2. The #88 out-of-scope decision is reversed.

## Decision

Complete the CEFR spectrum in three phases:

1. **Phase 1 — C1 expansion** (EPIC #367, sub-tickets #368–#371): Bring C1 from 3 to 8 lessons, 4 to 6 grammar drills, 1 to 3 rádio bulletins, 1 to 3 reading pieces, 1 to 2 units, 2 to 3 scenarios. This reverses #88.
2. **Phase 2 — B2 expansion** (EPIC #367, sub-tickets #372–#375): Bring B2 from 5 to 10 lessons, 7 to 8 grammar drills, 5 to 6 rádio bulletins, 2 to 5 reading pieces, 1 to 2 units, 4 to 6 scenarios.
3. **Phase 3 — C2 addition** (issue #364): Add C2 as the sixth CEFR level with content matching the newly-expanded C1 depth. `CefrLevel` type extends from 5 to 6 values.

C2 Conversas scenarios and placement check questions are deferred to follow-up issues.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| **C1/B2 first, then C2 (chosen)** | Fills glaring gaps before extending; balanced curriculum; reverses flawed #88 decision | Delays C2; larger total scope |
| C2 first, then C1/B2 | Completes spectrum quickly; signaling value early | C1 thinness undermines C2 credibility; #88 conflict unresolved |
| C2 only, skip C1/B2 | Smallest scope; fastest to market | C1 remains embarrassingly thin; #88 reversal never happens |
| Reject C2 entirely | Effort redirected to A2/B1 | CEFR spectrum incomplete; signaling value lost |

## Consequences

- **Phase 1 (C1)**: `src/data/c1.ts` gains 5 lessons. `grammar.ts`, `radio.ts`, `reading.ts`, `scenarios.ts`, `curriculum.ts` gain C1 entries. No type changes.
- **Phase 2 (B2)**: `src/data/b2.ts` gains 5 lessons. Same supporting files gain B2 entries. No type changes.
- **Phase 3 (C2)**: `CefrLevel` type extends to include `"C2"`. `cefrRank`, `levels`, `units` gain C2 entries. New file `src/data/c2.ts`. UI strings updated from "A1 through C1" to "A1 through C2".
- `progressByLevel` and the Path page include new content automatically (they map over existing arrays).
- `GLOSSARY.md` content counts and Level term updated at each phase.
- All new content must pass repo-defined expert review (lexicography-linguistics, language-tutoring) before merge.
- **#88 reversed**: The out-of-scope closure is overturned. A comment on #88 explains the reversal. The issue remains closed; work is tracked in #367.
- **Small audience accepted**: B2/C1/C2 learners are a small fraction. This is a quality/depth investment, not a reach play.
- Revisit when: All three phases ship and completion metrics show whether further investment is warranted.
