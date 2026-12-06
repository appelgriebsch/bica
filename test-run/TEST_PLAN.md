# Test plan — Bica staging at f3f5293

- **Target:** https://bica-staging.appelgriebsch.workers.dev (staging Worker only; production is not contacted)
- **Tested SHA:** `f3f52938b4151290d8331d81dc66eaba59d71b00` (worker version `de0bef8e-b625-42dc-8748-5b0a02d79bd7`)
- **Checkout:** `f3f5293`. Diff under test is `755a9ab...f3f5293`: #284, #285, #286, #287, #288.
- **Previous version:** `755a9abb9c245c83b1d128fb368b2567aef32546` (worker version `e68147ae-a532-48ed-a255-f6a1a3e96b53`). KPI comparison uses the stored `755a9ab` rows. Same-session comparison against that worker is expected to be impossible if preview hosts 404 and `Cloudflare-Workers-Version-Overrides` does not change the sha (D03). A threshold trip is **cross-runner** when the same direction shows up on untouched controls or on assets whose average byte size matches the baseline. A trip isolated to a changed document, with those controls flat, is **confirmed**.
- **Pre-check already observed before this plan was executed:** 30/30 `GET /api/health` were sha `f3f52938b4151290d8331d81dc66eaba59d71b00`, version `de0bef8e-b625-42dc-8748-5b0a02d79bd7`, stage `staging`, cache-control `no-store`, colo CMH. The run is not BLOCKED. D01 below is the recorded sample inside the suite.
- **Repo suite:** `bun run test` at this checkout. Extra Playwright for staging lives in `test-run/tests` and launches `/usr/bin/google-chrome`.
- **User-Agent:** a browser UA is required.

## PRs in scope

| PR | What a user or API client can observe |
|----|----------------------------------------|
| #284 | No new Worker route. `scripts/route-analytics.mjs` reads Cloudflare GraphQL locally. ADR 0011 collection is unchanged: staging must not load the beacon, no cookies, no new ingest API, CSP still allows only the existing beacon origins and still reports to `/api/csp-report`. |
| #285 | `/me` shows This week (lessons, Palabras reviews, Streak) and a personal goal stepper, device-only. No leaderboard. Goal is `weeklyGoal` in `bica.progress.v1`. |
| #286 | Four Service Scenes and paired A2 lessons and Conversas partners. A2 lessons become 21, so Level A2 complete now needs the four new ids. Practice lists six Cenas de serviço. |
| #287 | Six bulletins. Rádio total 21 (B1 8, B2 5). Ditado on each, hidden without a pt-PT voice. Practice Listen count 0/21. |
| #288 | `/ciple/b1` and `/ciple/b1-listening`, locked until all 9 B1 lessons are complete. 100 min timer. Practice card DIPLE B1. Three oral scenes. `/ciple` and `/ciple/listening` stay the A2 sets. Reading total 19 (B1 Uma página 7). |

## Count changes vs the 755a9ab plan (intentional, not regressions)

| Surface | 755a9ab expected | This run expected | Why |
|---------|------------------|-------------------|-----|
| A2 lessons | 0 of 17 | 0 of 21 | #286 adds four lessons |
| B1 Rádio | 0 of 5 | 0 of 8 | #287 adds three B1 bulletins |
| B2 Rádio | (not asserted) | 0 of 5 | #287 adds three B2 bulletins |
| B1 Uma página | 1 of 3 when `read-bula` is done; empty total was not asserted | 0 of 7 empty, 1 of 7 seeded | #288 adds four B1 pages |
| Home A2 line | 0/17 lessons | 0/21 lessons | #286 |
| Practice listen | Listen · 0/15 | Listen · 0/21 | #287 |
| Practice read | Read · 0/15 | Read · 0/19 | #288 |
| A2 unlock seed | 17 lesson ids | 21 lesson ids | `isLevelComplete` requires every lesson of the level |

## KPI rule

