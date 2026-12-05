# Test Report

## Summary
- **Release / PR:** staging `79da214c01b0936470345a0e0e265be9860dbfdd` (worker version `1e107b6b-b565-4758-b915-4261e282933a`). Diff `2038f24..79da214` (9 commits): #267 Ditado in Rádio, #268 writing-review Scenes, #269 six Rádio bulletins, #270 trunk note, #271 CIPLE A2 practice set, #272 three oral Scenes, #273 CIPLE listening set, #275 Quiz `rewrite`, #276 Palavras grades to 365 days.
- **Environment:** https://bica-staging.appelgriebsch.workers.dev, 2026-12-05 UTC (about 19:07–19:25 CET). Checkout under test is `79da214`. Production was not contacted.
- **Baseline version for perf comparison:** stored `2038f24` rows (uploaded KPI file). Same-session comparison was not possible: preview hosts for worker version `f986b6b1-01c8-400a-a750-d1ccc837f830` returned 404, and `Cloudflare-Workers-Version-Overrides` left `/api/health` on `79da214`.
- **Version split:** settled. Start sample 30/30 `79da214` / `1e107b6b-b565-4758-b915-4261e282933a`. End sample 30/30 the same. The 20 KPI samples of `GET /api/health` were also all `79da214`. No other sha appeared. About shows `Version 79da214`.
- **Verdict:** `RED` (one product failure: the CIPLE listening set never mounts)
- **Counts:** 83 PASS, 2 FAIL, 0 BLOCKED, 1 SKIPPED (plan cases).
- **Recommendation:** **NO-GO** for promoting this staging build. Ditado, the six bulletins, the writing-review Scenes, the oral Scenes, the timed reading/writing set, Quiz rewrite, and the Palavras grades passed. `/ciple/listening` renders the practice-set page instead of the listening set, locked or unlocked.


