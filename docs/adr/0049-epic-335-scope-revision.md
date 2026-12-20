# 0049. EPIC #335 scope revision — 20 proposed topics reduced to 10 after overlap analysis

- **Status**: Accepted
- **Date**: 2026-12-20
- **Deciders**: Andreas Gerlach with the user (plan produced via the solution-engineer skill)
- **Supersedes**: none
- **Related issues**: #335, #344

## Context

EPIC #335 ("Content expansion — +20 A2/B1 Lessons") proposed 20 new lesson topics across A2 and B1 levels, citing a content-volume gap vs competitors. The EPIC noted that the topic list was "a starting point" to be validated against the gap-review framework.

Primary-source research against the existing curriculum (`src/data/a1.ts` through `src/data/c1.ts`) revealed that the repo already has 53 lessons (not ~30 as the EPIC stated), and that the proposed topic list heavily overlaps with existing content:

- **10 of 20 proposed topics already exist as lessons.** For example, "No banco" is covered by `a2-ctt-banco`, "A escola" by `a2-escola`, "O arrendamento" by `a2-casa`, "Na farmácia" by `a2-farmacia`, "Os transportes" by `a2-comboio-carro`, "O tempo" by `a2-tempo`, "No trabalho" by `b1-trabalho-serio`, "Notícias" by `b1-noticias`, and "O ambiente" by `b1-ambiente`.
- **3 topics partially overlap.** "Com o senhorio" overlaps `a2-casa`; "Festas e tradições" overlaps `a2-tempos-livres` and `a1-parabens`; "No restaurante" partially overlaps `a1-mesa` (A1 level); "A saúde em Portugal" partially overlaps `b1-bula`.
- **7 topics are genuinely new**, all at B1 level: cultura portuguesa, viajar por Portugal, família em Portugal (B1 depth), compras e consumo, tecnologia no dia a dia, planes e sonhos, and the SNS/health-system navigation angle of "A saúde em Portugal".

Building duplicate lessons on already-covered topics would fragment the curriculum, confuse learners about which lesson to take, and dilute the Palavras spaced-repetition pool with redundant vocabulary.

## Decision

Revise the EPIC scope from 20 new lessons to 10 items: 1 new A2 lesson (`a2-restaurante`), 2 additive extensions to existing A2 lessons (`a2-casa`, `a2-tempos-livres`), and 7 new B1 lessons. Existing lessons are extended additively (new sections appended) rather than duplicated or rewritten.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| Revise to 10 genuinely-new items + extend partial overlaps (chosen) | No content duplication; clean curriculum; additive extensions preserve existing learner progress | Lower headline lesson count than the EPIC promised; requires explaining the reduction to stakeholders |
| Build all 20 as planned, treating existing lessons as "v1" and new ones as "v2" | Matches the EPIC's original number | Duplicate topics fragment the curriculum; learners confused about which lesson to take; Palavras pool diluted with redundant vocab; doubles maintenance burden |
| Build only the 7 genuinely-new B1 lessons, skip A2 entirely | Smallest possible scope | Misses the A2 restaurant gap (deepening `a1-mesa`) and the A2 extension opportunities; A2 is the largest learner population |

## Consequences

- Issue #344 implements the revised scope: 8 new lessons + 2 lesson extensions across `src/data/a2.ts` and `src/data/b1.ts`.
- The EPIC #335 is closed by #344 with the revised scope documented here.
- Existing lessons `a2-casa` and `a2-tempos-livres` gain new sections additively; their existing sections and learner progress are untouched.
- The `pt-notes.test.mjs` exact-set assertion (`NOTED_LESSONS`) must be updated in the same PR that adds `a2-restaurante`.
- Revisit when: the 10 items ship and lesson-completion metrics show whether further content expansion is needed, or when a future gap-review identifies new topics not covered by the existing 53+10 lessons.