At least 20 sequential samples for every endpoint in the stored `755a9ab` baseline, plus the new routes listed in `tests/kpis.mjs` (`/ciple/b1`, `/ciple/b1-listening`, six `/listen/radio-*`, four `/scene/service-*`, seven `/speak/*`, four `/lesson/a2-*`, two `/read/*`, `/me`, `/practice`). If a row trips a threshold, resample that endpoint to 40 and report the n=40 figures. Throughput is `n / sum(sample seconds)`. A sample is an error only when the status is not the expected one (204, 403, and 405 count as success).

Flag against the stored `755a9ab` row when:

- p95 increase greater than `min(10% of baseline p95, 100 ms)`
- error rate up more than 0.5 percentage points
- throughput down more than 10%

Labeling:

- **ok** — no threshold trip
- **no-baseline** — a new route with no `755a9ab` row
- **cross-runner** — the trip is on a control (`GET /api/ping`, `POST /api/health`, both CSP methods, both chat gates) or on a response whose average byte size matches the baseline, or a changed document whose p95 increase is no larger than the largest p95 increase among those controls and identical-byte assets, and whose throughput drop (if any) is no worse than those same rows
- **confirmed** — a trip that is not explained by that envelope. An error-rate trip is confirmed unless the same status break appears on the controls

`server-timing` is recorded when the edge sends it. `GET /api/health` samples inside the KPI set must all be sha `f3f5293…`.

## Cases

Outcomes are filled after the run. A FAIL is rerun once. A reproduced failure is a product defect or a test defect, with repro steps and the suspected PR.