## Test Results
| ID | Title | Type (PR-focused / regression) | Expected | Actual | Status | Evidence |
|----|-------|-------------------------------|----------|--------|--------|----------|
| D01 | Health split, start | regression | 30/30 sha 79da214… version 1e107b6b-… stage staging, cache-control no-store | 30/30 that pair; mismatches 0 | PASS | evidence/D01-health.json |
| D02 | Health split, end | regression | same, after the suite | 30/30 that pair; mismatches 0 | PASS | evidence/D02-health.json |
| D03 | Previous version unreachable | regression | Preview hosts 404; override header does not change sha | 4 preview hosts 404; override sha still 79da214… | PASS | evidence/D03.json |
| R07 | Health method and ping | regression | ping 204 no-store; POST health and POST ping 405 empty, allow GET, HEAD | Matched | PASS | evidence/R07.json |
| R08 | CSP report | regression | GET 405 allow POST; small POST 204; 8193-byte POST 413 | Matched | PASS | evidence/R08.json |
| R09 | Unknown API path | regression | Not health JSON; body contains Page not found | Matched | PASS | evidence/R09.txt |
| R10 | Chat and review gates | regression | Both no-token POSTs 403 challenge_required | Matched | PASS | evidence/R10.json |
| R11 | PWA shell assets | regression | sw.js 200 javascript with precache; manifest name and icons | sw 9179 bytes, precache true, manifest name Bica, 5 icons | PASS | evidence/R11.json |
| R13 | Security headers | regression | HSTS, DENY, nosniff, referrer, permissions, COOP, nonce CSP with Turnstile frame-src on /, /me, /ciple | All present | PASS | evidence/R13.json |
| R14 | Existing scene images | regression | phone, street, padaria, terrace are 200 images | Matched | PASS | evidence/R14.json |
| P19 | Split scene images match checkout | regression | Four jpgs 200 image and SHA-256 equals public/scenes | All four match | PASS | evidence/P19.json |
| P32a | New routes respond | PR-focused | New CIPLE, listen, speak, read, review, grammar routes HTTP 200; unknown bulletin body contains Bulletin not found | All matched | PASS | evidence/P32a.json |
| P25 | Deployed bundle still has the previous ids | regression | JS referenced by / contains the 2038f24 ids and Progress by Level | chunks 57; missing none | PASS | evidence/P25.json |
| P42 | Deployed bundle ids for this delta | PR-focused | JS chunks contain the new bulletin, scene, listening, Ditado, and Start with ids | missing none; curriculum, scenarios, ciple, listening, quiz-block, listen chunks | PASS | evidence/P42.json |
| P26 | Deleted SQL is not an asset | regression | GET /migrations/0001_auth.sql is not 200 with CREATE TABLE | Not a CREATE TABLE response | PASS | evidence/P26.txt |
| U01 | Repo unit and content tests | regression | bun run test exit 0 | exit 0; 608 pass, 0 fail, 34 skipped (Chromium not installed for in-repo browser tests; BICA_BUILT cases skipped because this run did not build) | PASS | evidence/unit-test.log |
| U02 | Repo browser-smoke against staging | regression | Exit 0 against staging, or SKIPPED if the browser binary or path guard blocks it | SKIPPED. Playwright browser binary is not installed (ignoreScripts). Message: Executable doesn't exist at chromium_headless_shell | SKIPPED | evidence/U02.log |
| K01 | KPI sample | regression | n≥20, 40 on threshold trips, error rate 0 on expected statuses, compare to stored 2038f24 | 56 rows, error rate 0, health samples sha 79da214. Three p95 threshold trips are cross-runner (see below) | PASS | kpis.json, evidence/kpi-comparison.json |
| R01 | Today home | regression | HTTP 200, visible Today \| Portuguese in sips.; no horizontal overflow; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [{"w":390,"scrollWidth":390,"clientWidth":390,"overflow":false},{"w":375,"scrollWidth":375,"clientWidth":375,"overflow":false}] | PASS | screenshots/home-mobile-375.png |
| R02a | Existing ser/estar drill | regression | HTTP 200, visible Ser e estar \| Start the drill; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R02b | Existing énclise drill | regression | HTTP 200, visible Énclise \| Chamo-me \| Start the drill; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R03 | Existing A1 lesson | regression | HTTP 200, visible Olá; without Lesson not found; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R04 | Existing aviso | regression | HTTP 200, visible Aviso; without Page not found; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R05a | Path | regression | HTTP 200, visible The path; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R05b | You shell | regression | HTTP 200, visible You; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R06a | Unknown drill | regression | HTTP 200, visible Drill not found; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R06b | Unknown lesson | regression | HTTP 200, visible Lesson not found; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R06c | Unknown page | regression | HTTP 200, visible Page not found; no page errors | status 404; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P01 | A2 object pronouns | regression | HTTP 200, visible Pronomes complemento \| Compro-o \| Vou comprá-lo \| Eu o compro \| Start the drill \| Portugal; no horizontal overflow; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [{"w":390,"scrollWidth":390,"clientWidth":390,"overflow":false}] | PASS | screenshots/gram-a2-pronomes.png |
| P02 | A1 demonstrativos drill | regression | Demonstrativos and Este café é meu; Start the drill reveals Pointing at my own cup | A1 · Gramática \|  \| Demonstrativos — este, esse, aquele \|  \| 8 min \|  \| QUIZ · 1 / 8 \|  \| Pointing at my own cup: '_____ café é meu.' (near me) \| Este \| Esse \| Aquele \| Isto \| (function(){var k="bica-module-reload";function stuck(m){return /importing a module script failed\|failed to fetch dynamically imported module\|failed t | PASS |  |
| P03 | A2 mais-que-perfeito | regression | HTTP 200, visible O mais-que-perfeito \| já tinha saído; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P04 | A2 indefinidos | regression | HTTP 200, visible Indefinidos \| Não vi ninguém; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P05 | B1 discurso indireto | regression | HTTP 200, visible O discurso indireto \| perguntou se; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P06 | B1 conjuntivo conjunções | regression | HTTP 200, visible conjunções \| para que; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P07 | B1 diminutivos quiz | regression | Diminutivos, cafezinho, Uma bica, Um cafezinho; small and fond shows That's it. | B1 · Gramática \|  \| Diminutivos e superlativos — -inho/-zinho, -ito, -íssimo \|  \| 10 min \|  \| QUIZ · 1 / 8 \|  \| uma casinha is a house that is… \| big \| small and fond \| old \| far away \|  \| That's it. \|  \| -inho = small + affection. \|  \| Next \| (function(){var k="bica-module-reload";function stuck(m){return /importing a module script fai | PASS | screenshots/gram-b1-diminutivos-quiz.png |
| P08 | B2 se tivesse page | regression | HTTP 200, visible Se eu tivesse \| Quem me dera; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P09 | B2 mesóclise | regression | HTTP 200, visible Mesóclise \| dir-lhe-ei; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P10 | B2 gerúndio | regression | HTTP 200, visible O gerúndio \| Chegando a casa \| estou a chegar; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P11 | B2 condicional composto page | regression | HTTP 200, visible teria vindo; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P12 | C1 tempos compostos | regression | HTTP 200, visible Perfeito composto do conjuntivo \| terá saído; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P13a | A1 rotina | regression | First step has A minha rotina and Levanto-me às sete e meia; Continue reaches Deito-me às onze and Eu me deito | A1 · A minha rotina \|  \| 12 min \|  \| Reflexive verbs carry -me — énclise \|  \| Levantar-se, vestir-se, deitar-se: in Portugal the pronoun hangs on the end of the verb — levanto-me, visto-me, deito-me. The drill gram-a1-enclise covers the full rule. Two habits: times of day take de or à (de manhã, à tarde, à noite), and frequency words sit near the verb — Às vezes levanto-me tarde, levanto-me tarde às vezes. On | PASS | screenshots/lesson-a1-rotina-ptnote.png |
| P13b | A1 parabéns | regression | HTTP 200, visible Parabéns!; without Lesson not found; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P14a | A2 papéis | regression | Papéis; Continue reaches Cartão de Cidadão and CPF | A2 · Papéis \|  \| 12 min \|  \| Words that work \|  \| Tap a card. Play the sound. Say it back. \|  \| o NIF (número de identificação fiscal) \|  \| neef \|  \| the NIF — tax number \|  \| Qual é o seu NIF? \| What's your NIF? \|  \| as Finanças \|  \| fee-NAN-sahsh \|  \| the tax office (Portugal) \|  \| Vou às Finanças tirar o NIF. \| I'm going to the tax office to g | PASS |  |
| P14b | Service NIF scene | regression | HTTP 200, visible Pedir o NIF \| Queria pedir o meu NIF; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS | screenshots/scene-pedir-nif.png |
| P14c | Speak pedir NIF | regression | HTTP 200, visible Pedir o NIF \| você; without Page not found; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P15a | A2 escola | regression | HTTP 200, visible A escola; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P15b | A2 comboio | regression | HTTP 200, visible Comboio e carro; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P16a | B1 bula lesson | regression | HTTP 200, visible A bula; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P16b | B1 prédio | regression | HTTP 200, visible O prédio; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P16c | B1 ambiente | regression | HTTP 200, visible O ambiente; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P17a | B2 negociar lesson | regression | HTTP 200, visible Negociar; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P17b | Speak negociar | regression | HTTP 200, visible Planear um fim de semana; without Page not found; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P17c | trabalho-chat uses shared-table.jpg | regression | The speak page requests /scenes/shared-table.jpg | /favicon.svg,/scenes/shared-table.jpg | PASS |  |
| P18 | Reading leaflet | regression | A bula na caixa, paracetamol, both leaflet terms; Check what stuck opens Maximum in 24 hours? | B1 · The leaflet (a bula) inside a box of medicine \|  \| A bula na caixa \|  \| 8 min \|  \| QUIZ · 1 / 4 \|  \| Maximum in 24 hours? \| 3 tablets \| 6 tablets \| 2 tablets \| Unlimited \| (function(){var k="bica-module-reload";function stuck(m){return /importing a module script failed\|failed to fetch dynamically imported module\|failed  | PASS | screenshots/read-bula.png |
| P19b | social-planos uses texting.jpg | regression | Scene text Marcar jantar and image texting.jpg | /favicon.svg,/scenes/texting.jpg | PASS |  |
| P19d | social-marcar-encontro uses phone-call.jpg | regression | Scene text and image phone-call.jpg | /favicon.svg,/scenes/phone-call.jpg | PASS |  |
| P20a | Grammar index | regression | HTTP 200, visible At least three on every level \| Pronomes complemento \| Demonstrativos \| Diminutivos \| Mesóclise \| Perfeito composto do conjuntivo; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P20b | Practice copy | regression | HTTP 200, visible At least three drills; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P33 | Practice listen and read counts | PR-focused | HTTP 200, visible Listen · 0/15 \| Practice set \| locked until A2 \| Reading and writing, 75 minutes \| Read · 0/15; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS | screenshots/practice-desktop.png |
| P21 | Progress by Level empty | regression | HTTP 200, visible You \| Progress by Level \| Nothing yet. Finish a lesson, drill, bulletin or page and it counts here. \| Lessons \| Gramática \| Rádio \| Uma página \| A1, Lessons: 0 of 15 finished \| A2, Lessons: 0 of 17 finished \| A2, Gramática: 0 of 8 finished \| A2, Rádio: 0 of 5 finished \| A2, Uma página: 0 of 6 finished \| B1, Gramática: 0 of 8 finished \| B1, Rádio: 0 of 5 finished \| B2, Gramática: 0 of 7 finished \| C1, Gramática: 0 of 4 finished \| C1, Rádio: 0 of 1 finished \| A1, Uma página: 0 of 3 finished; no horizontal overflow; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [{"w":390,"scrollWidth":390,"clientWidth":390,"overflow":false},{"w":375,"scrollWidth":375,"clientWidth":375,"overflow":false}] | PASS | screenshots/me-progress-mobile-375.png |
| P23 | Home level totals | regression | HTTP 200, visible Portuguese in sips. \| Today \| 0/15 lessons \| 0/5 grammar \| 0/17 lessons \| 0/9 lessons \| 0/5 lessons \| 0/3 lessons \| 0/4 grammar; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P24 | About build sha | regression | HTTP 200, visible Version 79da214; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS | screenshots/about.png |
| P30 | Ditado hidden without a pt-PT voice | PR-focused | No-voice page shows the note, transcript, and quiz; hides Ditado and Play twice; no overflow at 375 | ok true; overflow {"scrollWidth":375,"clientWidth":375,"overflow":false}; snippet No European Portuguese voice on this device. Text only. Install a Portuguese (Portugal) voice, e.g. espeak-ng pt-PT. \|  \| Hide \|  \| A2 · Antena 1 \|  \| O tempo da semana \|  \| 7 min \|  \| QUIZ · 1 / 4 \|  \| When does the weather improve? \| On Monday \| On Wednesday \| Only on Sunday \| It never improves \| (function(){va | PASS | screenshots/radio-tempo-a2-novoice-375.png |
| P32 | Six new bulletins | PR-focused | Six titles visible; unknown id shows Bulletin not found. | missing none; unknown has true | PASS |  |
| P36 | CIPLE set locked | PR-focused | HTTP 200, visible CIPLE A2 practice \| Prática, não é o exame oficial \| Locked until Level A2 is complete. \| Go to the path \| Listening practice set; no horizontal overflow; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [{"w":375,"scrollWidth":375,"clientWidth":375,"overflow":false}] | PASS | screenshots/ciple-locked-375.png |
| P39a | Listening set locked | PR-focused | HTTP 200, visible CIPLE A2 listening practice \| Prática, não é o exame oficial \| Locked until Level A2 is complete.; no page errors | status 200; missing [CIPLE A2 listening practice]; forbidden []; pageErrors none; overflow [] | FAIL |  |
| P34a | Writing task links to the Scene | PR-focused | Escrever uma mensagem and a link whose href contains escrita-mensagem | href /speak/escrita-mensagem | PASS | screenshots/read-tarefa-mensagem.png |
| P34b | Review my message | PR-focused | HTTP 200, visible Revê a minha mensagem \| Mostra-me a mensagem \| As tuas correções \| Falam de você; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS | screenshots/speak-escrita-mensagem.png |
| P34c | Review my email | PR-focused | HTTP 200, visible Revê o meu e-mail \| Mostra-me o e-mail \| Falam de você; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P35 | Postcard has no live review | PR-focused | HTTP 200, visible Escrever um postal \| 40–60; without Review it live in Conversas; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS | screenshots/read-tarefa-postal.png |
| P38a | Speak index practice label | PR-focused | HTTP 200, visible Prática, não é o exame oficial; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS | screenshots/speak-index.png |
| P38b | Oral identificação | PR-focused | HTTP 200, visible Exame oral: identificação \| como se chama \| Falam de você \| Prática, não é o exame oficial; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS | screenshots/speak-exame-identificacao.png |
| P38c | Oral simulação | PR-focused | HTTP 200, visible Exame oral: simulação \| Em que posso ajudar \| Falam de você; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P38d | Oral atualidade | PR-focused | HTTP 200, visible Exame oral: atualidade \| turismo em Lisboa \| Falam de você; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P22 | Progress by Level seeded | regression | A1, Lessons: 1 of 15 finished; B1, Gramática: 1 of 8 finished; B1, Uma página: 1 of 3 finished; A2, Lessons: 0 of 17 finished; A2, Rádio: 1 of 5 finished; A2, Uma página: 1 of 6 finished; home 1/15 lessons and 1/8 grammar | missing none; home true; errors none | PASS | screenshots/me-progress-seeded.png |
| P37 | CIPLE set unlocked | PR-focused | Unlocked set shows O talho, a live 75 min timer, and the first quiz accepts At the stall next door | ok true; overflow {"scrollWidth":375,"clientWidth":375,"overflow":false}; errors none | PASS | screenshots/ciple-unlocked-375.png |
| P39 | CIPLE listening set | PR-focused | Unlocked /ciple/listening shows Station announcement, the no-voice reading fallback, and a 6/6 result | url https://bica-staging.appelgriebsch.workers.dev/ciple/listening; Station announcement count 0; body Bica \| Today \| Path \| Practice \| You \|  \| 1d \|  \| PRÁTICA, NÃO É O EXAME OFICIAL \|  \| CIPLE A2 practice \| 75 min timer \|  \| READING · 1 / 4 · A NOTE ON THE BUTCHER'S COUNTER \|  \| O talho \|  \| Hoje há frango do campo e alheira. O peixe está na banca ao lado. \|  \| Querida? Diga o peso. Passo-lhe a conta no fim. Cartão ou dinheiro, tanto faz. \|  \| QUIZ · 1 / 3 \|  \| Where is the fish? \| Here \| At the stall next | FAIL | screenshots/ciple-listening-missing.png |
| P40 | Quiz rewrite | PR-focused | q9 shows Start with: Se eu tivesse; the accept string shows That's it. | overflow {"scrollWidth":375,"clientWidth":375,"overflow":false} | PASS | screenshots/rewrite-375.png |
| P41a | Palavras knew steps to 90 days | PR-focused | I know this updates the stored card and the session copy | stored {"interval":90,"ease":6,"due":"2027-03-05","reps":6,"lapses":0}; expected {"interval":90,"ease":6,"reps":6,"lapses":0,"due":"2027-03-05"}; textOk true; errors none | PASS | screenshots/P41a-375.png |
| P41b | Palavras again requeues | PR-focused | Again updates the stored card and the session copy | stored {"interval":0,"ease":0,"due":"2026-12-05","reps":0,"lapses":1}; expected {"interval":0,"ease":0,"reps":0,"lapses":1,"due":"2026-12-05"}; textOk true; errors none | PASS | screenshots/P41b-375.png |
| P41c | Palavras hard grows mildly | PR-focused | Hard updates the stored card and the session copy | stored {"interval":1,"ease":0,"due":"2026-12-06","reps":1,"lapses":0}; expected {"interval":1,"ease":0,"reps":1,"lapses":0,"due":"2026-12-06"}; textOk true; errors none | PASS | screenshots/P41c-375.png |
| P31 | Ditado with a mocked pt-PT voice | PR-focused | Play twice toggles aria-pressed; Bom dia. is That's it.; nao is Not quite.; Ditado · 1 / 5 then 2 / 5 | aria before null after true; overflow {"scrollWidth":375,"clientWidth":375,"overflow":false} | PASS | screenshots/ditado-375.png |
| R11b | Service worker registers | regression | A service worker registration exists on / | https://bica-staging.appelgriebsch.workers.dev/ active=true; pageErrors none | PASS |  |
| R12 | Offline /grammar/gram-b1-diminutivos | regression | Reloading /grammar/gram-b1-diminutivos offline still shows Diminutivos | You're offline. Lessons, review and audio still work. \|  \| Hide \|  \| B1 · Gramática \|  \| Diminutivos e superlativos — -inho/-zinho, -ito, -íssimo \|  \| 10 min \|  \| B1 · SMALL AND FOND WITH -INHO/-ZINHO/-ITO, VERY WITH -ÍSSIMO OR MUITO \|  \| Bocadinho, beijinhos, lin | PASS | screenshots/offline-diminutivos.png |
| R12b | Offline /listen/radio-tempo-a2 | PR-focused | Reloading /listen/radio-tempo-a2 offline still shows O tempo da semana | You're offline. Lessons, review and audio still work. \|  \| Hide \|  \| A2 · Antena 1 \|  \| O tempo da semana \|  \| 7 min \|  \| A FORECAST IS A RADIO STAPLE: DAYS, NUMBERS, AND WHAT TO WEAR (#253). \|  \| The week's weather \|  \| European Portuguese. Play it once — or twice —  | PASS | screenshots/offline-radio-tempo-a2.png |
| R15 | No uncaught page errors across the journey | regression | No pageerror events on the main context. A 404 console line for /no-such-page is not a product FAIL. | pageErrors none; console 1; 404-like 1; failed 0 | PASS | evidence/e2e-console.json |

## Failures Detail
### `P39a` — Listening set locked
- **Expected:** `/ciple/listening` with empty progress shows the heading `CIPLE A2 listening practice`, `Prática, não é o exame oficial`, and `Locked until Level A2 is complete.`
- **Actual:** HTTP 200. The URL stays `/ciple/listening`. The only heading is `CIPLE A2 practice`. The body is the practice-set lock card (`Locked until Level A2 is complete.` and `Finish the A2 path first — the set reuses its texts and tasks.`). The string `CIPLE A2 listening practice` is absent. No page error.
- **Evidence:** `evidence/e2e-results.json` (row P39a). The same shell is in `screenshots/ciple-listening-missing.png` (that shot is the unlocked visit; the locked visit is the same parent page).
- **Repro steps:**
  1. Open `https://bica-staging.appelgriebsch.workers.dev/ciple/listening` in a fresh browser profile.
  2. Read the heading and the card under `Prática, não é o exame oficial`.
- **Suspected cause (PR change):** `src/routeTree.gen.ts` parents `/ciple/listening` (`path: '/listening'`) on `CipleRoute`, which is `src/routes/ciple.tsx` from #271 (`2119e3a`). That component renders the practice set and has no `<Outlet />`. #273 (`7e72526`) added `src/routes/ciple/listening.tsx` as that child. `grammar.tsx`, `speak.tsx`, and `verbs.tsx` are Outlet-only layouts; this pair is not. The listening component never mounts. The chunk `listening-CRlvMstQ.js` is in the bundle (`evidence/P42.json`), so the module shipped and the route shell is what hides it.

### `P39` — CIPLE listening set
- **Expected:** With every A2 lesson marked complete, `/ciple/listening` shows `Station announcement`, the no-voice line `Reading set instead`, and after the six answers a result `6 / 6`.
- **Actual:** URL `https://bica-staging.appelgriebsch.workers.dev/ciple/listening`. `Station announcement` count 0. The page is the unlocked practice set: `75 min timer`, `READING · 1 / 4`, `O talho`, `Where is the fish?`.
- **Evidence:** `screenshots/ciple-listening-missing.png`, `evidence/e2e-results.json` (row P39).
- **Repro steps:**
  1. In local progress, mark all 17 A2 lesson ids complete (`a2-tempo` through `a2-comboio-carro`).
  2. Open `/ciple` and confirm `O talho` (this part passed, P37).
  3. Open `/ciple/listening`.
  4. The document is still the reading set, not the six listening items.
- **Suspected cause (PR change):** Same as P39a. #273's route is nested under the #271 page component, which does not render an outlet.

First-attempt misses that were test defects, then rerun against the written expectation:

- **R06c** required HTTP 200. Staging returns **404** with `Page not found`. The plan allows 404. Rerun PASS.
- **P22** read the home totals before the device progress had hydrated, so the server HTML still said `0/15`. Waiting for `1/15 lessons` then matched `1/15` and `1/8 grammar`. Rerun PASS.
- **P37** compared `Reading · 1 / 4` to `innerText`, which is uppercased by CSS (`READING · 1 / 4`). The source text is present. Rerun PASS, including the timer (`aria-pressed`) and the answer `At the stall next door` → `That's it.`


## Performance KPIs (backend)
| Endpoint | Method | Version | p50 (ms) | p95 (ms) | p99 (ms) | Throughput (req/s) | Error rate | Δ vs baseline |
|----------|--------|---------|----------|----------|----------|--------------------|------------|---------------|
| `GET /api/health` | GET | 79da214 | 11.34 | 32.4 | 69.35 | 52.81 | 0 | p95 -5.21 ms; rps +57.41%; err 0 |
| `GET /api/ping` | GET | 79da214 | 11.17 | 26.65 | 27.68 | 69.11 | 0 | p95 -16.37 ms; rps +38.86%; err 0 |
| `POST /api/health` | POST | 79da214 | 10.47 | 23.46 | 25.86 | 82.35 | 0 | p95 -4.75 ms; rps +18.3%; err 0 |
| `GET /api/csp-report` | GET | 79da214 | 10.52 | 14.11 | 23.03 | 87.95 | 0 | p95 -1.28 ms; rps +5.87%; err 0 |
| `POST /api/csp-report` | POST | 79da214 | 10.28 | 11.29 | 15.73 | 95.28 | 0 | p95 -7.52 ms; rps +34.48%; err 0 |
| `POST /_serverFn/a6c1db121df31c780863651ffdf226f842441dec27cf2216ec61f708eb327331` | POST | 79da214 | 11.24 | 14.08 | 20 | 83.91 | 0 | p95 -10.19 ms; rps +33.81%; err 0 |
| `POST /_serverFn/47bfa4d47f930add1773dbb7b4fd0f204baf8c45697d0c1c02954f772426ea64` | POST | 79da214 | 10.84 | 13.65 | 15.09 | 88.15 | 0 | p95 -3.87 ms; rps +24.22%; err 0 |
| `GET /` | GET | 79da214 | 18.04 | 22.93 | 23.03 | 53.8 | 0 | p95 -11.96 ms; rps +45.84%; err 0 |
| `GET /grammar/gram-a1-enclise` | GET | 79da214 | 14.72 | 18.66 | 20.24 | 65.49 | 0 | p95 -17.16 ms; rps +63.03%; err 0 |
| `GET /read/read-aviso-horario` | GET | 79da214 | 12.89 | 15.56 | 22.18 | 72.27 | 0 | p95 -41.25 ms; rps +99.53%; err 0 |
| `GET /sw.js` | GET | 79da214 | 13.7 | 19.61 | 24.7 | 68.71 | 0 | p95 -6.46 ms; rps +43.87%; err 0 |
| `GET /manifest.webmanifest` | GET | 79da214 | 13.5 | 15.75 | 28.06 | 70.36 | 0 | p95 -9.91 ms; rps +48.16%; err 0 |
| `GET /og.jpg` | GET | 79da214 | 14.29 | 23.11 | 36.14 | 60.41 | 0 | p95 -66.49 ms; rps +111.74%; err 0 |
| `GET /scenes/phone.jpg` | GET | 79da214 | 14.99 | 21.42 | 21.76 | 63.78 | 0 | p95 -43.48 ms; rps +108.36%; err 0 |
| `GET /scenes/street.jpg` | GET | 79da214 | 14.88 | 20 | 20.42 | 64.55 | 0 | p95 -19.87 ms; rps +51.31%; err 0 |
| `GET /scenes/padaria.jpg` | GET | 79da214 | 15.54 | 18.69 | 20.07 | 62 | 0 | p95 -15.32 ms; rps +33.33%; err 0 |
| `GET /scenes/terrace.jpg` | GET | 79da214 | 15.62 | 21.04 | 29.59 | 59.68 | 0 | p95 -13.32 ms; rps +39.34%; err 0 |
| `GET /lesson/a2-ctt-banco` | GET | 79da214 | 13.63 | 26.83 | 45.91 | 61.91 | 0 | p95 +5.07 ms; rps +12.5%; err 0; cross-runner |
| `GET /lesson/a2-telefone` | GET | 79da214 | 14.12 | 20.53 | 20.56 | 66.46 | 0 | p95 -14.46 ms; rps +39.53%; err 0 |
| `GET /lesson/a2-saude` | GET | 79da214 | 13.16 | 14.67 | 21.21 | 73.4 | 0 | p95 -9.1 ms; rps +47.09%; err 0 |
| `GET /lesson/a2-casa` | GET | 79da214 | 12.78 | 14.82 | 21.83 | 74.3 | 0 | p95 -17.63 ms; rps +61.49%; err 0 |
| `GET /lesson/a2-tempos-livres` | GET | 79da214 | 12.49 | 16.51 | 20.41 | 75.78 | 0 | p95 -3.4 ms; rps +30.7%; err 0 |
| `GET /lesson/a1-roupa` | GET | 79da214 | 12.9 | 17.4 | 22.84 | 72.94 | 0 | p95 -20.42 ms; rps +36.44%; err 0 |
| `GET /lesson/b1-trabalho-serio` | GET | 79da214 | 13.8 | 16.97 | 29.49 | 68.06 | 0 | p95 -13.26 ms; rps +38%; err 0 |
| `GET /grammar/gram-a2-comparativos` | GET | 79da214 | 13.52 | 15.48 | 40.94 | 66.28 | 0 | p95 -11.05 ms; rps +33.6%; err 0 |
| `GET /grammar/gram-b1-perfeito-composto` | GET | 79da214 | 13.9 | 18.32 | 32.27 | 66.27 | 0 | p95 -19.75 ms; rps +37.86%; err 0 |
| `GET /grammar/gram-b1-passiva` | GET | 79da214 | 14.07 | 18.57 | 50.83 | 61.34 | 0 | p95 -2.01 ms; rps +12.43%; err 0 |
| `GET /verbs/verb-a2-preterito` | GET | 79da214 | 14.99 | 22.19 | 37.5 | 60.24 | 0 | p95 -0.77 ms; rps +14.11%; err 0 |
| `GET /scene/scene-mercado` | GET | 79da214 | 14.99 | 25.35 | 32.33 | 60.08 | 0 | p95 -12.97 ms; rps +33.51%; err 0 |
| `GET /scene/service-marcar-consulta` | GET | 79da214 | 14.81 | 22.91 | 33.6 | 61.11 | 0 | p95 -16.01 ms; rps +32.13%; err 0 |
| `GET /speak/mercado` | GET | 79da214 | 13.6 | 27.64 | 35.85 | 63.63 | 0 | p95 +3.89 ms; rps +16.73%; err 0; cross-runner |
| `GET /speak/entrevista` | GET | 79da214 | 13.45 | 28.54 | 74.03 | 62.24 | 0 | p95 +3.98 ms; rps +10.69%; err 0; cross-runner |
| `GET /speak/reclamacao` | GET | 79da214 | 13.34 | 26.64 | 32.22 | 65.11 | 0 | p95 +1.4 ms; rps +22.16%; err 0 |
| `GET /speak/reuniao` | GET | 79da214 | 13.61 | 15.29 | 16.43 | 71.95 | 0 | p95 -11.09 ms; rps +44.42%; err 0 |
| `GET /speak/marcar-consulta` | GET | 79da214 | 12.66 | 15.37 | 34.64 | 71.23 | 0 | p95 -5.03 ms; rps +13.9%; err 0 |
| `GET /read/read-tarefa-mensagem` | GET | 79da214 | 13.22 | 22.43 | 28.77 | 68.5 | 0 | p95 -6.88 ms; rps +27.06%; err 0 |
| `GET /scenes/market.jpg` | GET | 79da214 | 17.64 | 43.89 | 47.13 | 39.46 | 0 | p95 -44.91 ms; rps +26.31%; err 0 |
| `GET /scenes/office.jpg` | GET | 79da214 | 15.43 | 39.97 | 41.9 | 53.23 | 0 | p95 -2.94 ms; rps +12.66%; err 0 |
| `GET /scenes/farmacia.jpg` | GET | 79da214 | 15.47 | 19.24 | 22.91 | 63.43 | 0 | p95 -5.65 ms; rps +36%; err 0 |
| `GET /ciple` | GET | 79da214 | 12.45 | 17.52 | 17.83 | 75.36 | 0 | no baseline |
| `GET /ciple/listening` | GET | 79da214 | 12.55 | 18.9 | 28.66 | 71.22 | 0 | no baseline |
| `GET /listen/radio-tempo-a2` | GET | 79da214 | 13.25 | 31.53 | 53.49 | 62.17 | 0 | no baseline |
| `GET /listen/radio-noticias-a2` | GET | 79da214 | 13.12 | 15.08 | 16.67 | 74.59 | 0 | no baseline |
| `GET /listen/radio-aviso-a2` | GET | 79da214 | 12.3 | 15.66 | 30.74 | 73.56 | 0 | no baseline |
| `GET /listen/radio-tempo-b1` | GET | 79da214 | 12.51 | 14.23 | 14.36 | 78.46 | 0 | no baseline |
| `GET /listen/radio-noticias-b1` | GET | 79da214 | 13.09 | 44.86 | 46.43 | 55.6 | 0 | no baseline |
| `GET /listen/radio-cultura-b1` | GET | 79da214 | 12.49 | 25.69 | 27.49 | 71.68 | 0 | no baseline |
| `GET /speak/escrita-mensagem` | GET | 79da214 | 12.86 | 17.02 | 18.1 | 75.32 | 0 | no baseline |
| `GET /speak/escrita-email` | GET | 79da214 | 13.81 | 17.16 | 29 | 68.32 | 0 | no baseline |
| `GET /speak/exame-identificacao` | GET | 79da214 | 13.23 | 20.11 | 35.11 | 66.02 | 0 | no baseline |
| `GET /speak/exame-simulacao` | GET | 79da214 | 13.31 | 15.42 | 38.1 | 67.43 | 0 | no baseline |
| `GET /speak/exame-atualidade` | GET | 79da214 | 13.39 | 15.39 | 15.49 | 74.01 | 0 | no baseline |
| `GET /read/read-tarefa-postal` | GET | 79da214 | 13.46 | 17.95 | 34.13 | 67.93 | 0 | no baseline |
| `GET /review` | GET | 79da214 | 15.17 | 20.14 | 25.69 | 63.61 | 0 | no baseline |
| `GET /grammar/gram-b2-se-tivesse` | GET | 79da214 | 13.09 | 18 | 24.81 | 71.39 | 0 | no baseline |
| `GET /grammar/gram-b2-condicional-composto` | GET | 79da214 | 13.55 | 18.04 | 141.59 | 49.23 | 0 | no baseline |

Host `bica-staging.appelgriebsch.workers.dev`, version `79da214`. Throughput is sequential `n / sum(seconds)`. Error means a status other than the expected one (204, 403, and 405 count as success). Comparison is the stored `2038f24` row. No `server-timing` header was observed on any sample. Edge colo on these samples was CMH. `GET /api/health` inside the KPI set was 20/20 sha `79da214`.

Rows that crossed `p95` up more than `min(10% of baseline p95, 100 ms)` were resampled to n=40. New routes have no baseline row.

### Regressions / Warnings
- **No confirmed KPI regression.** `2038f24` could not be measured in this session.
- Error rate is 0 on every row (no +0.5 percentage-point move). Throughput is not down more than 10% on any baseline row; it is up on every baseline row.
- Three rows trip the p95 rule by 3.89–5.07 ms and are labeled **cross-runner**:
  - `GET /lesson/a2-ctt-banco` p95 21.76 → 26.83 ms (n=40), rps +12.5%, bytes 13103 → 13593
  - `GET /speak/mercado` p95 23.75 → 27.64 ms (n=40), rps +16.73%, bytes 18464 → 18940
  - `GET /speak/entrevista` p95 24.56 → 28.54 ms (n=40), rps +10.69%, bytes 18677 → 19153
- Those routes are not in `2038f24..79da214`. HTML siblings with the same ~490-byte shell growth are faster than the stored file (for example `GET /lesson/a2-casa` p95 −17.63 ms, `GET /` p95 −11.96 ms). Identical-byte controls are faster too: `GET /api/ping` p95 43.02 → 26.65 ms, `GET /og.jpg` 89.6 → 23.11 ms, `GET /scenes/phone.jpg` 64.9 → 21.42 ms, both chat gates faster, error rate still 0. A 4–5 ms move on three untouched documents, while the rest of the shell and the byte-identical assets sped up, is runner variance against the stored file, not a regression in #267–#276.
- `GET /api/health` average size stays 127 bytes. `GET /og.jpg` stays 92853 bytes. `GET /scenes/phone.jpg` stays 283280 bytes.

## New Baseline
`kpis.json` in this artifact folder is the `79da214` measurement (56 rows: endpoint, method, version, host, samples, p50, p95, p99, throughput_rps, error_rate, avg_bytes). It is the baseline to carry forward. It is not a same-runner pair with the stored `2038f24` file. `evidence/kpi-comparison.json` records the threshold flags and the cross-runner label.

## Recommendation
**NO-GO** for the `79da214` staging build until `/ciple/listening` actually renders the listening set.

What passed, and should not be held up by the latency table: Ditado on `/listen/radio-tempo-a2` (hidden without a pt-PT voice; with a mocked pt-PT voice, `Play twice` toggles and `Bom dia.` matches), the six new bulletin titles, Practice counts `0/15`, the writing-review link and both Scenes, the postcard with no live-review link, the locked and unlocked CIPLE reading/writing set (timer and first quiz), the three oral Scenes, Quiz rewrite on `gram-b2-se-tivesse` q9, and Palavras Again / Hard / I know this (ease 5 → interval 90). Progress by Level totals moved to A2 Rádio 0 of 5 and A2 Uma página 0 of 6, and a seeded bulletin counts 1 of 5. Chat and review gates, CSP, security headers, offline reload of a new bulletin, and the previous 2038f24 journeys still pass. #270 has no separate UI.

Do not use the latency table as the block. The block is P39 / P39a.
