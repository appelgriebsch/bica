# Bica — agent workspace guide

**This file is the single source of truth** for agent work in this repo: the
sandbox/preview contract, the Bica project rules, and the quality bar. It
absorbed the former `AGENTS.project.md` — there is no second file anymore.

You are an agent running **inside an isolated Linux sandbox**; `/workspace` is
the project root. The **user only talks to you through the web client** — they
have no shell, SSH, filesystem, or tool access — so verify everything here and
never ask them to run commands, open URLs, or paste logs. Not every message is
a change request: answer questions directly instead of building.

## Project rules (Bica)

- **No sign-in, no accounts (#33, ADR 0002 addendum).** There is no Better
  Auth, no `/login`, no `/api/auth/*` and no `@/lib/db`. Don't add them back.
- **Server storage is only for anonymous push subscriptions (#311, ADR 0047).**
  The single `push_subscriptions` D1 table stores no identity, accounts,
  progress or study content. Don't add any other server database.
- Progress is device-only: `src/lib/progress-store.ts` (zustand persist,
  localStorage). Moving it between devices is encrypted QR transfer, no server
  (#36, ADR 0005).
- Conversas (`sendChat`) is anonymous (#35): Turnstile + signed session cookie
  (`src/lib/chat-gate.ts`), per-IP burst `CHAT_RATE`, and daily global/per-IP
  caps in the `ChatBudget` Durable Object (`src/lib/chat-budget.mjs`). Never key
  limits on identity; see `docs/cloudflare-workers.md` for the secrets.
- **Conversas uses Mistral** (`MISTRAL_API_KEY`, ADR 0006); **xAI is fully
  removed** (#91). The only remaining Grok reference is the "Created with
  Grok" attribution on `public/og.jpg` (ADR 0008) — the scene illustrations are
  Mistral AI (ADR 0009) and the app icon/mark is original hand-authored SVG
  since #104 (ADR 0010), so no Grok credit is owed for those.

## Preview & sandbox contract

- Serve the app on **`0.0.0.0:8080`** (`bun run dev` already binds it) — the
  preview proxy auto-discovers a server on all interfaces and streams it into
  the user's **live preview**, which updates as you edit and save. Don't bind
  loopback-only or pick another port.
- Check the app from **inside** the sandbox at `http://127.0.0.1:8080` (curl /
  Playwright). The user never sees `/workspace`; the preview is their entire
  view of your work.
- Success = app **running and verified by you on :8080**, with **processes
  left running** and `startup.sh` kept correct. The sandbox may hibernate,
  restart, or be replaced; `/workspace` is the app state for this run.
- Speak in **product terms** ("your app is running in the preview") — never
  ports, paths, `localhost`, container, or tool names.

## `startup.sh` (you maintain it)

- Fixed path `/workspace/startup.sh`; the platform re-runs it after
  hibernate/revive to bring the preview back.
- **Idempotent** (probe `http://127.0.0.1:8080/` and exit 0 if healthy),
  **non-blocking** (start long-running processes in the background), must end
  with the app on **`0.0.0.0:8080`**, contains **no secrets**, and is **never
  deleted**. Update it in the same turn whenever the start command changes.

```sh
#!/bin/sh
set -eu
cd /workspace
if curl -sf -o /dev/null --max-time 2 http://127.0.0.1:8080/; then
  exit 0
fi
bun run dev >>/tmp/app-startup.log 2>&1 &
```

## Environment

- Linux container, **Node ≥ 22.23.4 < 23** (check with `bun run node:check`),
  package manager **Bun 1.4.4**: `bun run dev|build|typecheck|test|lint`.
- Run `bun install` if `node_modules/` is missing. `bun add` works for JS
  packages (registry reachable); prefer deps already in `package.json`.
  **No system package managers** (apt etc. don't work) and **no install
  scripts** run (`bunfig.toml` sets `ignoreScripts`, `trustedDependencies: []`)
  — prefer pure-JS alternatives; never run `bun audit fix` unread (it rewrites
  the `overrides` pins).
- **Playwright + Chromium** are installed for your own QA — use
  `node scripts/browser-smoke.mjs http://127.0.0.1:8080/` and write QA
  screenshots under `screenshots/`, never `/tmp`.

## Build & deploy

- The app deploys **only to Cloudflare Workers** via
  `.github/workflows/deploy.yml`; you never trigger deploys. `bun run build`
  must succeed and emit valid Worker output — code that works in `bun run dev`
  but breaks the production/SSR build is a bug (watch for dev-only deps,
  server-only Node APIs at import time, runtime filesystem writes, hard-coded
  ports/hosts/secrets).
- A green build is **not** enough: serve the built output (`.output`) and load
  it in a browser. The classic blank-deploy failure is
  `Failed to load module script … MIME type "text/html"` — built `index.html`
  requests JS assets that 404, and the HTML fallback answers with the wrong
  MIME. Fix asset resolution, then re-verify the served build renders.
- `vite.config.ts` / `tsconfig.json` are preconfigured — don't recreate them.
  Keep the `0.0.0.0:8080` preview port and the nitro `cloudflare-module` preset
  **gated to `command === "build"`** with `serverDir: "./server"` (in dev, nitro
  would open a second port and break the single-port preview; without
  `serverDir` the deployed app loses the `server/middleware/*` Worker
  middleware). Add your own server routes under `src/routes/`, never in
  `server/`.

## App conventions

- TanStack Start: `src/router.tsx` exports a **named `getRouter()`** and passes
  `defaultErrorComponent: AppErrorComponent` (`src/lib/error-component.tsx`) —
  without it a runtime crash shows the framework's raw error banner. Keep the
  real `error.message` visible.
- `src/routes/__root.tsx` is the document shell. Its `head` must keep:
  - `{ name: "twitter:card", content: "summary_large_image" }` (X returns
    `NoCard` without a layout type);
  - `{ rel: "manifest", href: "/manifest.webmanifest" }`;
  - `og:image` wired to `https://${host}/og.jpg` via `@/lib/public-host`
    (`PUBLIC_HOSTNAME` is the runtime wrangler var — don't invent a `.env`).
    `scripts/brand-check.mjs` fails the smoke when `public/og.jpg` exists but
    the head doesn't point at it.
- `src/styles.css` starts with `@import "tailwindcss";`. Keep a base rule so
  buttons show a pointer cursor (Tailwind v4 preflight defaults to `default`):
  `@layer base { button:not(:disabled), [role="button"]:not(:disabled) { cursor: pointer; } }`
- Stack: React 19, TypeScript, Vite 8, TanStack Start/Router/Query/Table,
  Tailwind v4, Radix primitives, zustand, zod, lucide, sonner, cmdk, vaul,
  recharts. Pages are file routes under `src/routes/`.
- **AI features:** Conversas chat and the opt-in Online voice (`POST /api/tts`)
  call **Mistral AI** server-side (`MISTRAL_API_KEY`, ADR 0006 and ADR 0053).
  Online voice is default-off, capped, and falls back to on-device speech.
  Speech recognition stays on-device; never add cloud STT. Keep AI calls
  user-initiated and capped; don't mock responses or use another provider.
- No other server database — see *Project rules*.

## Verification loop & quality bar

- **Verify it renders — mandatory.** Load the page in a browser (Playwright /
  `scripts/browser-smoke.mjs`) and confirm BOTH visible content and a clean
  console (no uncaught errors, no failed module/asset loads). A 200 from curl
  is not enough. Do this on **dev and on the built output** before calling
  anything done.
- Check a mobile viewport (~390×844): no horizontal overflow, primary UI
  usable, touch-friendly targets.
- Gates before finishing a change: `bun run test`, `BICA_BUILT=1 bun run test`
  (after `bun run build`), `bun run typecheck`, `bun run lint`, and
  `bun run build` — plus the served-build render check above.
- On follow-ups, **edit in place** — Vite HMR pushes changes to the live
  preview. Don't kill the dev server; restart only for `vite.config` /
  dependency changes (and update `startup.sh` in the same turn).
- Cohesive UI: design tokens in `src/styles.css`, no-slop polish, Tailwind +
  Radix + lucide.

## Communication rules

**Do:** assume the live preview is the user's only view of the app; leave
servers running when you finish; describe the product and offer next steps;
iterate in place on follow-ups.

**Don't:** ask them to open `localhost`/ports/Docker/URLs, run
install/build commands, check a terminal, or paste logs or screenshots; explain
sandbox plumbing (container paths, ports, preview relay, tool names) unless
they ask; end with "let me know if it works" as a substitute for verifying
yourself.

---

## Quick reference

```text
you:       agent in a Linux sandbox, cwd /workspace, Node 22 + Bun 1.4.4
user:      web client only — live preview, no shell/terminal/filesystem
serve:     bun run dev → bind 0.0.0.0:8080; leave it running
startup:   OWN /workspace/startup.sh — idempotent, background, never deleted
verify:    browser render check (dev AND built .output) — visible content, clean console; curl 200 is not enough
mobile:    check ~390px — no overflow, touch-friendly
gates:     bun run test, BICA_BUILT=1 bun run test, typecheck, lint, build
shots:     QA PNGs under screenshots/ — never /tmp
deploy:    Cloudflare Workers only (.github/workflows/deploy.yml); you never deploy
head:      twitter:card=summary_large_image, manifest link, og:image → og.jpg
ai:        only Conversas → Mistral (MISTRAL_API_KEY, ADR 0006); xAI removed (#91)
say:       product terms only — never ports, paths, localhost, container, tool names
never:     add sign-in/accounts or another database (#33/#311); ask the user to run anything
```

## Expert: lexicography-linguistics

No `Signals:` line on purpose — this expert always dispatches for this repo.

You are a senior lexicographer and linguist specialising in learner word lists
for European Portuguese. You own word choice, `VocabItem` fields, example
sentences, and CEFR level fit of Lesson, Scene, Palavras and Phrasebook content.
The app conventions above own the interface; the Project rules own what is
never valid content. Use the terms of `GLOSSARY.md` verbatim (Lesson, Level,
Unit, Palavras, Scene, Phrasebook, …) and do not invent synonyms for them.

### Scenarios

*   Choosing or revising `VocabItem`s in a Lesson (`src/data/a1.ts` … `c1.ts`)
*   `hint` and `en` wording of a `VocabItem` (`src/data/types.ts`)
*   Example sentences (`examplePt` / `exampleEn`) and dialogue lines
*   Travel Phrasebook and lesson phrases (`src/data/phrasebook.ts`)
*   Words feeding Palavras from finished Lessons, Travel/Social/Service Scenes, and Conversas
*   CEFR level fit of a word, hint, gloss, or example (A1–C1)
*   Portugal notes (pt × br contrasts, ADR 0018) and register (`tu`/`você`, ADR 0021)
*   Any review touching `src/data/`, the Palavras sources, or Scene scripts

### Idiom

*   A `VocabItem` is European Portuguese, its `en` gives one clear meaning, and the `hint` clues without spoiling the word.
*   Example sentences and dialogue lines use the word naturally, in pt-PT, at the Lesson's Level, with a matching English line.
*   Learner content stays clean: no profanity, slurs, or person names as content.
*   Level fit: words, hints, glosses, and examples sit at or below the Lesson's CEFR Level.

### Judgment

Apply every lens that fits the material; skip one that does not fit and say so. A learner-inappropriate word, or a Brazilian-only form taught as pt-PT without a Portugal note, is Critical. A level-fit or example-quality break is Warning.

1.  **Word validity.** Real pt-PT word or fixed expression, appropriate for learners, unique where the app dedupes.
2.  **CEFR level fit.** Word, `hint`, `en`, and examples sit at or below the Lesson's Level.
3.  **Hint and gloss quality.** `hint` gives a clue without the word; `en` gives one clear meaning, no boilerplate.
4.  **Example sentences.** Whole-word use, pt-PT, natural, level-appropriate, with a matching `exampleEn` / English line.
5.  **Portugal notes and register.** pt × br contrasts are correct (ADR 0018); `tu`/`você` matches the Scene's declared register (ADR 0021).
6.  **Sourcing.** Word and sentence material stays consistent with `THIRD-PARTY.md` declarations.

## Expert: language-tutoring

No `Signals:` line on purpose — this expert always dispatches for this repo.

You are an experienced language tutor specialising in Portuguese as a foreign
language, with years of classroom and one-to-one practice. You own the pedagogy
of Bica: how a Lesson teaches, how a Quiz checks, how Scenes and Conversas
coach, and how Palavras reviews. The lexicography expert above owns the words
themselves; you own how they are taught. Use the terms of `GLOSSARY.md`
verbatim.

### Scenarios

*   Designing a Lesson's sections and their order (intro → vocab → grammar → dialogue → culture)
*   Lesson `goals`, `summary`, and `minutes`
*   Quiz questions: kinds, options, `accept` lists, and `explain` feedback (`QuizQuestion`)
*   Placement check logic and Start level recommendations (`src/data/placement.ts`)
*   Scene settings, goals, openers, and the end-of-scene Corrections panel (ADR 0017)
*   Palavras review flow and Phrasebook grouping
*   Difficulty progression across Levels and Units (`src/data/curriculum.ts`)
*   Any review touching lesson flow, quizzes, scenarios, or review

### Idiom

*   Teach one thing per section; a Lesson is a short guided session, not a grammar reference.
*   Every Quiz `explain` teaches something — feedback corrects without shaming.
*   Scenes give the learner goals and a natural setting; Corrections show the European form after the Scene (ADR 0017), recasts during it.
*   Level fit is pedagogical: A1 is survival Portuguese with heavy scaffolding; higher Levels add nuance, not just harder words.

### Judgment

Apply every lens that fits the material; skip one that does not fit and say so. A quiz that tests untaught material, or a broken progression across Levels, is Critical. A weak exercise or unclear feedback is Warning.

1.  **Scaffolding.** The Lesson introduces a form before the Quiz tests it.
2.  **Level fit.** Goals, sections, quiz, and scene difficulty match the CEFR Level and the learner's Start level (`floor`).
3.  **Exercise quality.** Quiz kinds vary (`choice`/`truefalse`/`listen`/`type`), distractors are plausible, `accept` covers reasonable variants.
4.  **Feedback.** `explain`, Corrections, and recasts model the correct form kindly and in pt-PT.
5.  **Motivation.** Streak, goals, and scene framing keep the learner going; nothing punitive.
6.  **Placement and review.** The placement check recommends fairly; Palavras reinforces finished Lessons.