| ID | Title | Type | Preconditions | Expected result |
|----|-------|------|---------------|-----------------|
| D01 | Health split, start | regression | Staging up | 30 sequential `GET /api/health` are 200 JSON `ok:true`, `stage:"staging"`, `sha` exactly `f3f52938b4151290d8331d81dc66eaba59d71b00`, `version` exactly `de0bef8e-b625-42dc-8748-5b0a02d79bd7`, `cache-control: no-store`. Count of any other sha is 0. If another sha appears and `f3f5293` never settles, the run is BLOCKED. |
| D02 | Health split, end | regression | After the suite | Same as D01, a fresh 30 samples. |
| D03 | Previous version unreachable | regression | Previous worker version id `e68147ae-a532-48ed-a255-f6a1a3e96b53` | Preview hosts for that id return 404 or do not serve sha `755a9abb9c245c83b1d128fb368b2567aef32546`. Version-override header does not change `/api/health` sha away from `f3f5293…`. Recorded as a reachability fact, not a product FAIL. |
| U01 | Repo unit and content tests | regression | Checkout `f3f5293`, deps installed, Node 22 | `bun run test` exit 0. Includes `outlet-guard` (every `_addFileChildren` route renders `Outlet`) and the a11y check that a local `GET /ciple/listening` body contains `CIPLE A2 listening practice` while `GET /ciple` contains `CIPLE A2 practice`. |
| U02 | Repo browser-smoke against staging | regression | Chromium present | With `BROWSER_ALLOW_EXTERNAL_HOST=1` and a PNG path the script accepts, exit 0, HTTP 200, no page errors. If the path guard or the Playwright browser binary blocks it, SKIPPED with the script’s message. Not a product FAIL. |
| P43a | SSR written set | PR-focused | No client progress | `GET /ciple` is 200. Body contains `CIPLE A2 practice` and `Locked until Level A2 is complete.` Body does not contain `CIPLE A2 listening practice`. |
| P43b | SSR listening set | PR-focused | same | `GET /ciple/listening` is 200. Body contains `CIPLE A2 listening practice`, `Prática, não é o exame oficial`, and `Locked until Level A2 is complete.` Body does not contain `CIPLE A2 practice` (that string is not a substring of the listening heading). |
| P43c | Unknown child under /ciple | PR-focused | same | `GET /ciple/not-a-set` is not the written set and not the listening set. Body contains `Page not found`. It does not contain `CIPLE A2 listening practice` or `O talho`. Status may be 404. |
| P43d | Index trailing slash | PR-focused | same | `GET /ciple/` is 200, or a redirect whose location is `/ciple`. A 200 body contains `CIPLE A2 practice` and does not contain `CIPLE A2 listening practice`. |
| P43e | Listening security headers | PR-focused | same | `GET /ciple/listening` includes HSTS, `x-frame-options: DENY`, nosniff, referrer-policy, permissions-policy, COOP, and a nonce CSP with `frame-src https://challenges.cloudflare.com`. |
| P44 | Locked listening navigation | PR-focused | Fresh profile, empty progress. Viewports 375×812 and 1280×800 | Direct `GET` of `/ciple/listening` keeps that URL. The heading is `CIPLE A2 listening practice`. The card shows `Locked until Level A2 is complete.` and `Go to the path`. The body does not show `O talho` or `75 min timer`. No horizontal overflow. No page errors. From `/ciple`, clicking `Listening practice set` is a client navigation (no new document request for `/ciple/listening`) to that same heading and URL. Reload keeps the URL and the listening heading. Back returns to `/ciple` with heading `CIPLE A2 practice` and the `Listening practice set` link, without `Station announcement`. Forward returns to `/ciple/listening` and the listening heading. Both viewports. |
| P45 | Unlocked listening navigation | PR-focused | `localStorage` `bica.progress.v1` marks all 21 A2 lesson ids complete (the 17 from 755a9ab plus `a2-empadronamento`, `a2-imt`, `a2-irs`, `a2-seguranca-social`). Both viewports | Direct `/ciple` shows `O talho` and `75 min timer` and does not show `Station announcement`. Direct `/ciple/listening` shows URL `/ciple/listening`, heading `CIPLE A2 listening practice`, `Station announcement`, `Aviso na estação`, `How late is the train to Porto?`, `Reading set instead`, counter `1 / 6`, and no `Play twice` button. The Back link (`aria-label` Back, href `/ciple`) is a client navigation to the written set (`O talho`, heading `CIPLE A2 practice`). Back then forward restores `Station announcement` and the listening URL. Reload on `/ciple/listening` keeps `Station announcement`. No overflow. No page errors. |
| P46 | Listening playback with a pt-PT voice | PR-focused | Same A2 seed. `speechSynthesis.getVoices` returns one `lang: "pt-PT"`, `localService: true` voice, and `speak` does not end until the test releases it | `/ciple/listening` shows `Play twice` (`aria-label` `Play the item twice`) and does not show `Reading set instead`. Clicking it shows `Stop` and `aria-pressed="true"`. If `speechSynthesis` cannot be replaced, this case is BLOCKED with the mock error, not a product FAIL. |
| P30 | Ditado hidden without a pt-PT voice | regression | Fresh context, no speech mock | `/listen/radio-tempo-a2` shows `O tempo da semana`, `No European Portuguese voice on this device. Text only.`, `The transcript below is still yours.`, `Show transcript`, `Start the quiz`. It does not show `Ditado: type what you hear` or `Play twice`. Show transcript reveals `guarda-chuva`. Start the quiz reveals `When does the weather improve?`. No page errors. No horizontal overflow at 375×812 or 1280×800. |
| P31 | Ditado with a mocked pt-PT voice | regression | `speechSynthesis` mock before page scripts | `/listen/radio-tempo-a2` shows `Play twice` (`aria-pressed` false, then true after click) and `Ditado: type what you hear`. Opening Ditado shows `Ditado · 1 / 5`. Typing `Bom dia.` shows `That's it.` Typing `nao` on the next sentence shows `Not quite.` and `Ditado · 2 / 5`. If the mock cannot be installed, BLOCKED, not a product FAIL. |
| P32 | Six bulletins | regression | Titles only | Each of the six routes shows its title: `O tempo da semana`, `Novos horários`, `Corte de água`, `Chega uma frente`, `A nova biblioteca`, `Semana da cultura`. Unknown `/listen/does-not-exist` shows `Bulletin not found.` |
| P33 | Practice listen and read counts | regression | Empty progress | `/practice` shows `Listen · 0/21`, `Practice set`, `locked until A2`, `Reading and writing, 75 minutes`, and `Read · 0/19`. |
| P34 | Writing-review Scene | regression | Online | `/read/read-tarefa-mensagem` shows `Escrever uma mensagem` and a link `Review it live in Conversas` whose href contains `escrita-mensagem`. `/speak/escrita-mensagem` shows `Revê a minha mensagem`, `Mostra-me a mensagem`, `As tuas correções`, `Falam de você`. `/speak/escrita-email` shows `Revê o meu e-mail` and `Mostra-me o e-mail`. |
| P35 | Postcard task has no live review | regression | same | `/read/read-tarefa-postal` shows `Escrever um postal` and `40–60` and does not show `Review it live in Conversas`. |
| P36 | CIPLE set locked | PR-focused | Empty progress | `/ciple` shows `CIPLE A2 practice`, `Prática, não é o exame oficial`, `Locked until Level A2 is complete.`, `Go to the path`, and `Listening practice set`. No overflow at 375. |
| P37 | CIPLE set unlocked | PR-focused | All 21 A2 lesson ids complete, including the four added by #286 | `/ciple` shows `75 min timer`, `Reading · 1 / 4`, `O talho`, `Where is the fish?`. Clicking `75 min timer` shows a `mm:ss` countdown and `aria-pressed="true"`. Choosing `At the stall next door` shows `That's it.` and `O peixe está na banca ao lado.` |
| P38 | CIPLE oral Scenes | regression | same | `/speak` shows `Prática, não é o exame oficial`. `/speak/exame-identificacao` shows `Exame oral: identificação` and `como se chama`. `/speak/exame-simulacao` shows `Exame oral: simulação` and `Em que posso ajudar`. `/speak/exame-atualidade` shows `Exame oral: atualidade` and `turismo em Lisboa`. Each body includes `Falam de você`. |
| P39a | Listening set locked | PR-focused | Empty progress. Same strings as the `79da214` failure | `/ciple/listening` HTTP 200 shows `CIPLE A2 listening practice`, `Prática, não é o exame oficial`, and `Locked until Level A2 is complete.` No page errors. |
| P39 | CIPLE listening set | PR-focused | A2 lessons complete. Same procedure as the `79da214` failure | Unlocked `/ciple/listening` shows `Station announcement`, `Reading set instead`, `How late is the train to Porto?`, and no `Play twice` button. Choosing `20 minutes` shows `That's it.` and `Atraso de vinte minutos.` Answering `20 minutes`, `After meals`, `Avoid unnecessary trips`, `For here`, `At 10 p.m.`, `A Segunda Circular` shows `Your result` and `6 / 6`. No overflow at 375. |
| P40 | Quiz rewrite | regression | same | On `/grammar/gram-b2-se-tivesse`, after the eight taught answers, q9 shows `Start with:` and `Se eu tivesse`. Typing `Se eu tivesse tempo, tinha ido à festa` shows `That's it.` No overflow at 375. |
| P41 | Palavras grades | regression | Three fresh contexts. Card `chat:guarda-chuva`. Browser local date | (a) ease 5, interval 30, reps 5, due today, then `I know this` → ease 6, interval 90, reps 6, lapses 0, due today+90, copy `1 felt ready` and `further out`. (b) Fresh card, `Again` → interval 0, ease 0, lapses 1, reps 0, due today, and the session does not show `Boa.`. (c) Fresh card, `Hard` → interval 1, ease 0, reps 1, lapses 0, copy `0 felt ready`. Buttons `Again`, `Hard`, `I know this` were visible. |
| P42 | Deployed bundle ids | regression | same | A same-origin JS chunk referenced from `/` contains `radio-tempo-a2`, `radio-cultura-b1`, `escrita-mensagem`, `escrita-email`, `exame-identificacao`, `exame-simulacao`, `exame-atualidade`, `read-tarefa-postal`, `ciple-a2-listening`, `Start with`, and `Ditado`. |
| P01 | A2 object pronouns | regression | SHA f3f5293 | `/grammar/gram-a2-pronomes` shows `Pronomes complemento`, `Compro-o`, `Vou comprá-lo`, `Eu o compro`, and `Start the drill`. No page errors. No horizontal overflow at 390×844. |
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
| P17 | B2 negociar | regression | same | `/lesson/b2-negociar` shows `Negociar`. `/speak/negociar` shows `Planear um fim de semana`. `/speak/trabalho-chat` requests `/scenes/shared-table.jpg`. |
| P18 | Reading leaflet | regression | same | `/read/read-bula` shows `A bula na caixa`, `paracetamol`, `Substância ativa`, `Princípio ativo`. `Check what stuck` opens `Maximum in 24 hours?`. |
| P19 | Split scene images | regression | same | `GET` of `texting.jpg`, `phone-call.jpg`, `centro-saude.jpg`, `shared-table.jpg` is 200 image and SHA-256 equals `public/scenes` in this checkout. `/scene/social-planos` requests `texting.jpg`. `/scene/social-marcar-encontro` requests `phone-call.jpg`. |
| P20 | Grammar and practice indexes | regression | same | `/grammar` shows `At least three on every level` and links `Pronomes complemento`, `Demonstrativos`, `Diminutivos`, `Mesóclise`, and `Perfeito composto do conjuntivo`. `/practice` shows `At least three drills`. |
| P21 | Progress by Level, empty | regression | Fresh context, no `bica.progress.v1` | `/me` shows `You`, `Progress by Level`, the empty lead, and accessible cells `A1, Lessons: 0 of 15 finished`, `A2, Lessons: 0 of 21 finished`, `A2, Gramática: 0 of 8 finished`, `A2, Rádio: 0 of 5 finished`, `A2, Uma página: 0 of 6 finished`, `B1, Gramática: 0 of 8 finished`, `B1, Rádio: 0 of 8 finished`, `B2, Gramática: 0 of 7 finished`, `C1, Gramática: 0 of 4 finished`, `C1, Rádio: 0 of 1 finished`, `A1, Uma página: 0 of 3 finished`, `B1, Uma página: 0 of 7 finished`, `B2, Rádio: 0 of 5 finished`. No page errors. No horizontal overflow at 390×844 or 375×812. |
| P22 | Progress by Level, seeded | regression | Completions for `a1-rotina`, `gram-b1-diminutivos`, `read-bula`, `radio-tempo-a2`, `read-tarefa-postal`, and unknown `not-a-real-id` | `/me` shows `A1, Lessons: 1 of 15 finished`, `B1, Gramática: 1 of 8 finished`, `B1, Uma página: 1 of 7 finished`, `A2, Lessons: 0 of 21 finished`, `A2, Rádio: 1 of 5 finished`, `A2, Uma página: 1 of 6 finished`. The unknown id is not shown as a level. `/` shows `1/15 lessons` and `1/8 grammar`. |
| P23 | Home level totals | regression | Empty progress | `/` shows `Portuguese in sips.` and `Today`, plus `0/15 lessons`, `0/5 grammar`, `0/21 lessons`, `0/9 lessons`, `0/5 lessons`, `0/3 lessons`, and `0/4 grammar`. |
| P24 | About shows the build | regression | same | `/about` shows `Version f3f5293`. The previous run expected `Version 79da214` because that was the build under test. This run’s build id is the first 7 characters of `f3f52938b4151290d8331d81dc66eaba59d71b00`. |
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
| R10 | Chat and review gates | regression | Server fn ids from `scripts/chat-smoke.mjs` (unchanged by #278) | Both no-token POSTs return 403 and a body containing `challenge_required`. |
| R11 | PWA shell | regression | same | `GET /sw.js` 200 javascript and body contains `precache`. Manifest 200 JSON with `name` and `icons`. A service worker registers on `/`. |
| R12 | Offline drill | regression | SW registered, then context offline | Reloading `/grammar/gram-b1-diminutivos` while offline still shows `Diminutivos`. |
| R12b | Offline bulletin | regression | Same context, after an online visit | Reloading `/listen/radio-tempo-a2` while offline still shows `O tempo da semana`. |
| R12c | Offline written set | PR-focused | Same context, after an online visit of `/ciple` | Reloading `/ciple` while offline still shows `CIPLE A2 practice`. |
| R12d | Offline listening set | PR-focused | Same context, after an online visit of `/ciple/listening` | Reloading `/ciple/listening` while offline still shows `CIPLE A2 listening practice`. |
| R13 | Security headers | regression | same | `GET /`, `GET /me`, and `GET /ciple` include HSTS, `x-frame-options: DENY`, nosniff, referrer-policy, permissions-policy, COOP, and a nonce CSP with `frame-src https://challenges.cloudflare.com`. |
| R14 | Existing scene images | regression | same | `GET /scenes/phone.jpg`, `street.jpg`, `padaria.jpg`, `terrace.jpg` are 200 images. |
| R15 | Page errors | regression | same | No uncaught pageerror on the main journey. A 404 console line for the intentional `/no-such-page` navigation is recorded and is not a product FAIL. |
| K01 | KPI sample | regression | Sequential samples, staging only | One row per stored `755a9ab` endpoint, plus the new routes in the header. Each row records p50/p95/p99, rps, error rate, average bytes, and any `server-timing` header. Compared with the thresholds and the cross-runner rule above. New routes are `no-baseline`. |


## New cases (this delta)

| ID | Title | Type | Preconditions | Expected result |
|----|-------|------|---------------|-----------------|
| N01 | No RUM ingest API | PR-focused | Staging | `GET` and `POST` of `/api/rum`, `/api/analytics`, `/api/pageview`, and `/api/routes` are not HTTP 2xx. Bodies do not contain `"ok":true`. A POST body `{"email":"learner@example.com","path":"/me"}` is not reflected. |
| N02 | Staging does not beacon | PR-focused | Fresh profile, `/` and `/me` | No request host contains `cloudflareinsights.com`. No `script[data-cf-beacon]`. No `set-cookie` on `GET /`, `GET /me`, `GET /ciple/b1`. |
| N03 | CSP still the ADR 0011 shape | PR-focused | `GET /`, `/me`, `/ciple`, `/ciple/b1`, `/ciple/b1-listening` | Each response has HSTS, `x-frame-options: DENY`, nosniff, referrer-policy, permissions-policy, COOP, and one CSP header (enforced or report-only) with a nonce, `frame-src https://challenges.cloudflare.com`, `script-src` containing `https://static.cloudflareinsights.com`, `connect-src` containing `https://cloudflareinsights.com`, `report-uri /api/csp-report`. `script-src` and `connect-src` do not contain `*`. |
| N04 | CSP report does not echo a payload | PR-focused | same | `POST /api/csp-report` with a JSON body that includes `email` `learner@example.com` is 204, `cache-control: no-store`, empty body, and the body does not contain that email. |
| N05 | Weekly recap empty | PR-focused | Fresh profile. Viewports 375×812 and 1280×800 | `/me` shows `This week`, `The last 7 days on this device`, `Just you — no leagues`, `Lessons finished`, `Palabras reviews`, `Streak`, `Personal goal`, `No goal`. It does not show `leaderboard`. No horizontal overflow. No page errors. |
| N06 | Personal goal stepper | PR-focused | Fresh profile | Clicking `More sessions per week` once shows `1 session / week` and `0 of 1 session this week.` Seven clicks shows `7 sessions / week` and the more button is disabled. `Fewer sessions per week` seven times returns `No goal`. After setting 3, reload keeps `3 sessions / week`. `localStorage` `bica.progress.v1` state `weeklyGoal` is 3. No POST to the origin during the clicks. |
| N07 | Recap counts this device | PR-focused | One lesson completed today and one card `lastGraded` today, streak 4 | `/me` shows Lessons finished `1`, Palabras reviews `1`, Streak `4d`. Setting the goal to 1 shows `1 of 1 session this week.` Body does not contain `leaderboard` or a rank against other people. |
| N08 | Review without lastGraded | PR-focused | A card with no `lastGraded`, no completions | Palabras reviews shows `0`. |
| N09 | Service Scenes wave 2 | PR-focused | Empty progress. 375 and desktop on the first scene | `/practice` shows `Cenas de serviço` and `O empadronamento`, `Trocar a carta de condução`, `A declaração de IRS`, `Um atendimento na Segurança Social`, plus the older `Marcar consulta` and `Pedir o NIF`. Each new `/scene/service-*` is HTTP 200 in the browser and shows its `titlePt`, the line `Queria`, and `Falam de você` is not required on the scripted scene page; the setting or lines are visible. Images: empadronamento `doorway.jpg`, imt `street.jpg`, irs `ticket.jpg`, segurança social `office.jpg`. No page errors. No overflow at 375 on `/scene/service-empadronamento`. |
| N10 | Service speak partners | PR-focused | same | `/speak/empadronamento`, `/speak/imt-carta`, `/speak/irs-declaracao`, `/speak/seguranca-social` each show the scene `titlePt`, `Falam de você`, and `você`. Not `Page not found`. |
| N11 | Paired A2 lessons | PR-focused | same | `/lesson/a2-empadronamento` shows `O empadronamento`. `/lesson/a2-imt` shows `A carta de condução`. `/lesson/a2-irs` shows `O IRS`. `/lesson/a2-seguranca-social` shows `A Segurança Social`. None is `Lesson not found`. |
| N12 | Six new bulletins | PR-focused | same | Routes show `Obras no prédio`, `Greve nos transportes`, `Campanha da gripe`, `A inflação desce um pouco`, `Prevenção de incêndios`, `Atrasos nos tribunais`. Unknown `/listen/does-not-exist` still shows `Bulletin not found.` |
| N13 | New bulletin, no pt-PT voice | PR-focused | `/listen/radio-economia-b2`, no speech mock. 375 and desktop | Shows `A inflação desce um pouco`, the no-voice note, `Show transcript`, `Start the quiz`. Does not show `Ditado: type what you hear` or `Play twice`. No overflow. No page errors. |
| N14 | New bulletin Ditado | PR-focused | pt-PT voice mock | `/listen/radio-economia-b2` shows `Play twice` and `Ditado: type what you hear`. Opening Ditado shows `Ditado · 1 /`. Typing `Bom dia.` shows `That's it.` Typing `nao` on the next sentence shows `Not quite.` If the mock cannot be installed, BLOCKED, not a product FAIL. |
| N15 | Condominium script is a real word | PR-focused | Show transcript on `/listen/radio-condominio-b1` | The transcript does not contain the glued non-word `tivermobília`. A spaced `tiver mobília` (or another real pt-PT spelling of the same sentence) is acceptable. |
| N16 | DIPLE SSR | PR-focused | No client progress | `GET /ciple/b1` is 200 and contains `DIPLE B1 practice`, `Prática, não é o exame oficial`, `Locked until Level B1 is complete.` It does not contain `CIPLE A2 practice`. `GET /ciple/b1-listening` is 200 and contains `DIPLE B1 listening practice` and the B1 lock, and does not contain `CIPLE A2 listening practice`. `GET /ciple` still contains `CIPLE A2 practice` and does not contain `DIPLE B1 practice`. `GET /ciple/not-a-b1-set` contains `Page not found`. |
| N17 | DIPLE locked UI | PR-focused | Empty progress. 375 and desktop | `/ciple/b1` shows `DIPLE B1 practice`, `Locked until Level B1 is complete.`, `Go to the path`, `Listening practice set`. No `Reunião de moradores`. No overflow. No page errors. |
| N18 | DIPLE locked navigation | PR-focused | Empty progress. 375 and 1280 | Direct `/ciple/b1-listening` keeps that URL and heading `DIPLE B1 listening practice` with the B1 lock. From `/ciple/b1`, clicking `Listening practice set` is a client navigation (no document request) to that URL and heading. Reload keeps it. Back returns to `/ciple/b1` and `DIPLE B1 practice`. Forward returns to the listening URL. `/ciple` still shows `CIPLE A2 practice` and does not show `DIPLE B1 practice`. |
| N19 | DIPLE unlocked written set | PR-focused | All 9 B1 lesson ids complete. 375 | `/ciple/b1` shows `Reunião de moradores`, `Reading · 1 / 4`, `100 min timer`. Clicking the timer shows a `mm:ss` countdown and `aria-pressed="true"`. Choosing `January 15 at 20:30` shows `That's it.` No overflow. |
| N20 | DIPLE listening 6/6 | PR-focused | Same B1 seed, no voice. 375 | `/ciple/b1-listening` shows `Platform change`, `Reading set instead`, `Which platform does the Faro train leave from now?`, and no `Play twice`. Answers `Platform nine`, `Visitors from abroad`, `15:00`, `ID document and proof of address`, `A front with rain and strong wind`, `Students and over-65s` show `Your result` and `6 / 6`. No overflow. |
| N21 | DIPLE playback | PR-focused | B1 seed, pt-PT voice mock | `/ciple/b1-listening` shows `Play the item twice`, click shows `Stop` and `aria-pressed="true"`, and `Reading set instead` stays hidden. If the mock cannot be installed, BLOCKED. |
| N22 | DIPLE oral scenes | PR-focused | same | `/speak/exame-b1-identificacao` shows `Exame oral B1 — identificação` and `Falam de você`. `/speak/exame-b1-simulacao` shows `Exame oral B1 — simulação` and `Em que posso ajudar`. `/speak/exame-b1-atualidade` shows `Exame oral B1 — atualidade` and `trabalho remoto`. Each includes `Prática, não é o exame oficial`. |
| N23 | Practice DIPLE card locked | PR-focused | Empty progress | `/practice` shows `DIPLE B1 practice`, `locked until B1`, and `100 minutes`. |
| N24 | Practice DIPLE card unlocked | PR-focused | B1 lessons complete | `/practice` shows `DIPLE B1 practice · unlocked` (the label text `unlocked`). |
| N25 | A2 stays locked without the new lessons | PR-focused | Only the 17 A2 ids from 755a9ab | `/ciple` still shows `Locked until Level A2 is complete.` and does not show `O talho`. |
| N26 | Offline new routes | PR-focused | Service worker, after an online visit | Offline reload of `/ciple/b1` shows `DIPLE B1 practice`. Offline reload of `/listen/radio-economia-b2` shows `A inflação desce um pouco`. Offline reload of `/scene/service-empadronamento` shows `O empadronamento`. |
| N27 | Deployed bundle ids for this delta | PR-focused | JS referenced by `/` | A same-origin chunk contains `service-empadronamento`, `radio-economia-b2`, `diple-b1`, `This week`, `Personal goal`. |

## Outcomes

Recorded after the run. Detail, expected versus actual, and evidence paths are in `report.md`.

- Verdict: RED. Recommendation: NO-GO. One product failure, N15 (`tivermobília` in the `radio-condominio-b1` transcript, suspected #287).
- Counts: 116 PASS, 1 FAIL, 0 BLOCKED, 1 SKIPPED (U02, repo browser-smoke path guard).
- Health: D01 and D02 both 30/30 sha `f3f52938b4151290d8331d81dc66eaba59d71b00` and version `de0bef8e-b625-42dc-8748-5b0a02d79bd7`.
- Repo suite: 637 pass, 0 fail, 34 skipped.
- KPIs: 83 rows, 0 confirmed regressions, 10 cross-runner trips, 27 new routes with no baseline, error rate 0, no `server-timing`.
- First-run mismatches that were test defects and then passed on rerun: P43a, P43b, N13, N18, N19, N20, N23, N24, N26a, N26b, N26c, N27. They are PASS in the report, not product failures.
