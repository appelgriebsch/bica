# Test plan — Bica staging at 755a9ab

- **Target:** https://bica-staging.appelgriebsch.workers.dev (staging Worker only; production is not contacted)
- **Tested SHA:** `755a9abb9c245c83b1d128fb368b2567aef32546` (worker version `e68147ae-a532-48ed-a255-f6a1a3e96b53`)
- **Checkout:** `755a9ab` (branch `cursor/staging-755a9ab-verify-439a` holds only `test-run/`). Diff under test is PR #278, merge `755a9ab`, parent `79da214`.
- **Previous version:** `79da214c01b0936470345a0e0e265be9860dbfdd` (worker version `1e107b6b-b565-4758-b915-4261e282933a`). KPI comparison uses the stored `79da214` rows. Same-session comparison is expected to be impossible: preview hosts 404 and `Cloudflare-Workers-Version-Overrides` does not change the sha (D03). A threshold trip is **cross-runner** when the same direction shows up on untouched controls or on assets whose average byte size matches the baseline. A trip isolated to a changed document, with those controls flat, is **confirmed**.
- **Repo suite:** `bun run test` (`node --test scripts/*.test.mjs`) at this checkout, including `scripts/outlet-guard.test.mjs` and the `#277` render check in `scripts/a11y.test.mjs`. `scripts/browser-smoke.mjs` allows an external host only with `BROWSER_ALLOW_EXTERNAL_HOST=1`. Extra Playwright for staging lives in `test-run/tests` and launches `/usr/bin/google-chrome`.
- **User-Agent:** a browser UA is required. A default Python urllib request is not used for the recorded suite (the pre-check used a browser UA as well).
- **Pre-check already observed before this plan was executed:** 30/30 `GET /api/health` were sha `755a9abb9c245c83b1d128fb368b2567aef32546`, version `e68147ae-a532-48ed-a255-f6a1a3e96b53`, stage `staging`, cache-control `no-store`, colo CMH. The run is not BLOCKED. D01 below is the recorded sample.

## PR in scope

| PR | Commit | What a user or API client can observe |
|----|--------|----------------------------------------|
| #278 | 755a9ab | Closes #277. `src/routes/ciple.tsx` is now an outlet layout (`<Outlet />` only). The written CIPLE A2 practice set moved to `src/routes/ciple/index.tsx` and stays at `/ciple` (route id `/ciple/`). `/ciple/listening` is unchanged as a module and must actually mount. No other child exists under `/ciple`. Listening content, the A2 lock, the timer, the voice fallback, Practice cards, and server function ids are untouched. `routeTree.gen.ts` lists both the index child and the listening child. |

The previous staging run on `79da214` failed P39a and P39 because the parent rendered the written set and never mounted the listening page. This plan re-runs those two cases with the same expected strings, then adds the navigation, SSR, unknown-child, playback, and offline cases the route split can break.

## KPI rule

At least 20 sequential samples for every endpoint in the stored `79da214` baseline (56 rows). If a row trips a threshold, resample that endpoint to 40 and report the n=40 figures. Throughput is `n / sum(sample seconds)`. A sample is an error only when the status is not the expected one (204, 403, and 405 count as success).

Flag against the stored `79da214` row when:

- p95 increase greater than `min(10% of baseline p95, 100 ms)`
- error rate up more than 0.5 percentage points
- throughput down more than 10%

Labeling:

- **ok** — no threshold trip
- **no-baseline** — not used this run; every sampled endpoint is in the stored file
- **cross-runner** — the trip is on a listed control (`GET /api/ping`, `POST /api/health`, both CSP methods, both chat gates) or on a response whose average byte size matches the baseline (identical-byte asset), or a changed document whose p95 increase is no larger than the largest p95 increase among those controls and identical-byte assets, and whose throughput drop (if any) is no worse than those same rows
- **confirmed** — a trip that is not explained by that envelope. An error-rate trip is confirmed unless the same status break appears on the controls

`GET /ciple` and `GET /ciple/listening` are in the baseline. Their HTML may change size because the listening document is no longer the written set. A byte-size change alone is not a KPI fail. Latency and error rate still use the thresholds above.

`server-timing` is recorded when the edge sends it. `GET /api/health` samples inside the KPI set must all be sha `755a9ab…`.

## Cases

Outcomes are filled after the run. A FAIL is rerun once. A reproduced failure is a product defect or a test defect, with repro steps and the suspected PR.

