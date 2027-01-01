# Glossary

Product words for Bica. Each line is the meaning, then where the tree uses it.

The last eight names are confirmed. Where a name has no screen yet, `Seen in` says so. Feature ids from the roadmap are not file paths.

## Today

Home tab. It offers the next lesson and any Palavras that are due.

Seen in: `src/components/app-shell.tsx` (nav label), `src/routes/index.tsx`

## Continue card

A one-tap resume card at the top of Today (#333). It appears when the learner was mid-item — a Lesson, Scene, Rádio bulletin, reading page, or Palavras review — and the item is unfinished and not the already-suggested next lesson. The card shows the content type icon, the title, and a link straight back into the item. It dismisses after 7 days of inactivity on that item. The `lastActive` field in progress-store (`{ type, id, timestamp }`) tracks the last opened, unfinished item, set on mount by each content route and cleared by `completeLesson` when its item is finished (#378).

Seen in: `src/routes/index.tsx`, `src/lib/progress-store.ts` (`lastActive`, `setLastActive`)

## Path

Ordered lessons by Level and Unit. The page title is "The path".

Seen in: `src/components/app-shell.tsx`, `src/routes/path.tsx`, `src/data/curriculum.ts`

## Practice

Tab grouped by language skill (#334): Listen (Rádio with its Ditado step, plus the bulletin list), Read (Uma página, plus the page list), Speak (Conversas plus the Travel, Social and Service Scenes), Review (Palavras, Gramática and Verbos with their level lists). The CIPLE A2 / DEPLE B1 / DEPLE C1 practice sets keep their own section after the four. GLOSSARY feature names stay as item labels within each group, and progress counts stay visible per item.

Seen in: `src/components/app-shell.tsx`, `src/routes/practice.tsx`

## You

Profile tab: Streak, Progress by Level, the start Level ("Treat me as") and Phrasebook.

Seen in: `src/components/app-shell.tsx`, `src/routes/me.tsx`

## Daily reminder

The notification setting on You (#311, ADR 0047): a daily nudge at a chosen
local time when the day is still empty. Delivered by Web Push via the hourly
cron; the same-day catch-up window is bounded (ADR 0052). The You label shows
the expected delivery window as an estimate, never a guarantee.

Seen in: `src/components/daily-reminder.tsx`, `src/lib/reminder.ts`, `src/lib/push-cron.ts`

## Progress by Level

The You table of finished items per Level (A1–C2) and area: Lessons, Gramática, Rádio and Uma página, each cell `done/total` (#229, ADR 0033). Finished means the item's id is stored as completed — any quiz score counts, no pass mark, a replay counts once. Derived at render time by `progressByLevel`; nothing new is stored. Conversas and Verbos are not counted (Conversas stores no completion record). Today's Levels line reads its Lessons and Gramática counts from the same helper.

Seen in: `src/routes/me.tsx`, `src/components/progress-by-level.tsx`, `src/data/curriculum.ts` (`progressByLevel`), `src/routes/index.tsx`

## Level

CEFR band A1–C2.

Seen in: `src/data/types.ts` (`CefrLevel`), `src/data/curriculum.ts` (`levels`), `src/routes/path.tsx`

## Unit

Group of Lessons inside a Level.

Seen in: `src/data/types.ts`, `src/data/curriculum.ts` (`units`), `src/routes/path.tsx`

### Unit: Depth (`c1-depth`)

Second C1 Unit (#367). Holds the five C1 Lessons added by the EPIC: literary analysis, formal writing, philosophical discussion, professional contexts, and media literacy. The pedagogical idea is depth over speed — close reading, structured argument, and register control, against the first C1 Unit (`c1-speed`) which trains real-time listening and spoken argument.

Seen in: `src/data/curriculum.ts` (`units`), `src/data/c1.ts`

### Unit: Life admin (`b2-life`)

Second B2 Unit (#367). Holds the five B2 Lessons added by the EPIC: housing, healthcare, education, legal/bureaucratic procedures, and technology. The pedagogical idea is practical life in Portugal — the contracts, appointments, and systems a resident navigates, against the first B2 Unit (`b2-fluent`) which trains conversational fluency.

Seen in: `src/data/curriculum.ts` (`units`), `src/data/b2.ts`

## Lesson

Sections plus a Quiz.

Seen in: `src/data/types.ts`, `src/data/curriculum.ts`, `src/components/lesson-player.tsx`

## Quiz

Questions that close a Lesson, or a Rádio, Uma página, Grammar or Verbs item. Kinds: choice, truefalse, listen, type, and rewrite — rewrite a sentence from a given opening, DIPLE part III style (#255, ADR 0040).

Seen in: `src/data/types.ts` (`QuizQuestion`), `src/components/quiz-block.tsx`

## Palavras

Spaced review of words from finished Lessons, saved Travel Phrasebook phrases, words saved from Conversas (#80, ADR 0019), and grammar points from finished Gramática drills (#331). Grammar review cards show a cloze prompt (e.g. "Mesóclise: dar + o → ___") with the answer revealed on tap; they use the same again / hard / knew grading and interval schedule as vocabulary (#254, ADR 0041). The review page groups vocabulary and grammar items distinctly.

Seen in: `src/routes/practice.tsx`, `src/routes/index.tsx`, `src/routes/review.tsx`, `src/lib/online-features.ts`, `src/data/curriculum.ts` (`grammarSrsItems`, `grammarSrsCardId`), `src/data/types.ts` (`GrammarSrsItem`)

## Phrasebook

The You section with phrases you can play aloud: the Travel Phrasebook ("On the trip") always, plus "From your conversas" (words saved from Conversas replies) and "From your lessons" (words from finished Lessons) — both groups always render, with a teaching empty state until there is something to list.

Seen in: `src/routes/me.tsx`

## Rádio

Listening bulletins — play once or twice, transcript always available. The Practice card title; Today calls the same thing Listen. Exam-style bulletins: the A2/B1 wave is #253 (ADR 0036), the B1–B2 wave (condomínio, greve, gripe, economia, incêndios, tribunais) is #282 (ADR 0045). Each bulletin's script also feeds the Ditado step (#237, ADR 0034) on the selected voice: the device pt-PT voice, or Online voice while online (#425).

Seen in: `src/routes/practice.tsx`, `src/data/radio.ts`, `src/routes/listen/$id.tsx`

## Uma página

Reading pieces. The Practice card title; Today calls the same thing Read. Written tasks (kind `task`, #178) are practice with a model answer and a self-check checklist — not an official exam; fully offline, and the draft never leaves the device. A task can link to a writing-review Conversas Scene (`scenarioId`, #228): a plain link — nothing is sent until the learner opens the Scene.

Seen in: `src/routes/practice.tsx`, `src/data/reading.ts`, `src/routes/read/$id.tsx`, `src/data/types.ts`

## Grammar / Verbs

Grammar drills and verb tables by Level. Practice titles them Gramática and Verbos. Each drill can declare `srsItems` (#331) — reviewable grammar points (cloze prompt + answer) that feed Palavras when the drill is completed. Gramática is at least three drills on every level — A1 carries six, the second the regular presente — falar, comer, abrir (`gram-a1-presente-regular`), the sixth demonstrativos — este, esse, aquele (`gram-a1-demonstrativos`); A2 carries eight, the sixth being pronomes complemento — o, a, lhe (`gram-a2-pronomes`), the seventh o mais-que-perfeito (`gram-a2-mais-que-perfeito`), the eighth indefinidos — alguém, ninguém, tudo, nada (`gram-a2-indefinidos`); B1 carries eight, the fifth being a voz passiva (`gram-b1-passiva`), the sixth o discurso indireto (`gram-b1-discurso`), the seventh o conjuntivo depois de conjunções (`gram-b1-conjuntivo-conjuncoes`), the eighth os diminutivos e superlativos \u2014 -inho/-zinho, -ito, -\u00edssimo (`gram-b1-diminutivos`); B2 carries eight, the fourth o condicional com se + imperfeito do conjuntivo (`gram-b2-se-tivesse`), the fifth a mesoclase (`gram-b2-mesoclase`), the sixth o gerundio (`gram-b2-gerundio`), the seventh o condicional composto (`gram-b2-condicional-composto`), the eighth o infinitivo pessoal (`gram-b2-infinitivo-pessoal`); C1 carries six, the fourth os tempos compostos (`gram-c1-tempos-compostos`), the fifth a mesóclise formal (`gram-c1-mesoclise-formal`), the sixth as locuções conjuntivas (`gram-c1-conjuntivas`); C2 carries three, the first a mesóclise (`gram-c2-mesoclise`), the second as conjunções avançadas (`gram-c2-conjuntivo-avancado`), the third o infinitivo pessoal (`gram-c2-infinitivo-pessoal`). Verbos is one desk per level.

Seen in: `src/routes/practice.tsx`, `src/routes/grammar/index.tsx`, `src/routes/verbs/index.tsx`, `src/data/types.ts`

## Conversas

Online chat practice with a partner in a Scene.

Seen in: `src/routes/practice.tsx`, `src/routes/speak/index.tsx`, `src/lib/online-features.ts`, `README.md`

## Scene

A Conversas situation: level, topic, setting, partner and goals (`SpeakScenario`); `/speak` groups scenes by level, then topic (#154, ADR 0022). Today’s Speak card says "A short scene". A Lesson dialogue uses that same heading for a script, not for Conversas. Two Scenes (`escrita-mensagem` A2, `escrita-email` B1) are writing-review scenes: the learner pastes one written message and the feedback lands in Corrections (#228, ADR 0035). Three A2 Scenes (`exame-identificacao`, `exame-simulacao`, `exame-atualidade`) rehearse the CIPLE oral, labelled "Prática, não é o exame oficial" (#224, ADR 0038). A Travel Scene (below) is a separate Practice item, not a Conversas Scene.

Seen in: `src/data/types.ts`, `src/data/scenarios.ts`, `src/routes/index.tsx`, `src/routes/speak/index.tsx`, `src/components/lesson-player.tsx`

## Streak

Consecutive learning days. The header shows it as `{n}d` once it is at least one.

Seen in: `src/routes/index.tsx`, `src/routes/me.tsx`, `src/lib/progress-store.ts`, `src/components/app-shell.tsx`

## Sips

The points a learner collects for finished Lessons and study (#326). On-brand with "Portuguese in sips": small, quiet, no league table. The UI label is "Sips" on Today and You, and in the Receive-progress comparison. The stored progress field keeps its internal name `xp` — renaming it would invalidate existing devices' saved progress.

Seen in: `src/routes/index.tsx`, `src/routes/me.tsx`, `src/routes/me_.receive.tsx`, `src/lib/progress-store.ts` (`xp`)

## Weekly recap

The "This week" card on You (#280, ADR 0043): finished Lessons, Palavras reviews and Streak over the last 7 days, plus an optional personal sessions goal. Derived from stored progress; the goal is the only stored setting (`weeklyGoal`). No leaderboards, no other learners.

Seen in: `src/routes/me.tsx`, `src/components/weekly-recap.tsx`, `src/lib/weekly-recap.ts`

## Start level

Level the learner chooses. You says "Treat me as". A new learner on Today sees "I am starting at". The control’s own default label is "Start from". Stored as `floor`.

Seen in: `src/routes/me.tsx`, `src/routes/index.tsx`, `src/components/start-level.tsx`, `src/lib/progress-store.ts`

## Nível concluído

Level completion. Kicker on the completion card. The Path marks a finished Level "Concluído".

Seen in: `src/data/level-mastery.ts`, `src/components/level-complete.tsx`, `src/routes/path.tsx`

## Send progress

Device-to-device progress transfer. You offers Send and Receive. Encrypted QR frames move progress between phones, with no server.

Seen in: `src/routes/me.tsx`, `src/routes/me_.send.tsx`, `src/routes/me_.receive.tsx`

## Offline / Online-only

Works without internet, or needs it. Lessons, review and on-device audio work offline. Conversas needs a connection.

Seen in: `src/lib/online-features.ts`, `src/components/online-only.tsx`, `src/components/offline-status.tsx`

## Corrections

Errors and European forms shown after a Scene: the end-of-scene panel "As tuas correções" lists each learner line that needed a fix with its European Portuguese form (#131, ADR 0017). During a Scene the partner recasts a grammar, word or Brazilian form in the next line ("Recasts come for free").

Seen in: `src/components/scene-review.tsx`, `src/routes/speak/$id.tsx`, `src/lib/chat-core.ts`

## Portugal note

Note contrasting European and Brazilian forms side by side, rendered as the `PortugalNote` component below the content that teaches it: a Lesson section (#82, ADR 0018), a Gram\u00e1tica drill below its examples (#160, ADR 0024), or a Uma p\u00e1gina reading below its notes (#164, ADR 0027). Culture sections are labelled "Portugal", and some of those notes (and other Lesson lines) make the contrast, for example eléctrico / bonde and connosco / conosco.

Seen in: `src/components/portugal-note.tsx`, `src/components/lesson-player.tsx` (renders a section's `ptNote`; kicker "Portugal"), `src/routes/grammar/$id.tsx`, `src/routes/read/$id.tsx`, `src/data/types.ts` (`PtNote`), `src/data/a1.ts`, `src/data/a2.ts`, `src/data/grammar.ts`, `src/data/reading.ts`

## Speak button

Control that plays a sentence or a word aloud. The accessible name is `Play "…"` with a snippet of the line — `Play "…" slower` for the snail button, "Stop" while playing.

Seen in: `src/components/speak-button.tsx`, `src/lib/tts.ts`, `src/routes/me.tsx`, `src/components/lesson-player.tsx`

## Online voice

The optional cloud speech engine selected on You (#385, ADR 0053). It sends the selected text to Mistral through `/api/tts`, plays the returned audio, and falls back to the on-device voice when offline or when the cloud request fails. It is off by default; speech recognition remains on-device.

Seen in: `src/components/tts-engine-picker.tsx`, `src/lib/tts-cloud.ts`, `src/lib/online-features.ts`, `src/routes/me.tsx`

## Spoken answer

Answering a Conversas Scene by speaking instead of typing (#83, ADR 0020). The microphone button in the `/speak/$id` composer starts on-device pt-PT speech recognition (Web Speech API, `processLocally = true`); what was understood streams into the composer — visible and editable before sending — and typing stays available the whole time. Devices without on-device pt-PT recognition get a hidden mic plus a one-line note and keep the typed composer.

Seen in: `src/lib/speech-input.ts`, `src/components/mic-button.tsx`, `src/routes/speak/$id.tsx`, `docs/adr/0020-spoken-conversas.md`

## CIPLE A2 / DEPLE B1 / DEPLE C1 practice

Practice set modelled on the CIPLE A2 exam: optional timer and offline, unlocked after Level A2 — reading (notices + two short texts) plus two writing tasks with a weaker-part result (#226, ADR 0037), three oral Scenes (#224, ADR 0038), and a listening set played twice with a reading fallback (#256, ADR 0039). The DEPLE B1 set mirrors it at `/ciple/b1` and `/ciple/b1-listening`, unlocked after Nível B1 concluído, with three B1 oral Scenes (#279, ADR 0046). The DEPLE C1 set mirrors it at `/ciple/c1` and `/ciple/c1-listening`, unlocked after Nível C1 concluído, with three C1 oral Scenes (#336, ADR 0051). Always labelled "Prática, não é o exame oficial".

Seen in: `src/routes/ciple.tsx`, `src/data/ciple.ts`, `src/routes/practice.tsx`, `src/components/ciple-set-page.tsx`, `src/components/ciple-listening-page.tsx`

## Placement check

Short test that recommends a Start level. Choosing a Level by hand is Start level, not this check. Fifteen questions, three per Level A1–C1, run one Level at a time through the Quiz; the result screen recommends the highest cleared Level (≥2 of 3), never above a failed one, and "Start at X" writes `floor` and opens Today. Offered on Today to a new learner and on You as a retake ("Find my level with a short check").

Seen in: `src/data/placement.ts`, `src/routes/placement.tsx`, `src/routes/index.tsx`, `src/routes/me.tsx`

## Travel Scenes

Scripted trip scenes on Practice, under "Cenas de viagem": café, restaurant, transport, accommodation, chemist, asking the way, the market. Each opens `/scene/$id` without finishing the A1 path, works offline (text and on-device audio), and links to a matching A1/A2 Lesson whose words feed Palavras, plus an online-only Conversas partner (`TravelScene`, ADR 0016).

Seen in: `src/routes/practice.tsx`, `src/routes/scene/$id.tsx`, `src/data/travel-scenes.ts`, `src/data/types.ts`, `src/components/dialogue.tsx`

## Travel Phrasebook

"On the trip" on You: trip phrases grouped by situation, available before any Lesson and working offline. "Qualquer lado" (the anywhere staples) first, then the seven Travel Scenes' situations with their "You" lines. Each phrase plays with the Speak button and can be saved to Palavras. Below it, "From your conversas" holds the words saved from Conversas replies and "From your lessons" the words from finished Lessons.

Seen in: `src/routes/me.tsx`, `src/data/phrasebook.ts`

## Social Scenes

A named set in Conversas: family, friends and colleagues situations tagged `topic: "social"` on `SpeakScenario`, from A2 up, grouped under the "Social" topic of their level on `/speak` (#154, ADR 0022). Each Scene states its register (tu or você) — as a pill on the `/speak` card, in the `/speak/$id` kicker and in the setting text — and the partner prompt pins that register (`registerPrompt` in `src/lib/chat-core.ts`), with the end-of-scene review repeating it as a `Register:` line (ADR 0021). 9 chat scenes, by level A2 5, B1 1, B2 2, C1 1: the family lunch, meeting the partner's friends and the colleagues' coffee are new (#135); the 5 existing friend/colleague situations were retagged (#134). The same 9 situations also run as offline scripted scenes on Practice under "Cenas sociais" (`SocialScene`: 1:1 `scenarioId` link to the Conversas partner, a required `lessonId` whose words feed Palavras), opened via `/scene/$id`. The 3 new situations got their own illustrations via `scripts/scene-regen` (#136); the 5 existing ones keep their current images.

Seen in: `src/data/scenarios.ts`, `src/data/social-scenes.ts`, `src/data/types.ts`, `src/routes/speak/index.tsx`, `src/routes/speak/$id.tsx`, `src/routes/scene/$id.tsx`, `src/routes/practice.tsx`, `src/components/register-pill.tsx`, `src/lib/chat-core.ts`, `docs/adr/0021-social-scenes.md`

## Service Scenes

Scripted public-service scenes on Practice, under "Cenas de serviço" (`ServiceScene`, ADR 0032): the Travel Scenes pattern (ADR 0016) — `lines`, an image under `/scenes/`, a required `lessonId` whose words feed Palavras when the lesson is finished — plus a 1:1 Conversas `scenarioId` partner that carries the register (ADR 0021). Each opens `/scene/$id` from Practice without finishing the Path, works offline (text and on-device audio); only the Conversas partner needs internet. Wave 1 (#173, #227): marcar consulta at the centro de saúde by phone, pedir o NIF nas Finanças. Wave 2 (#281, ADR 0044): atestado de residência at the junta de freguesia, trocar a carta de condução at the IMT, a declaração de IRS, um atendimento na Segurança Social — each paired with its own A2 Lesson.

Seen in: `src/data/service-scenes.ts`, `src/data/types.ts`, `src/data/curriculum.ts`, `src/routes/practice.tsx`, `src/routes/scene/$id.tsx`, `src/data/scenarios.ts`, `scripts/service-scenes.test.mjs`, `docs/adr/0032-service-scenes.md`, `docs/adr/0044-service-scenes-wave-2.md`

## Ditado

Dictation in Rádio (#237): the learner hears one sentence of a bulletin at the slow rate, replays it, and types it; the answer matcher marks it. Uses the selected voice — the device pt-PT voice, or Online voice while online (#425); the whole Ditado step is hidden when neither is available, never pt-BR. (A ditado popular, a proverb, is a separate roadmap feature, not this term.)

Seen in: `src/routes/listen/$id.tsx`

## Onboarding

The 3-step first-run flow (#328): (1) a welcome screen that offers the Placement check or a manual Start level, (2) a persona selector (Resident / Traveller / Social learner), (3) a daily-reminder time picker. Skippable at any step; the `onboarded` flag in progress-store means returning users never see it again. The chosen `persona` personalizes the Today screen.

Seen in: `src/routes/onboarding.tsx`, `src/routes/index.tsx`, `src/lib/progress-store.ts` (`onboarded`, `persona`)

## Personas

The learners Bica serves, in roadmap order. Resident first: people living in or moving to Portugal \u2014 the core persona (D0) \u2014 who need daily-life Portuguese: paperwork, health, housing, school, the building. Then Traveller and Social learner, equally: the Traveller needs trip situations (transport, hotels, the chemist), the Social learner needs scenes to practise talking with people \u2014 family, friends, colleagues. Since #328 the learner picks a persona during Onboarding; the choice is stored as `persona` in progress-store and personalizes the Today screen.

Seen in: `src/routes/onboarding.tsx` (persona selector), `src/routes/index.tsx` (Today personalization), `src/lib/progress-store.ts` (`persona`); roadmap issues and ADRs (D0 persona decisions)

## Staging

Bica’s non-production release-checking surface. It stays separate from production data and credentials, reports `BICA_STAGE=staging`, and has no automatic cron invocations. Since #398 it runs as the dedicated `staging` **Worker Preview** under the `bica` **Production Worker**; the old persistent `bica-staging` Worker is retired.

_Avoid_: “preview” as a `BICA_STAGE` value; “staging Worker” for the retired persistent Worker.

Seen in: `docs/cloudflare-workers.md` and `.github/workflows/deploy.yml`

## Worker Preview

A Cloudflare branch-test environment under an existing Worker, with its own URL, variables, secrets, bindings, and observability. Bica’s dedicated `staging` **Worker Preview** belongs to the `bica` **Production Worker**; it is not a Version URL or the sandbox live preview.

_Avoid_: “Preview” for a Worker version URL or the live app preview.

Seen in: `wrangler.toml` (`[env.production.previews]`) and `docs/cloudflare-workers.md`

## Production Worker

The Cloudflare Worker named `bica` that serves `bica.appelgriebsch.org`. It owns the production credentials, data, cron, and dedicated `staging` **Worker Preview**. The retired `bica-production` Worker is only a temporary rollback target.

_Avoid_: “bica-production” for the active Production Worker after cutover.

Seen in: `wrangler.toml` and `docs/cloudflare-workers.md`
