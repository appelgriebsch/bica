# 0051. DEPLE C1 practice set after Nível C1 concluído (#336)

- **Status**: Accepted (2026-12-20; proposed in #336)
- **Date**: 2026-12-20
- **Deciders**: repository owner
- **Supersedes**: none
- **Related issues**: #336, #279, #226, #224, #256, #255. Mirrors ADR 0037/0038/0039/0040/0046; metric under ADR 0011

## Context

CIPLE A2 practice shipped and works (#226 written, #224 oral, #256 listening). DEPLE B1 followed (#279, ADR 0046). C1 is the next step in the exam ladder — required for some professional and academic purposes in Portugal. Nothing models the DEPLE C1 exam in-app. C1 completes the exam ladder (A2→B1→C1) and differentiates Bica from CIPLE Ready (A2 only) and most competitors (no exam prep at all).

## Decision

- **Written set** — `cipleSetC1` in `src/data/ciple.ts` (level C1, 130-minute optional timer split 40 min reading + 90 min writing, practice label): reading part = four C1 Uma página pieces (two new: a condominium assembly notice and a city council letter, each with a `rewrite` quiz item per #255; plus the existing `read-cronica-electrico` and a new `read-cronica-mercado-c1` column), writing part = two new C1 task items (an opinion text on teleworking regulation, a formal complaint to the water company). Rendered by the shared `CipleSetPage` component at `/ciple/c1`, gated by `isLevelComplete(completed, "C1")`.
- **Listening set** — `cipleListeningSetC1` in `src/data/ciple-listening.ts`: six C1 announcements/dialogues (economic briefing, radio interview, transport update, health centre, cultural programme, environmental report), each played twice on the device pt-PT voice with the reading fallback and no-voice degradation (ADR 0039/D2 mechanics unchanged). Rendered by the shared `CipleListeningPage` at `/ciple/c1-listening`.
- **Oral** — three C1 `examPractice` Conversas Scenes (`exame-c1-identificacao`, `exame-c1-simulacao`, `exame-c1-atualidade`), examiner partner, você register, labelled "Prática, não é o exame oficial" on the card and page (ADR 0038 mechanics unchanged). Part 2 is a professional situation (raising a colleague's delays with the department head); part 3 puts an information sheet (population ageing) into `setting`, rendered with `whitespace-pre-line` on `/speak/$id`.
- **Practice** gains a "DEPLE C1 practice" card next to the CIPLE A2 and DEPLE B1 cards (locked until C1). GLOSSARY's CIPLE entry names all three sets. Everything offline; timed; always labelled practice.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| Mirror the B1 set with shared runner components (chosen) | No duplicated runner logic; A2/B1 pages stay thin; one gate/label path | None — the shared components already parameterize by set |
| Copy the B1 routes for C1 | Zero changes to B1 files | ~400 lines of duplicated runner code — a Ponytail miss |
| One parametrized `/ciple/$level` route | Single route | Breaks the pinned `/ciple`, `/ciple/b1` and `/ciple/listening` URLs and links |
| New C1 reading/task content reusing existing pieces | Reading reuses the existing C1 crónica; only 3 new pieces + 2 tasks authored | New pt-PT wording is a human review gate (as #226/#253/#279) |

## Consequences

- `/ciple/c1` and `/ciple/c1-listening` unlock after Nível C1 concluído; metric is route views only (ADR 0011) — no new analytics events.
- `scripts/ciple-c1.test.mjs` pins the whole C1 surface: set shape, reading pieces (C1, quiz ≥3), tasks (model/checklist/label), route gates and practice label, listening set (6 items, play-twice + fallback in the shared page), oral scenes (C1, você, examPractice), Practice links, GLOSSARY and ADR presence.
- Precache grows by route chunks only (images reused); Portuguese wording remains a human gate for the repo owner.
