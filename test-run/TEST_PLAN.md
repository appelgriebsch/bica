# Test plan — Bica staging at 79da214

- **Target:** https://bica-staging.appelgriebsch.workers.dev (staging Worker only; production is not contacted)
- **Tested SHA:** `79da214c01b0936470345a0e0e265be9860dbfdd` (worker version `1e107b6b-b565-4758-b915-4261e282933a`)
- **Checkout:** `79da214` (detached). Diff scope `git log 2038f24..79da214` (9 commits, PRs #267–#273, #275, #276).
- **Previous version:** `2038f24fa2146fcb2965897b98de4679499880e4` (worker version `f986b6b1-01c8-400a-a750-d1ccc837f830` from the 2026-12-01 report). Same-session comparison is expected to be impossible: preview hosts 404 and `Cloudflare-Workers-Version-Overrides` does not change the sha. Stored `kpis.json` rows with `version: "2038f24"` are the comparison, with a cross-runner caveat when untouched controls and identical-byte assets move the same way.
- **Repo suite:** `bun run test` (`node --test scripts/*.test.mjs`) at this checkout. `scripts/browser-smoke.mjs` allows an external host only with `BROWSER_ALLOW_EXTERNAL_HOST=1`, and the screenshot path must sit under `/workspace`. Extra Playwright for staging lives in `test-run/tests` and launches `/opt/google/chrome/chrome`.
- **User-Agent:** a browser UA is required. A default Python urllib request is not used.
- **Checkout totals used below** (empty progress, from `progressByLevel`): A1 15 lessons / 5 grammar / 2 rádio / 3 pages; A2 17 / 8 / 5 / 6; B1 9 / 8 / 5 / 3; B2 5 / 7 / 2 / 2; C1 3 / 4 / 1 / 1. Versus 2038f24, Rádio grew by three A2 and three B1 bulletins (2→5) and Uma página grew by `read-tarefa-postal` (A2 5→6). Lessons and grammar totals are unchanged.

## PRs in scope

| PR | Commit | What a user or API client can observe |
|----|--------|----------------------------------------|
| #267 | 482b41b | Ditado on `/listen/$id` (#237). With a pt-PT voice: button `Ditado: type what you hear`, then one sentence at a time (`Ditado · 1 / N`, `Type the sentence you hear.`, Check → `That's it.` / `Not quite.`). Without a pt-PT voice: that button and the play controls are absent; the page shows `No European Portuguese voice on this device. Text only.` and `The transcript below is still yours.`, plus `Show transcript` and `Start the quiz`. |
| #268 | 16a5d1b | Writing-review Scenes (#228): `escrita-mensagem` (`Revê a minha mensagem`) and `escrita-email` (`Revê o meu e-mail`). `/read/read-tarefa-mensagem` links `Review it live in Conversas`. `read-tarefa-postal` has no `scenarioId` and no such link. |
| #269 | d109cbf | Six bulletins (#253): `radio-tempo-a2` `O tempo da semana`, `radio-noticias-a2` `Novos horários`, `radio-aviso-a2` `Corte de água`, `radio-tempo-b1` `Chega uma frente`, `radio-noticias-b1` `A nova biblioteca`, `radio-cultura-b1` `Semana da cultura`. With a pt-PT voice, a `Play twice` toggle (`aria-pressed`). Practice listen count is 0/15. |
| #270 | 8377c22 | Docs/trunk only for the CIPLE set. No separate UI beyond #271. |
| #271 | 2119e3a | `/ciple` (#226). Locked until every A2 lesson is complete: `Locked until Level A2 is complete.` and `Prática, não é o exame oficial`. Unlocked: heading `CIPLE A2 practice`, `75 min timer`, reading `O talho`, `Reading · 1 / 4`. Practice card: `Practice set`. |
| #272 | e30cede | Oral Scenes (#224): `exame-identificacao`, `exame-simulacao`, `exame-atualidade`. Each shows `Prática, não é o exame oficial` and `Falam de você`. |
| #273 | 7e72526 | `/ciple/listening` (#256). Same A2 lock. Unlocked: six items, first `Station announcement` / `How late is the train to Porto?`. No pt-PT voice: `Reading set instead — the texts and questions stay below.` Choosing `20 minutes` shows `That's it.` and `Atraso de vinte minutos.` Finishing all six shows `Your result` and ` / 6`. |
| #275 | 3976952 | Quiz kind `rewrite` (#255) on `gram-b2-se-tivesse` q9: prompt `Rewrite (DIPLE style)`, line `Start with: Se eu tivesse`. Typing `Se eu tivesse tempo, tinha ido à festa` shows `That's it.` |
| #276 | 79da214 | Palavras grades (#254). After a card is revealed: `Again`, `Hard`, `I know this`. `knew` on a stored card `{ease:5, interval:30}` becomes ease 6, interval 90, reps+1. `again` on a fresh card sets lapses 1, interval 0, ease 0, and re-queues (session does not end). `hard` on a fresh card sets interval 1, ease 0, reps 1, and ends a one-card session with `0 felt ready`. Done copy mentions `further out`. |

## KPI rule

At least 20 sequential samples per endpoint. If a row trips a threshold against the stored `2038f24` baseline, resample that endpoint to 40 and report the n=40 figures. Throughput is `n / sum(sample seconds)`. A sample is an error only when the status is not the expected one (204, 403, and 405 count as success).

Flag against the stored row when:

- p95 increase greater than `min(10% of baseline p95, 100 ms)`
- error rate up more than 0.5 percentage points
- throughput down more than 10%

There is no same-session previous version. A trip is **cross-runner** when the same direction of movement shows up on untouched controls (`/api/ping`, `POST /api/health`, CSP, the two chat gates) or on assets whose average byte size matches the baseline (scene jpgs, `og.jpg`, health JSON length 127). A trip that is isolated to a changed route, with controls flat, is a **confirmed** regression. New routes have no baseline row.

New endpoints added to the sample (n=20, 40 only if a later rule applies — they have no baseline, so they are not compared): `/ciple`, `/ciple/listening`, the six new `/listen/radio-*` routes, `/speak/escrita-mensagem`, `/speak/escrita-email`, `/speak/exame-identificacao`, `/speak/exame-simulacao`, `/speak/exame-atualidade`, `/read/read-tarefa-postal`, `/review`, `/grammar/gram-b2-se-tivesse`, `/grammar/gram-b2-condicional-composto`.

## Cases

Outcomes are filled after the run. A FAIL is rerun once. A reproduced failure is a product defect or a test defect, with repro steps and the suspected PR.

| ID | Title | Type | Preconditions | Expected result |
|----|-------|------|---------------|-----------------|
| D01 | Health split, start | regression | Staging up | 30 sequential `GET /api/health` are 200 JSON `ok:true`, `stage:"staging"`, `sha` exactly `79da214c01b0936470345a0e0e265be9860dbfdd`, `version` exactly `1e107b6b-b565-4758-b915-4261e282933a`, `cache-control: no-store`. Count of any other sha is 0. If another sha appears and 79da214 never settles, the run is BLOCKED. |
| D02 | Health split, end | regression | After the suite | Same as D01, a fresh 30 samples. |
| D03 | Previous version unreachable | regression | Previous worker version id `f986b6b1-01c8-400a-a750-d1ccc837f830` | Preview hosts for that id return 404 (or do not serve `2038f24`). Version-override header does not change `/api/health` sha away from `79da214`. Recorded as a reachability fact, not a product FAIL. |
| U01 | Repo unit and content tests | regression | Checkout `79da214`, deps installed, Node 22 | `bun run test` exit 0. Includes the new scripts `radio-ditado`, `writing-review`, `radio-bulletins-253`, `ciple-set`, `ciple-oral`, `ciple-listening`, `quiz-rewrite`, `srs-grades`. |
| U02 | Repo browser-smoke against staging | regression | Chromium present | With `BROWSER_ALLOW_EXTERNAL_HOST=1` and a PNG path under `/workspace`, exit 0, HTTP 200, no page errors. If the path guard or the Playwright browser binary blocks it, SKIPPED with the script’s message. Not a product FAIL. |
| P30 | Ditado hidden without a pt-PT voice (#237) | PR-focused | Fresh context, no speech mock | `/listen/radio-tempo-a2` shows `O tempo da semana`, `No European Portuguese voice on this device. Text only.`, `The transcript below is still yours.`, `Show transcript`, `Start the quiz`. It does not show `Ditado: type what you hear` or `Play twice`. Show transcript reveals `guarda-chuva`. Start the quiz reveals `When does the weather improve?`. No page errors. No horizontal overflow at 375×812 or 1280×800. |
| P31 | Ditado with a mocked pt-PT voice (#237) | PR-focused | `speechSynthesis.getVoices` returns one `lang: "pt-PT"`, `localService: true` voice before page scripts | `/listen/radio-tempo-a2` shows `Play twice` (`aria-pressed` false, then true after click) and `Ditado: type what you hear`. Opening Ditado shows `Ditado · 1 / 5` and `Type the sentence you hear.` Typing `Bom dia.` and Check shows `That's it.` Typing `nao` on the next sentence shows `Not quite.` If `speechSynthesis` cannot be replaced, this case is BLOCKED with the mock error, not a product FAIL. |
| P32 | Six new bulletins (#253) | PR-focused | No voice required for titles | Each of the six routes shows its title: `O tempo da semana`, `Novos horários`, `Corte de água`, `Chega uma frente`, `A nova biblioteca`, `Semana da cultura`. Unknown `/listen/does-not-exist` shows `Bulletin not found.` |
| P33 | Practice listen and read counts (#253, #226) | PR-focused | Empty progress | `/practice` shows `Listen · 0/15`, `Practice set`, `locked until A2`, `Reading and writing, 75 minutes`, and `Read · 0/15`. |
| P34 | Writing-review Scene (#228) | PR-focused | Online | `/read/read-tarefa-mensagem` shows `Escrever uma mensagem` and a link `Review it live in Conversas` whose href contains `escrita-mensagem`. `/speak/escrita-mensagem` shows `Revê a minha mensagem`, `Mostra-me a mensagem`, `As tuas correções`, `Falam de você`. `/speak/escrita-email` shows `Revê o meu e-mail` and `Mostra-me o e-mail`. |
| P35 | Postcard task has no live review (#228) | PR-focused | same | `/read/read-tarefa-postal` shows `Escrever um postal` and `40–60` and does not show `Review it live in Conversas`. |
| P36 | CIPLE set locked (#226) | PR-focused | Empty progress | `/ciple` shows `CIPLE A2 practice`, `Prática, não é o exame oficial`, `Locked until Level A2 is complete.`, `Go to the path`, and `Listening practice set`. No overflow at 375. |
| P37 | CIPLE set unlocked (#226) | PR-focused | `localStorage` `bica.progress.v1` marks all 17 A2 lesson ids complete | `/ciple` shows `75 min timer`, `Reading · 1 / 4`, `O talho`, `Where is the fish?`. Clicking `75 min timer` shows a `mm:ss` countdown and `aria-pressed="true"`. Choosing `At the stall next door` shows `That's it.` and `O peixe está na banca ao lado.` |
| P38 | CIPLE oral Scenes (#224) | PR-focused | same | `/speak` shows `Prática, não é o exame oficial`. `/speak/exame-identificacao` shows `Exame oral: identificação` and `como se chama`. `/speak/exame-simulacao` shows `Exame oral: simulação` and `Em que posso ajudar`. `/speak/exame-atualidade` shows `Exame oral: atualidade` and `turismo em Lisboa`. Each body includes `Falam de você`. |
| P39 | CIPLE listening set (#256) | PR-focused | Empty progress, then the A2-complete seed | Locked `/ciple/listening` shows `Locked until Level A2 is complete.` Unlocked shows `CIPLE A2 listening practice`, `Reading set instead`, `Station announcement`, `How late is the train to Porto?`, and does not show a `Play twice` button. Choosing `20 minutes` shows `That's it.` and `Atraso de vinte minutos.` Answering the six items (`20 minutes`, `After meals`, `Avoid unnecessary trips`, `For here`, `At 10 p.m.`, `A Segunda Circular`) shows `Your result` and `6 / 6`. |
| P40 | Quiz rewrite (#255) | PR-focused | same | On `/grammar/gram-b2-se-tivesse`, Start the drill, answer q1–q8 correctly (`tivesse`, `condicional: ia / poderias`, `I wish!`, True, True, `pudesse`, type `se eu fosse tu, ia`, `I wish I would win the lottery`). q9 shows `Start with:` and `Se eu tivesse`. Typing `Se eu tivesse tempo, tinha ido à festa` shows `That's it.` and `Se eu tivesse tempo, tinha ido à festa.` No overflow at 375. |
| P41 | Palavras grades (#254) | PR-focused | Three fresh contexts. Card id `chat:guarda-chuva`, saved word `guarda-chuva` / umbrella / A2. Today is the browser local date. | (a) Stored card ease 5, interval 30, reps 5, due today. Listen and flip, tap to flip, `I know this`. Stored card becomes ease 6, interval 90, reps 6, lapses 0, due = today+90. Done screen `1 felt ready` and `further out`. Buttons `Again`, `Hard`, `I know this` were visible. (b) Fresh card. Flip, `Again`. Session does not show `Boa.`. Stored card interval 0, ease 0, lapses 1, reps 0, due today. (c) Fresh card. Flip, `Hard`. Done screen `0 felt ready`. Stored card interval 1, ease 0, reps 1, lapses 0. |
| P42 | Deployed bundle ids for this delta | PR-focused | same | A same-origin JS chunk referenced from `/` contains `radio-tempo-a2`, `radio-cultura-b1`, `escrita-mensagem`, `escrita-email`, `exame-identificacao`, `exame-simulacao`, `exame-atualidade`, `read-tarefa-postal`, `ciple-a2-listening`, `Start with`, and `Ditado`. |
| P01 | A2 object pronouns (regression of #257) | regression | SHA 79da214 | `/grammar/gram-a2-pronomes` shows `Pronomes complemento`, `Compro-o`, `Vou comprá-lo`, `Eu o compro`, and `Start the drill`. No page errors. No horizontal overflow at 390×844. |
| P02 | A1 demonstrativos | regression | same | `/grammar/gram-a1-demonstrativos` shows `Demonstrativos` and `Este café é meu`. Start the drill reveals `Pointing at my own cup`. |
| P03 | A2 mais-que-perfeito | regression | same | `/grammar/gram-a2-mais-que-perfeito` shows `O mais-que-perfeito` and `já tinha saído`. |
| P04 | A2 indefinidos | regression | same | `/grammar/gram-a2-indefinidos` shows `Indefinidos` and `Não vi ninguém`. |
| P05 | B1 discurso indireto | regression | same | `/grammar/gram-b1-discurso` shows `O discurso indireto` and `perguntou se`. |
| P06 | B1 conjuntivo conjunções | regression | same | `/grammar/gram-b1-conjuntivo-conjuncoes` shows `conjunções` and `para que`. |
| P07 | B1 diminutivos | regression | same | `/grammar/gram-b1-diminutivos` shows `Diminutivos`, `cafezinho`, `Uma bica`, `Um cafezinho`. Choosing `small and fond` shows `That's it.` and `-inho = small + affection.` |
| P08 | B2 se tivesse page | regression | same | `/grammar/gram-b2-se-tivesse` shows `Se eu tivesse` and `Quem me dera` before the drill starts. |
| P09 | B2 mesóclise | regression | same | `/grammar/gram-b2-mesoclase` shows `Mesóclise` and `dir-lhe-ei`. |
| P10 | B2 gerúndio | regression | same | `/grammar/gram-b2-gerundio` shows `O gerúndio`, `Chegando a casa`, and `estou a chegar`. |
| P11 | B2 condicional composto page | regression | same | `/grammar/gram-b2-condicional-composto` shows `teria vindo`. |
| P12 | C1 tempos compostos | regression | same | `/grammar/gram-c1-tempos-compostos` shows `Perfeito composto do conjuntivo` and `terá saído`. |
| P13 | A1 rotina and parabéns | regression | same | `/lesson/a1-rotina` shows `A minha rotina` and `Levanto-me às sete e meia` on the first step. Continue reaches `Deito-me às onze` and `Eu me deito`. `/lesson/a1-parabens` shows `Parabéns!`. Neither is `Lesson not found`. |
| P14 | A2 papéis and NIF scene | regression | same | `/lesson/a2-papeis` shows `Papéis`; Continue reaches `Cartão de Cidadão` and `CPF`. `/scene/service-pedir-nif` shows `Pedir o NIF` and `Queria pedir o meu NIF` and requests `/scenes/ticket.jpg`. `/speak/pedir-nif` shows `Pedir o NIF` and `você`. |
| P15 | A2 escola and comboio | regression | same | `/lesson/a2-escola` shows `A escola`. `/lesson/a2-comboio-carro` shows `Comboio e carro`. |
| P16 | B1 bula, prédio, ambiente lessons | regression | same | `/lesson/b1-bula` shows `A bula`. `/lesson/b1-predio` shows `O prédio`. `/lesson/b1-ambiente` shows `O ambiente`. |
| P17 | B2 negociar | regression | same | `/lesson/b2-negociar` shows `Negociar`. `/speak/negociar` shows `Planear um fim de semana`. The lesson player does not render `lesson.image`; `/speak/trabalho-chat` requests `/scenes/shared-table.jpg`. |
| P18 | Reading leaflet | regression | same | `/read/read-bula` shows `A bula na caixa`, `paracetamol`, `Substância ativa`, `Princípio ativo`. `Check what stuck` opens `Maximum in 24 hours?`. |
| P19 | Split scene images | regression | same | `GET` of `texting.jpg`, `phone-call.jpg`, `centro-saude.jpg`, `shared-table.jpg` is 200 image and SHA-256 equals `public/scenes` in this checkout. `/scene/social-planos` requests `texting.jpg`. `/scene/social-marcar-encontro` requests `phone-call.jpg`. |
| P20 | Grammar and practice indexes | regression | same | `/grammar` shows `At least three on every level` and links `Pronomes complemento`, `Demonstrativos`, `Diminutivos`, `Mesóclise`, and `Perfeito composto do conjuntivo`. `/practice` shows `At least three drills`. |
| P21 | Progress by Level, empty | regression | Fresh context, no `bica.progress.v1` | `/me` shows `You`, `Progress by Level`, the empty lead, column labels, and accessible cells `A1, Lessons: 0 of 15 finished`, `A2, Lessons: 0 of 17 finished`, `A2, Gramática: 0 of 8 finished`, `A2, Rádio: 0 of 5 finished`, `A2, Uma página: 0 of 6 finished`, `B1, Gramática: 0 of 8 finished`, `B1, Rádio: 0 of 5 finished`, `B2, Gramática: 0 of 7 finished`, `C1, Gramática: 0 of 4 finished`, `C1, Rádio: 0 of 1 finished`, `A1, Uma página: 0 of 3 finished`. No page errors. No horizontal overflow at 390×844 or 375×812. |
| P22 | Progress by Level, seeded | regression | Completions for `a1-rotina`, `gram-b1-diminutivos`, `read-bula`, `radio-tempo-a2`, `read-tarefa-postal`, and unknown `not-a-real-id` | `/me` shows `A1, Lessons: 1 of 15 finished`, `B1, Gramática: 1 of 8 finished`, `B1, Uma página: 1 of 3 finished`, `A2, Lessons: 0 of 17 finished`, `A2, Rádio: 1 of 5 finished`, `A2, Uma página: 1 of 6 finished`. The unknown id is not a level. `/` shows `1/15 lessons` and `1/8 grammar`. |
| P23 | Home level totals | regression | Empty progress | `/` shows `Portuguese in sips.` and `Today`, plus `0/15 lessons`, `0/5 grammar`, `0/17 lessons`, `0/9 lessons`, `0/5 lessons`, `0/3 lessons`, and `0/4 grammar`. |
| P24 | About shows the build | regression | same | `/about` shows `Version 79da214`. |
| P25 | Deployed bundle still has the previous ids | regression | same | A JS chunk referenced by `/` contains `gram-a2-pronomes`, `gram-b1-diminutivos`, `gram-b2-mesoclase`, `gram-c1-tempos-compostos`, `a1-rotina`, `read-bula`, `service-pedir-nif`, `b2-negociar`, and `Progress by Level`. |
| P26 | Deleted SQL is not an asset | regression | same | `GET /migrations/0001_auth.sql` is not HTTP 200 with a body containing `CREATE TABLE`. |
| R01 | Today home | regression | same | `/` 200, visible `Today` and `Portuguese in sips.`, no page errors, no overflow at 390×844 and at 375×812. |
| R02 | Existing A1 drill | regression | same | `/grammar/gram-a1-ser-estar` shows `Ser e estar` and `Start the drill`. `/grammar/gram-a1-enclise` shows `Énclise` and `Chamo-me`. |
| R03 | Existing A1 lesson | regression | same | `/lesson/a1-ola` shows `Olá` and is not `Lesson not found`. |
| R04 | Existing aviso | regression | same | `/read/read-aviso` shows `Aviso` and is not `Page not found`. |
| R05 | Path and You shell | regression | same | `/path` shows `The path`. `/me` shows `You`. |
| R06 | Unknown drill, lesson, page | regression | same | `/grammar/does-not-exist` shows `Drill not found`. `/lesson/does-not-exist` shows `Lesson not found`. `/no-such-page` shows `Page not found`. HTTP status of the unknown page may be 404. |
| R07 | Health method and ping | regression | same | `GET /api/ping` and `HEAD /api/ping` are 204 with `cache-control: no-store`. `POST /api/health` and `POST /api/ping` are 405, `allow` includes GET and HEAD, empty body. |
| R08 | CSP report | regression | same | `GET /api/csp-report` is 405, `allow: POST`. Small POST is 204 `no-store`. POST with body length 8193 is 413. |
| R09 | Unknown API path | regression | same | `GET /api/does-not-exist` is not a JSON `ok:true` health body. Body contains `Page not found`. |
| R10 | Chat and review gates | regression | Server fn ids from `scripts/chat-smoke.mjs` | Both no-token POSTs return 403 and a body containing `challenge_required`. |
| R11 | PWA shell | regression | same | `GET /sw.js` 200 javascript and body contains `precache`. Manifest 200 JSON with `name` and `icons`. A service worker registers on `/`. |
| R12 | Offline drill | regression | SW registered, then context offline | Reloading `/grammar/gram-b1-diminutivos` while offline still shows `Diminutivos`. |
| R12b | Offline new bulletin | PR-focused | Same context, after an online visit | Reloading `/listen/radio-tempo-a2` while offline still shows `O tempo da semana`. |
| R13 | Security headers | regression | same | `GET /`, `GET /me`, and `GET /ciple` include HSTS, `x-frame-options: DENY`, nosniff, referrer-policy, permissions-policy, COOP, and a nonce CSP with `frame-src https://challenges.cloudflare.com`. |
| R14 | Existing scene images | regression | same | `GET /scenes/phone.jpg`, `street.jpg`, `padaria.jpg`, `terrace.jpg` are 200 images. |
| R15 | Page errors | regression | same | No uncaught pageerror on the main journey. A 404 console line for the intentional `/no-such-page` navigation is recorded and is not a product FAIL. |
| K01 | KPI sample | regression | Sequential samples, staging only | One row per baseline endpoint plus the new routes listed in the KPI rule. Each row records p50/p95/p99, rps, error rate, average bytes. `server-timing` is recorded when the edge sends it. Compared to stored `2038f24` with the cross-runner rule. |

## Outcomes

Filled after the run. Detail and evidence paths are in `report.md`.

## Outcomes

Filled after the 2026-12-05 run against `79da214` only. Detail and evidence paths are in `report.md`.

| ID | Status | Outcome |
|----|--------|---------|
| D01 | PASS | 30/30 `79da214` / `1e107b6b-b565-4758-b915-4261e282933a` |
| D02 | PASS | 30/30 the same sha and version, after the suite |
| D03 | PASS | `2038f24` preview hosts 404; version-override header did not change the sha |
| U01 | PASS | `bun run test` exit 0 (608 pass, 0 fail, 34 skipped) |
| U02 | SKIPPED | repo browser-smoke has no Playwright Chromium binary in this environment |
| P30–P38, P40–P42 | PASS | Ditado, bulletins, writing review, CIPLE set, oral Scenes, rewrite, Palavras grades, bundle ids |
| P39a, P39 | FAIL | `/ciple/listening` renders the practice-set page; the listening component never mounts |
| P01–P26, R01–R15, R12b | PASS | Previous journeys, updated Progress totals, offline new bulletin |
| K01 | PASS | Error rate 0. Three p95 threshold trips are cross-runner warnings |

Counts: 83 PASS, 2 FAIL, 0 BLOCKED, 1 SKIPPED. Verdict RED, NO-GO.