| ID | Title | Type | Preconditions | Expected result |
|----|-------|------|---------------|-----------------|
| D01 | Health split, start | regression | Staging up | 30 sequential `GET /api/health` are 200 JSON `ok:true`, `stage:"staging"`, `sha` exactly `755a9abb9c245c83b1d128fb368b2567aef32546`, `version` exactly `e68147ae-a532-48ed-a255-f6a1a3e96b53`, `cache-control: no-store`. Count of any other sha is 0. If another sha appears and `755a9ab` never settles, the run is BLOCKED. |
| D02 | Health split, end | regression | After the suite | Same as D01, a fresh 30 samples. |
| D03 | Previous version unreachable | regression | Previous worker version id `1e107b6b-b565-4758-b915-4261e282933a` | Preview hosts for that id return 404 or do not serve sha `79da214c01b0936470345a0e0e265be9860dbfdd`. Version-override header does not change `/api/health` sha away from `755a9ab…`. Recorded as a reachability fact, not a product FAIL. |
| U01 | Repo unit and content tests | regression | Checkout `755a9ab`, deps installed, Node 22 | `bun run test` exit 0. Includes `outlet-guard` (every `_addFileChildren` route renders `Outlet`) and the a11y check that a local `GET /ciple/listening` body contains `CIPLE A2 listening practice` while `GET /ciple` contains `CIPLE A2 practice`. |
| U02 | Repo browser-smoke against staging | regression | Chromium present | With `BROWSER_ALLOW_EXTERNAL_HOST=1` and a PNG path the script accepts, exit 0, HTTP 200, no page errors. If the path guard or the Playwright browser binary blocks it, SKIPPED with the script’s message. Not a product FAIL. |
| P43a | SSR written set | PR-focused | No client progress | `GET /ciple` is 200. Body contains `CIPLE A2 practice` and `Locked until Level A2 is complete.` Body does not contain `CIPLE A2 listening practice`. |
| P43b | SSR listening set | PR-focused | same | `GET /ciple/listening` is 200. Body contains `CIPLE A2 listening practice`, `Prática, não é o exame oficial`, and `Locked until Level A2 is complete.` Body does not contain `CIPLE A2 practice` (that string is not a substring of the listening heading). |
| P43c | Unknown child under /ciple | PR-focused | same | `GET /ciple/not-a-set` is not the written set and not the listening set. Body contains `Page not found`. It does not contain `CIPLE A2 listening practice` or `O talho`. Status may be 404. |
| P43d | Index trailing slash | PR-focused | same | `GET /ciple/` is 200, or a redirect whose location is `/ciple`. A 200 body contains `CIPLE A2 practice` and does not contain `CIPLE A2 listening practice`. |
| P43e | Listening security headers | PR-focused | same | `GET /ciple/listening` includes HSTS, `x-frame-options: DENY`, nosniff, referrer-policy, permissions-policy, COOP, and a nonce CSP with `frame-src https://challenges.cloudflare.com`. |
| P44 | Locked listening navigation | PR-focused | Fresh profile, empty progress. Viewports 375×812 and 1280×800 | Direct `GET` of `/ciple/listening` keeps that URL. The heading is `CIPLE A2 listening practice`. The card shows `Locked until Level A2 is complete.` and `Go to the path`. The body does not show `O talho` or `75 min timer`. No horizontal overflow. No page errors. From `/ciple`, clicking `Listening practice set` is a client navigation (no new document request for `/ciple/listening`) to that same heading and URL. Reload keeps the URL and the listening heading. Back returns to `/ciple` with heading `CIPLE A2 practice` and the `Listening practice set` link, without `Station announcement`. Forward returns to `/ciple/listening` and the listening heading. Both viewports. |
| P45 | Unlocked listening navigation | PR-focused | `localStorage` `bica.progress.v1` marks all 17 A2 lesson ids complete. Both viewports | Direct `/ciple` shows `O talho` and `75 min timer` and does not show `Station announcement`. Direct `/ciple/listening` shows URL `/ciple/listening`, heading `CIPLE A2 listening practice`, `Station announcement`, `Aviso na estação`, `How late is the train to Porto?`, `Reading set instead`, counter `1 / 6`, and no `Play twice` button. The Back link (`aria-label` Back, href `/ciple`) is a client navigation to the written set (`O talho`, heading `CIPLE A2 practice`). Back then forward restores `Station announcement` and the listening URL. Reload on `/ciple/listening` keeps `Station announcement`. No overflow. No page errors. |
| P46 | Listening playback with a pt-PT voice | PR-focused | Same A2 seed. `speechSynthesis.getVoices` returns one `lang: "pt-PT"`, `localService: true` voice, and `speak` does not end until the test releases it | `/ciple/listening` shows `Play twice` (`aria-label` `Play the item twice`) and does not show `Reading set instead`. Clicking it shows `Stop` and `aria-pressed="true"`. If `speechSynthesis` cannot be replaced, this case is BLOCKED with the mock error, not a product FAIL. |
| P30 | Ditado hidden without a pt-PT voice | regression | Fresh context, no speech mock | `/listen/radio-tempo-a2` shows `O tempo da semana`, `No European Portuguese voice on this device. Text only.`, `The transcript below is still yours.`, `Show transcript`, `Start the quiz`. It does not show `Ditado: type what you hear` or `Play twice`. Show transcript reveals `guarda-chuva`. Start the quiz reveals `When does the weather improve?`. No page errors. No horizontal overflow at 375×812 or 1280×800. |
| P31 | Ditado with a mocked pt-PT voice | regression | `speechSynthesis` mock before page scripts | `/listen/radio-tempo-a2` shows `Play twice` (`aria-pressed` false, then true after click) and `Ditado: type what you hear`. Opening Ditado shows `Ditado · 1 / 5`. Typing `Bom dia.` shows `That's it.` Typing `nao` on the next sentence shows `Not quite.` and `Ditado · 2 / 5`. If the mock cannot be installed, BLOCKED, not a product FAIL. |
| P32 | Six bulletins | regression | Titles only | Each of the six routes shows its title: `O tempo da semana`, `Novos horários`, `Corte de água`, `Chega uma frente`, `A nova biblioteca`, `Semana da cultura`. Unknown `/listen/does-not-exist` shows `Bulletin not found.` |
| P33 | Practice listen and read counts | regression | Empty progress | `/practice` shows `Listen · 0/15`, `Practice set`, `locked until A2`, `Reading and writing, 75 minutes`, and `Read · 0/15`. |
| P34 | Writing-review Scene | regression | Online | `/read/read-tarefa-mensagem` shows `Escrever uma mensagem` and a link `Review it live in Conversas` whose href contains `escrita-mensagem`. `/speak/escrita-mensagem` shows `Revê a minha mensagem`, `Mostra-me a mensagem`, `As tuas correções`, `Falam de você`. `/speak/escrita-email` shows `Revê o meu e-mail` and `Mostra-me o e-mail`. |
| P35 | Postcard task has no live review | regression | same | `/read/read-tarefa-postal` shows `Escrever um postal` and `40–60` and does not show `Review it live in Conversas`. |
| P36 | CIPLE set locked | PR-focused | Empty progress | `/ciple` shows `CIPLE A2 practice`, `Prática, não é o exame oficial`, `Locked until Level A2 is complete.`, `Go to the path`, and `Listening practice set`. No overflow at 375. |
| P37 | CIPLE set unlocked | PR-focused | A2 lessons complete | `/ciple` shows `75 min timer`, `Reading · 1 / 4`, `O talho`, `Where is the fish?`. Clicking `75 min timer` shows a `mm:ss` countdown and `aria-pressed="true"`. Choosing `At the stall next door` shows `That's it.` and `O peixe está na banca ao lado.` |
| P38 | CIPLE oral Scenes | regression | same | `/speak` shows `Prática, não é o exame oficial`. `/speak/exame-identificacao` shows `Exame oral: identificação` and `como se chama`. `/speak/exame-simulacao` shows `Exame oral: simulação` and `Em que posso ajudar`. `/speak/exame-atualidade` shows `Exame oral: atualidade` and `turismo em Lisboa`. Each body includes `Falam de você`. |
| P39a | Listening set locked | PR-focused | Empty progress. Same strings as the `79da214` failure | `/ciple/listening` HTTP 200 shows `CIPLE A2 listening practice`, `Prática, não é o exame oficial`, and `Locked until Level A2 is complete.` No page errors. |
| P39 | CIPLE listening set | PR-focused | A2 lessons complete. Same procedure as the `79da214` failure | Unlocked `/ciple/listening` shows `Station announcement`, `Reading set instead`, `How late is the train to Porto?`, and no `Play twice` button. Choosing `20 minutes` shows `That's it.` and `Atraso de vinte minutos.` Answering `20 minutes`, `After meals`, `Avoid unnecessary trips`, `For here`, `At 10 p.m.`, `A Segunda Circular` shows `Your result` and `6 / 6`. No overflow at 375. |
| P40 | Quiz rewrite | regression | same | On `/grammar/gram-b2-se-tivesse`, after the eight taught answers, q9 shows `Start with:` and `Se eu tivesse`. Typing `Se eu tivesse tempo, tinha ido à festa` shows `That's it.` No overflow at 375. |
| P41 | Palavras grades | regression | Three fresh contexts. Card `chat:guarda-chuva`. Browser local date | (a) ease 5, interval 30, reps 5, due today, then `I know this` → ease 6, interval 90, reps 6, lapses 0, due today+90, copy `1 felt ready` and `further out`. (b) Fresh card, `Again` → interval 0, ease 0, lapses 1, reps 0, due today, and the session does not show `Boa.`. (c) Fresh card, `Hard` → interval 1, ease 0, reps 1, lapses 0, copy `0 felt ready`. Buttons `Again`, `Hard`, `I know this` were visible. |
| P42 | Deployed bundle ids | regression | same | A same-origin JS chunk referenced from `/` contains `radio-tempo-a2`, `radio-cultura-b1`, `escrita-mensagem`, `escrita-email`, `exame-identificacao`, `exame-simulacao`, `exame-atualidade`, `read-tarefa-postal`, `ciple-a2-listening`, `Start with`, and `Ditado`. |
| P01 | A2 object pronouns | regression | SHA 755a9ab | `/grammar/gram-a2-pronomes` shows `Pronomes complemento`, `Compro-o`, `Vou comprá-lo`, `Eu o compro`, and `Start the drill`. No page errors. No horizontal overflow at 390×844. |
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
| P21 | Progress by Level, empty | regression | Fresh context, no `bica.progress.v1` | `/me` shows `You`, `Progress by Level`, the empty lead, and accessible cells `A1, Lessons: 0 of 15 finished`, `A2, Lessons: 0 of 17 finished`, `A2, Gramática: 0 of 8 finished`, `A2, Rádio: 0 of 5 finished`, `A2, Uma página: 0 of 6 finished`, `B1, Gramática: 0 of 8 finished`, `B1, Rádio: 0 of 5 finished`, `B2, Gramática: 0 of 7 finished`, `C1, Gramática: 0 of 4 finished`, `C1, Rádio: 0 of 1 finished`, `A1, Uma página: 0 of 3 finished`. No page errors. No horizontal overflow at 390×844 or 375×812. |
| P22 | Progress by Level, seeded | regression | Completions for `a1-rotina`, `gram-b1-diminutivos`, `read-bula`, `radio-tempo-a2`, `read-tarefa-postal`, and unknown `not-a-real-id` | `/me` shows `A1, Lessons: 1 of 15 finished`, `B1, Gramática: 1 of 8 finished`, `B1, Uma página: 1 of 3 finished`, `A2, Lessons: 0 of 17 finished`, `A2, Rádio: 1 of 5 finished`, `A2, Uma página: 1 of 6 finished`. The unknown id is not shown as a level. `/` shows `1/15 lessons` and `1/8 grammar`. |
| P23 | Home level totals | regression | Empty progress | `/` shows `Portuguese in sips.` and `Today`, plus `0/15 lessons`, `0/5 grammar`, `0/17 lessons`, `0/9 lessons`, `0/5 lessons`, `0/3 lessons`, and `0/4 grammar`. |
| P24 | About shows the build | regression | same | `/about` shows `Version 755a9ab`. The previous run expected `Version 79da214` because that was the build under test. This run’s build id is the first 7 characters of `755a9abb9c245c83b1d128fb368b2567aef32546`. |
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
| K01 | KPI sample | regression | Sequential samples, staging only | One row per stored `79da214` endpoint. Each row records p50/p95/p99, rps, error rate, average bytes. Compared with the thresholds and the cross-runner rule above. |

