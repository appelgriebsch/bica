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

## Addendum 2026-12-08: DEPLE format from the CAPLE page (#292)

Source: the official CAPLE DEPLE page, <https://caple.letras.ulisboa.pt/exame/3/deple> (read 2026-12-08): reading 30 min, writing 1 h, listening 40 min, oral 20 min per pair; oral Secção II is a role play in a professional or educational domain, Secção III gives the candidates an information sheet beforehand; writing is Parte I (a text or a letter) and Parte II (a message or a postcard), with no word count.

- **Timer 30 + 60** — `CipleSet` gains optional `partMinutes?: { reading: number; writing: number }`; the B1 set is `partMinutes: { reading: 30, writing: 60 }`, `minutes: 90`. The shared runner shows the timer in its own 94px strip labelled `Reading · 30 min` / `Writing · 60 min` (A2: `Timer · 75 min`), computed from an `endsAt` timestamp (recomputed on `visibilitychange`), with the "Reading done" interstitial between the parts: on B1 it holds the timer at 60:00 until "Start writing"; on A2 it does not reset or hold the single 75-minute timer.
- **Oral scenes match Secções II/III** — `exame-b1-simulacao` is now a professional situation (asking the supervisor for a few days off, topic `work`, `/scenes/office.jpg`); `exame-b1-atualidade` puts a short information sheet (teletrabalho) into `setting`, rendered with `whitespace-pre-line` on `/speak/$id`. The three oral scenes stay at `minutes: 10`: the CAPLE 20 minutes per pair covers all three oral sections for two candidates (about 10 minutes each), and `minutes` is a practice-length estimate on the `/speak` card, not a timer.
- **No word-count claim for B1** — the unsourced "60–80 palavras" is gone from the B1 task paragraphs, prompts and checklists; `minWords`/`maxWords` are omitted on both B1 tasks (already optional since #295), and the word counter shows only the count. The writing-format text now matches the page: Parte I (text or letter) and Parte II (message or postcard).
- The B1 `rewrite` quiz items stay as plain practice; the exam label "DIPLE part III style" is dropped from the code comments and tests.
