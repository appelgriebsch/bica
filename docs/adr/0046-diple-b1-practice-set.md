# 0046. DIPLE B1 practice set after Nível B1 concluído (#279)

- **Status**: Accepted (2026-12-05; proposed in #279)
- **Date**: 2026-12-05
- **Deciders**: repository owner
- **Supersedes**: none
- **Related issues**: #279, #226, #224, #256, #255. Mirrors ADR 0037/0038/0039/0040; metric under ADR 0011

## Context

CIPLE A2 practice shipped and works (#226 written, #224 oral, #256 listening). Residents often need B1 for procedures, and nothing models the DIPLE B1 exam in-app. B1 is the natural next rung after A2 on the exam ladder — the strongest wedge against CAPLE-only prep and paid rivals.

## Decision

- **Written set** — `cipleSetB1` in `src/data/ciple.ts` (level B1, 100-minute optional timer, practice label): reading part = four B1 Uma página pieces (two new: a residents'-meeting notice and a landlord message, each with a DIPLE part III style `rewrite` quiz item per #255; plus existing `read-noticia` and `read-bula`), writing part = two new B1 task items (an informal letter to a friend, a formal email to the junta de freguesia — the latter links the existing `escrita-email` writing-review Scene). Rendered by the shared `CipleSetPage` component at `/ciple/b1`, gated by `isLevelComplete(completed, "B1")`.
- **Listening set** — `cipleListeningSetB1` in `src/data/ciple-listening.ts`: six B1 announcements/dialogues, each played twice on the device pt-PT voice with the reading fallback and no-voice degradation (ADR 0039/D2 mechanics unchanged). Rendered by the shared `CipleListeningPage` at `/ciple/b1-listening`.
- **Oral** — three B1 `examPractice` Conversas Scenes (`exame-b1-identificacao`, `exame-b1-simulacao`, `exame-b1-atualidade`), examiner partner, você register, labelled "Prática, não é o exame oficial" on the card and page (ADR 0038 mechanics unchanged).
- **Refactor** — the A2 runners moved unchanged into `src/components/ciple-set-page.tsx` and `src/components/ciple-listening-page.tsx`, parameterized by the set (title, level, listeningRoute/backRoute); `/ciple` and `/ciple/listening` are thin wrappers. The A2 guard tests now read the component; all original assertions hold.
- **Practice** gains a "DIPLE B1 practice" card next to the CIPLE A2 card (locked until B1). GLOSSARY's CIPLE entry names both sets. Everything offline; timed; always labelled practice.
- Depends on the CIPLE A2 post-launch findings (#226/#224/#256) being folded in — those shipped in the Now release; this set reuses their patterns.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| Mirror the A2 set with shared runner components (chosen) | No duplicated runner logic; A2 pages stay thin; one gate/label path | Touches the A2 route files (thin wrappers) and their source-pinned tests |
| Copy the A2 routes for B1 | Zero changes to A2 files | ~400 lines of duplicated runner code — a Ponytail miss |
| One parametrized `/ciple/$level` route | Single route | Breaks the pinned `/ciple` and `/ciple/listening` URLs and links |
| New B1 reading/task content reusing existing pieces | Reading reuses real B1 pages; only 4 new pieces authored | New pt-PT wording is a human review gate (as #226/#253) |

## Consequences

- `/ciple/b1` and `/ciple/b1-listening` unlock after Nível B1 concluído; metric is route views only (ADR 0011) — no new analytics events.
- `scripts/ciple-b1.test.mjs` pins the whole B1 surface: set shape, reading pieces (B1, quiz ≥3, rewrite item on the new ones), tasks (model/checklist/label), route gates and practice label, listening set (6 items, play-twice + fallback in the shared page), oral scenes (B1, você, examPractice), Practice links. A2 guards updated only where the runner moved.
- Precache grows by route chunks only (images reused); Portuguese wording remains a human gate for the repo owner.

## Addendum 2026-12-08 (#292): match the official DEPLE format

Source: the CAPLE exam page https://caple.letras.ulisboa.pt/exame/3/deple (read 2026-12-08) — reading 30 min, writing 1 h, listening 40 min, oral 20 min per pair of candidates. Round-4 product decision Q2a.

- **Oral parts 2–3** (`src/data/scenarios.ts`): part 2 `exame-b1-simulacao` is now a professional situation (asking the supervisor for a few days off, `topic: "work"`, `/scenes/office.jpg`), matching Secção II "Simulação de situações de comunicação nos domínios profissional ou educativo". Part 3 `exame-b1-atualidade` now carries a short information sheet (Teletrabalho) in `setting` with `\n` line breaks, rendered `whitespace-pre-line` on `/speak/$id`, matching Secção III "Interação … com base numa informação fornecida antes da entrevista".
- **Timer 30 + 60**: `CipleSet` gains optional `partMinutes?: { reading: number; writing: number }`; the B1 set is `minutes: 90` with `partMinutes: { reading: 30, writing: 60 }`. The shared `SetRunner` moved the timer into its own 94px strip (labels `Reading · 30 min` / `Writing · 60 min`; A2 keeps one `Timer · 75 min`), the countdown is computed from an `endsAt` timestamp and recomputed on `visibilitychange`, the button text is the accessible name (Start/Pause/Resume/Restart timer, no `aria-pressed`), the time sits in `role="timer"` with a polite status region that speaks only at start, 5 min, 1 min, time up, pause and part change, and reading → writing goes through a "Reading done" interstitial that on B1 holds the timer at 60:00 until "Start writing" (on A2 the 75-minute timer keeps running). The timer stays optional.
- **No word-count claim for B1**: the CAPLE page gives no word count, so the "60–80 palavras" claim is gone from the two B1 task paragraphs, prompts and checklists, and `minWords`/`maxWords` are omitted there (the fields were already optional via #295; the A2 40–60 postcard claim is tracked in #295). The writing-format wording now matches the page: Parte I (a text or a letter), Parte II (a message or a postcard).
- The exam label "DIPLE part III style" is dropped from the B1 `rewrite` quiz items (in `src/data/ciple.ts` and `scripts/ciple-b1.test.mjs`); they stay plain practice.
- The oral Scenes stay at `minutes: 10`: the CAPLE 20 minutes per pair covers all three oral sections for two candidates (about 10 minutes each), and `minutes` is a practice-length estimate on the `/speak` card, not a timer.