## Outcomes

Filled after the 2026-12-05 run against `755a9ab` only. Detail and evidence paths are in `report.md`.

| ID | Status | Outcome |
|----|--------|---------|
| D01 | PASS | 30/30 `755a9ab` / `e68147ae-a532-48ed-a255-f6a1a3e96b53` |
| D02 | PASS | 30/30 the same sha and version, after the suite |
| D03 | PASS | `79da214` preview hosts 404; version-override header did not change the sha |
| U01 | PASS | `bun run test` exit 0 (610 pass, 0 fail, 34 skipped), including `#277` and the outlet guard |
| U02 | SKIPPED | repo browser-smoke has no Playwright Chromium binary in this environment |
| P43a–P43e | PASS | SSR split, unknown child, trailing slash, listening security headers |
| P36, P37, P39a, P39 | PASS | Written set locked and unlocked; listening set locked and the 6/6 run |
| P44, P45, P46 | PASS | Client navigation, reload, back/forward, playback control. An earlier React #418 did not reproduce |
| P30–P35, P38, P40–P42 | PASS | Previous Ditado, bulletins, writing review, oral Scenes, rewrite, Palavras, bundle ids |
| P01–P26, R01–R15, R12b–R12d | PASS | Previous journeys, offline written set, offline listening set |
| K01 | PASS | Error rate 0. Nineteen threshold trips are cross-runner. None confirmed |

Counts: 95 PASS, 0 FAIL, 0 BLOCKED, 1 SKIPPED. Verdict GREEN, GO.
