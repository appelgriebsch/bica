# Test Report

## Summary
- **Release / PR:** #278 `fix(#277): show the CIPLE listening set at /ciple/listening`, merge `755a9abb9c245c83b1d128fb368b2567aef32546` (worker version `e68147ae-a532-48ed-a255-f6a1a3e96b53`). Closes #277. The written set moved to `src/routes/ciple/index.tsx`. `src/routes/ciple.tsx` is an outlet layout. `/ciple/listening` is unchanged as a module and now mounts.
- **Environment:** https://bica-staging.appelgriebsch.workers.dev, 2026-12-05 UTC (about 19:35–19:54 UTC, 20:35–20:54 CET). Checkout under test is `755a9ab`. Production was not contacted.
- **Baseline version for perf comparison:** stored `79da214` rows (uploaded KPI file, worker version `1e107b6b-b565-4758-b915-4261e282933a`). Same-session comparison was not possible: preview hosts for that version returned 404, and `Cloudflare-Workers-Version-Overrides` left `/api/health` on `755a9ab` (D03).
- **Version split:** settled. Start sample 30/30 `755a9ab` / `e68147ae-a532-48ed-a255-f6a1a3e96b53`. End sample 30/30 the same. The 20 KPI samples of `GET /api/health` were also all `755a9ab`. No other sha appeared. About shows `Version 755a9ab`.
- **Verdict:** `GREEN` (all executed cases pass; no confirmed performance regression)
- **Counts:** 95 PASS, 0 FAIL, 0 BLOCKED, 1 SKIPPED (plan cases).
- **Recommendation:** **GO** for promoting this staging build. `/ciple/listening` renders the listening set, locked and unlocked, on a direct load, on a client navigation from `/ciple`, after reload, and after back/forward. `/ciple` still renders the written practice set.

## Test Results
| ID | Title | Type (PR-focused / regression) | Expected | Actual | Status | Evidence |
|----|-------|-------------------------------|----------|--------|--------|----------|
| D01 | Health split, start | regression | 30/30 sha 755a9abb9c245c83b1d128fb368b2567aef32546 version e68147ae-a532-48ed-a255-f6a1a3e96b53 stage staging, cache-control no-store | counts {"755a9abb9c245c83b1d128fb368b2567aef32546/e68147ae-a532-48ed-a255-f6a1a3e96b53": 30}; mismatches 0 | PASS | evidence/D01-health.json |
| D02 | Health split, end | regression | Same 30/30 pair after the suite | counts {"755a9abb9c245c83b1d128fb368b2567aef32546/e68147ae-a532-48ed-a255-f6a1a3e96b53": 30}; mismatches 0 | PASS | evidence/D02-health.json |
| R07 | Health method and ping | regression | GET/HEAD /api/ping 204 no-store; POST /api/health and POST /api/ping 405 allow GET, HEAD, empty body | ping GET 204 cc=no-store bytes=0; HEAD 204; POST health 405 allow=GET, HEAD bytes=0; POST ping 405 allow=GET, HEAD | PASS | evidence/R07.json |
| R08 | CSP report | regression | GET 405 allow POST; small POST 204 no-store; 8193-byte POST 413 | GET 405 allow=POST; POST 204 cc=no-store; big 413 | PASS | evidence/R08.json |
| R09 | Unknown API path | regression | Not a health JSON ok:true body; body contains Page not found | status 404 hasPage=true hasOk=false | PASS | evidence/R09.txt |
| R10 | Chat and review gates | regression | Both no-token POSTs are 403 and contain challenge_required | chat 403 {"t":10,"i":0,"p":{"k":["result"],"v":[{"t":10,"i":1,"p":{"k":["ok","error"],"v":[{"t":2,"s":3},{"t":1,"s":"challenge_required"}]},"o":0}]},"o":0}; review 403 {"t":10,"i":0,"p":{"k":["result"],"v":[{"t":10,"i":1,"p":{"k":["ok","error"],"v":[{"t":2,"s… | PASS | evidence/R10.json |
| R11 | PWA shell assets | regression | sw.js 200 javascript containing precache; manifest 200 JSON with name and icons | sw 200 text/javascript precache=true bytes=9207; manifest 200 name=Bica | PASS | evidence/R11.json |
| R13 | Security headers | regression | GET /, /me, and /ciple include HSTS, DENY, nosniff, referrer, permissions, COOP, nonce CSP with Turnstile frame-src | {"/":{"status":200,"missing":[],"xfo":"DENY","nosniff":true,"nonce":true,"frame":true},"/me":{"status":200,"missing":[],"xfo":"DENY","nosniff":true,"nonce":true,"frame":true},"/ciple":{"status":200,"missing":[],"xfo":"DENY","nosniff":true,"nonce":true,"frame"… | PASS | evidence/R13.json |
| R14 | Existing scene images | regression | Four existing scene jpgs are 200 image | [{"path":"/scenes/phone.jpg","status":200,"type":"image/jpeg","bytes":283280},{"path":"/scenes/street.jpg","status":200,"type":"image/jpeg","bytes":283360},{"path":"/scenes/padaria.jpg","status":200,"type":"image/jpeg","bytes":258116},{"path":"/scenes/terrace… | PASS | evidence/R14.json |
| P19 | Split scene images match checkout | regression | texting, phone-call, centro-saude, shared-table are 200 image and SHA-256 equals public/scenes | [{"name":"texting.jpg","status":200,"type":"image/jpeg","bytes":227798,"match":true,"sha256":"8d2d25af101c3f3ea9331e877632424a3731bccad955494d5995d51059e783c4"},{"name":"phone-call.jpg","status":200,"type":"image/jpeg","bytes":246982,"match":true,"sha256":"a2… | PASS | evidence/P19.json |
| P32a | New routes respond | regression | New CIPLE, listen, speak, read, review, and grammar routes are HTTP 200. Unknown bulletin body contains Bulletin not found. | [{"path":"/ciple","status":200,"bytes":13656,"serverTiming":null},{"path":"/ciple/listening","status":200,"bytes":12703,"serverTiming":null},{"path":"/listen/radio-tempo-a2","status":200,"bytes":15925,"serverTiming":null},{"path":"/listen/radio-noticias-a2","… | PASS | evidence/P32a.json |
| P25 | Deployed bundle still has the previous ids | regression | JS referenced by / contains gram-a2-pronomes, gram-b1-diminutivos, gram-b2-mesoclase, gram-c1-tempos-compostos, a1-rotina, read-bula, service-pedir-nif, b2-negociar, Progress by Level | chunks 58; missing none | PASS | evidence/P25.json |
| P42 | Deployed bundle ids for this delta | regression | JS referenced by / contains radio-tempo-a2, radio-cultura-b1, escrita-mensagem, escrita-email, exame-identificacao, exame-simulacao, exame-atualidade, read-tarefa-postal, ciple-a2-listening, Start with, Ditado | chunks 58; missing none | PASS | evidence/P42.json |
| P43a | SSR written set | PR-focused | GET /ciple 200 contains CIPLE A2 practice and the A2 lock, and does not contain CIPLE A2 listening practice | status 200 written=true lock=true listeningHeading=false bytes=13656 | PASS | evidence/P43.json |
| P43b | SSR listening set | PR-focused | GET /ciple/listening 200 contains the listening heading, the practice label, and the A2 lock, and does not contain CIPLE A2 practice | status 200 listening=true label=true lock=true writtenHeading=false bytes=12703 | PASS | evidence/P43.json |
| P43c | Unknown child under /ciple | PR-focused | GET /ciple/not-a-set contains Page not found and neither set (status may be 404) | status 404 notFound=true listening=false talho=false | PASS | evidence/P43.json |
| P43d | Index trailing slash | PR-focused | GET /ciple/ is 200 with the written heading, or a redirect to /ciple | status 307 location=/ciple written=false listening=false | PASS | evidence/P43.json |
| P43e | Listening security headers | PR-focused | GET /ciple/listening has HSTS, DENY, nosniff, referrer, permissions, COOP, and a nonce CSP with Turnstile frame-src | missing none xfo=DENY nonce=true frame=true | PASS | evidence/P43.json |
| P26 | Deleted SQL is not an asset | regression | GET /migrations/0001_auth.sql is not 200 with CREATE TABLE | status 404 create=false | PASS | evidence/P26.txt |
| D03 | Previous version unreachable | regression | Preview hosts do not serve 79da214; version override does not change the live sha. Fact, not a product defect. | override sha 755a9abb9c245c83b1d128fb368b2567aef32546; hosts 404,404,404,404 | PASS | evidence/D03.json |
| U01 | Repo unit and content tests | regression | bun run test exit 0, including the #277 render check and the outlet guard | exit 0; 610 pass, 0 fail, 34 skipped (644 tests). #277 listening/written render check ok; outlet guard ok | PASS | evidence/unit-test.log |
| U02 | Repo browser-smoke against staging | regression | Exit 0 against staging, or SKIPPED if the Playwright browser binary or path guard blocks it | SKIPPED. Playwright browser binary is not installed (ignoreScripts). Executable doesn't exist at chromium_headless_shell-1248 | SKIPPED | evidence/U02.log |
| R01 | Today home | regression | HTTP 200, visible Today / Portuguese in sips.; no horizontal overflow; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [{"w":390,"scrollWidth":390,"clientWidth":390,"overflow":false},{"w":375,"scrollWidth":375,"clientWidth":375,"overflow":false}] | PASS | screenshots/home-mobile-375.png |
| R02a | Existing ser/estar drill | regression | HTTP 200, visible Ser e estar / Start the drill; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R02b | Existing énclise drill | regression | HTTP 200, visible Énclise / Chamo-me / Start the drill; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R03 | Existing A1 lesson | regression | HTTP 200, visible Olá; without Lesson not found; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R04 | Existing aviso | regression | HTTP 200, visible Aviso; without Page not found; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R05a | Path | regression | HTTP 200, visible The path; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R05b | You shell | regression | HTTP 200, visible You; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R06a | Unknown drill | regression | HTTP 200, visible Drill not found; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R06b | Unknown lesson | regression | HTTP 200, visible Lesson not found; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R06c | Unknown page | regression | HTTP 200, visible Page not found; no page errors | status 404; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P01 | A2 object pronouns | regression | HTTP 200, visible Pronomes complemento / Compro-o / Vou comprá-lo / Eu o compro / Start the drill / Portugal; no horizontal overflow; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [{"w":390,"scrollWidth":390,"clientWidth":390,"overflow":false}] | PASS | screenshots/gram-a2-pronomes.png |
| P02 | A1 demonstrativos drill | regression | Demonstrativos and Este café é meu; Start the drill reveals Pointing at my own cup | A1 · Gramática / / Demonstrativos — este, esse, aquele / / 8 min / / QUIZ · 1 / 8 / / Pointing at my own cup: '_____ café é meu.' (near me) / Este / Esse / Aquele / Isto / (function(){var k="bica-module-reload";function stuck(m){return /importing a module scr… | PASS |  |
| P03 | A2 mais-que-perfeito | regression | HTTP 200, visible O mais-que-perfeito / já tinha saído; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P04 | A2 indefinidos | regression | HTTP 200, visible Indefinidos / Não vi ninguém; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P05 | B1 discurso indireto | regression | HTTP 200, visible O discurso indireto / perguntou se; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P06 | B1 conjuntivo conjunções | regression | HTTP 200, visible conjunções / para que; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P07 | B1 diminutivos quiz | regression | Diminutivos, cafezinho, Uma bica, Um cafezinho; small and fond shows That's it. | B1 · Gramática / / Diminutivos e superlativos — -inho/-zinho, -ito, -íssimo / / 10 min / / QUIZ · 1 / 8 / / uma casinha is a house that is… / big / small and fond / old / far away / / That's it. / / -inho = small + affection. / / Next / (function(){var k="bic… | PASS | screenshots/gram-b1-diminutivos-quiz.png |
| P08 | B2 se tivesse page | regression | HTTP 200, visible Se eu tivesse / Quem me dera; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P09 | B2 mesóclise | regression | HTTP 200, visible Mesóclise / dir-lhe-ei; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P10 | B2 gerúndio | regression | HTTP 200, visible O gerúndio / Chegando a casa / estou a chegar; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P11 | B2 condicional composto page | regression | HTTP 200, visible teria vindo; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P12 | C1 tempos compostos | regression | HTTP 200, visible Perfeito composto do conjuntivo / terá saído; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P13a | A1 rotina | regression | First step has A minha rotina and Levanto-me às sete e meia; Continue reaches Deito-me às onze and Eu me deito | A1 · A minha rotina / / 12 min / / Reflexive verbs carry -me — énclise / / Levantar-se, vestir-se, deitar-se: in Portugal the pronoun hangs on the end of the verb — levanto-me, visto-me, deito-me. The drill gram-a1-enclise covers the full rule. Two habits: ti… | PASS | screenshots/lesson-a1-rotina-ptnote.png |
| P13b | A1 parabéns | regression | HTTP 200, visible Parabéns!; without Lesson not found; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P14a | A2 papéis | regression | Papéis; Continue reaches Cartão de Cidadão and CPF | A2 · Papéis / / 12 min / / Words that work / / Tap a card. Play the sound. Say it back. / / o NIF (número de identificação fiscal) / / neef / / the NIF — tax number / / Qual é o seu NIF? / What's your NIF? / / as Finanças / / fee-NAN-sahsh / / the tax office … | PASS |  |
| P14b | Service NIF scene | regression | HTTP 200, visible Pedir o NIF / Queria pedir o meu NIF; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS | screenshots/scene-pedir-nif.png |
| P14c | Speak pedir NIF | regression | HTTP 200, visible Pedir o NIF / você; without Page not found; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P15a | A2 escola | regression | HTTP 200, visible A escola; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P15b | A2 comboio | regression | HTTP 200, visible Comboio e carro; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P16a | B1 bula lesson | regression | HTTP 200, visible A bula; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P16b | B1 prédio | regression | HTTP 200, visible O prédio; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P16c | B1 ambiente | regression | HTTP 200, visible O ambiente; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P17a | B2 negociar lesson | regression | HTTP 200, visible Negociar; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P17b | Speak negociar | regression | HTTP 200, visible Planear um fim de semana; without Page not found; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P17c | trabalho-chat uses shared-table.jpg | regression | The speak page requests /scenes/shared-table.jpg | /favicon.svg,/scenes/shared-table.jpg | PASS |  |
| P18 | Reading leaflet | regression | A bula na caixa, paracetamol, both leaflet terms; Check what stuck opens Maximum in 24 hours? | B1 · The leaflet (a bula) inside a box of medicine / / A bula na caixa / / 8 min / / QUIZ · 1 / 4 / / Maximum in 24 hours? / 3 tablets / 6 tablets / 2 tablets / Unlimited / (function(){var k="bica-module-reload";function stuck(m){return /importing a module sc… | PASS | screenshots/read-bula.png |
| P19b | social-planos uses texting.jpg | regression | Scene text Marcar jantar and image texting.jpg | /favicon.svg,/scenes/texting.jpg | PASS |  |
| P19d | social-marcar-encontro uses phone-call.jpg | regression | Scene text and image phone-call.jpg | /favicon.svg,/scenes/phone-call.jpg | PASS |  |
| P20a | Grammar index | regression | HTTP 200, visible At least three on every level / Pronomes complemento / Demonstrativos / Diminutivos / Mesóclise / Perfeito composto do conjuntivo; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P20b | Practice copy | regression | HTTP 200, visible At least three drills; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P33 | Practice listen and read counts | regression | HTTP 200, visible Listen · 0/15 / Practice set / locked until A2 / Reading and writing, 75 minutes / Read · 0/15; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS | screenshots/practice-desktop.png |
| P21 | Progress by Level empty | regression | HTTP 200, visible You / Progress by Level / Nothing yet. Finish a lesson, drill, bulletin or page and it counts here. / Lessons / Gramática / Rádio / Uma página / A1, Lessons: 0 of 15 finished / A2, Lessons: 0 of 17 finished / A2, Gramátic… | status 200; missing []; forbidden []; pageErrors none; overflow [{"w":390,"scrollWidth":390,"clientWidth":390,"overflow":false},{"w":375,"scrollWidth":375,"clientWidth":375,"overflow":false}] | PASS | screenshots/me-progress-mobile-375.png |
| P23 | Home level totals | regression | HTTP 200, visible Portuguese in sips. / Today / 0/15 lessons / 0/5 grammar / 0/17 lessons / 0/9 lessons / 0/5 lessons / 0/3 lessons / 0/4 grammar; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P24 | About build sha | regression | HTTP 200, visible Version 755a9ab; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS | screenshots/about.png |
| P30 | Ditado hidden without a pt-PT voice | regression | No-voice page shows the note, transcript, and quiz; hides Ditado and Play twice; no overflow at 375 | ok true; overflow {"scrollWidth":375,"clientWidth":375,"overflow":false}; snippet No European Portuguese voice on this device. Text only. Install a Portuguese (Portugal) voice, e.g. espeak-ng pt-PT. / / Hide / / A2 · Antena 1 / / O tempo da semana / / 7 min /… | PASS | screenshots/radio-tempo-a2-novoice-375.png |
| P32 | Six new bulletins | regression | Six titles visible; unknown id shows Bulletin not found. | missing none; unknown has true | PASS |  |
| P36 | CIPLE set locked | PR-focused | HTTP 200, visible CIPLE A2 practice / Prática, não é o exame oficial / Locked until Level A2 is complete. / Go to the path / Listening practice set; no horizontal overflow; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [{"w":375,"scrollWidth":375,"clientWidth":375,"overflow":false}] | PASS | screenshots/ciple-locked-375.png |
| P39a | Listening set locked | PR-focused | HTTP 200, visible CIPLE A2 listening practice / Prática, não é o exame oficial / Locked until Level A2 is complete.; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P44 | Locked listening navigation | PR-focused | Direct, client click, reload, back, and forward keep the listening set and the written set on their own URLs at 375 and desktop, with no document request on the click | [{"tag":"375","ok":true,"directStatus":200,"clientDocs":[],"clientUrl":"https://bica-staging.appelgriebsch.workers.dev/ciple/listening","reloadUrl":"https://bica-staging.appelgriebsch.workers.dev/ciple/listening","backPath":"/ciple","fwdUrl":"https://bica-sta… | PASS | evidence/P44.json |
| P34a | Writing task links to the Scene | regression | Escrever uma mensagem and a link whose href contains escrita-mensagem | href /speak/escrita-mensagem | PASS | screenshots/read-tarefa-mensagem.png |
| P34b | Review my message | regression | HTTP 200, visible Revê a minha mensagem / Mostra-me a mensagem / As tuas correções / Falam de você; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS | screenshots/speak-escrita-mensagem.png |
| P34c | Review my email | regression | HTTP 200, visible Revê o meu e-mail / Mostra-me o e-mail / Falam de você; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P35 | Postcard has no live review | regression | HTTP 200, visible Escrever um postal / 40–60; without Review it live in Conversas; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS | screenshots/read-tarefa-postal.png |
| P38a | Speak index practice label | regression | HTTP 200, visible Prática, não é o exame oficial; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS | screenshots/speak-index.png |
| P38b | Oral identificação | regression | HTTP 200, visible Exame oral: identificação / como se chama / Falam de você / Prática, não é o exame oficial; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS | screenshots/speak-exame-identificacao.png |
| P38c | Oral simulação | regression | HTTP 200, visible Exame oral: simulação / Em que posso ajudar / Falam de você; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P38d | Oral atualidade | regression | HTTP 200, visible Exame oral: atualidade / turismo em Lisboa / Falam de você; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P22 | Progress by Level seeded | regression | A1, Lessons: 1 of 15 finished; B1, Gramática: 1 of 8 finished; B1, Uma página: 1 of 3 finished; A2, Lessons: 0 of 17 finished; A2, Rádio: 1 of 5 finished; A2, Uma página: 1 of 6 finished; home 1/15 lessons and 1/8 grammar | missing none; home true; errors none | PASS | screenshots/me-progress-seeded.png |
| P37 | CIPLE set unlocked | PR-focused | Unlocked set shows O talho, a live 75 min timer, and the first quiz accepts At the stall next door | ok true; overflow {"scrollWidth":375,"clientWidth":375,"overflow":false}; errors none | PASS | screenshots/ciple-unlocked-375.png |
| P39 | CIPLE listening set | PR-focused | No-voice reading fallback, first answer Atraso de vinte minutos, result 6 / 6, no Play twice button | ok true; overflow {"scrollWidth":375,"clientWidth":375,"overflow":false}; snippet No European Portuguese voice on this device. Text only. Install a Portuguese (Portugal) voice, e.g. espeak-ng pt-PT. / / Hide / Bica / Today / Path / Practice / You / / 1d / / P… | PASS | screenshots/ciple-listening-result-375.png |
| P45 | Unlocked listening navigation | PR-focused | Unlocked /ciple stays the written set. /ciple/listening mounts Station announcement, the reading fallback, and 1 / 6. Back is a client navigation. History back/forward and reload keep the right page. No overflow at 375 or desktop. | written true; listen true; back true; hist https://bica-staging.appelgriebsch.workers.dev/ciple/listening; restored true; reload true; play 0; ov375 {"scrollWidth":375,"clientWidth":375,"overflow":false}; ovDesk {"scrollWidth":1280,"clientWidth":1280,"overflo… | PASS | screenshots/ciple-listening-unlocked-375.png |
| P46 | Listening playback with a pt-PT voice | PR-focused | Play twice is shown, aria-label Play the item twice, click shows Stop with aria-pressed true, and the reading fallback stays hidden | label Play the item twice; pressed true; readingFallback false; overflow {"scrollWidth":375,"clientWidth":375,"overflow":false} | PASS | screenshots/ciple-listening-play-375.png |
| P40 | Quiz rewrite | regression | q9 shows Start with: Se eu tivesse; the accept string shows That's it. | overflow {"scrollWidth":375,"clientWidth":375,"overflow":false} | PASS | screenshots/rewrite-375.png |
| P41a | Palavras knew steps to 90 days | regression | I know this updates the stored card and the session copy | stored {"interval":90,"ease":6,"due":"2027-03-05","reps":6,"lapses":0}; expected {"interval":90,"ease":6,"reps":6,"lapses":0,"due":"2027-03-05"}; textOk true; errors none | PASS | screenshots/P41a-375.png |
| P41b | Palavras again requeues | regression | Again updates the stored card and the session copy | stored {"interval":0,"ease":0,"due":"2026-12-05","reps":0,"lapses":1}; expected {"interval":0,"ease":0,"reps":0,"lapses":1,"due":"2026-12-05"}; textOk true; errors none | PASS | screenshots/P41b-375.png |
| P41c | Palavras hard grows mildly | regression | Hard updates the stored card and the session copy | stored {"interval":1,"ease":0,"due":"2026-12-06","reps":1,"lapses":0}; expected {"interval":1,"ease":0,"reps":1,"lapses":0,"due":"2026-12-06"}; textOk true; errors none | PASS | screenshots/P41c-375.png |
| P31 | Ditado with a mocked pt-PT voice | regression | Play twice toggles aria-pressed; Bom dia. is That's it.; nao is Not quite.; Ditado · 1 / 5 then 2 / 5 | aria before null after true; overflow {"scrollWidth":375,"clientWidth":375,"overflow":false} | PASS | screenshots/ditado-375.png |
| R11b | Service worker registers | regression | A service worker registration exists on / | https://bica-staging.appelgriebsch.workers.dev/ active=true; pageErrors none | PASS |  |
| R12 | Offline /grammar/gram-b1-diminutivos | regression | Reloading /grammar/gram-b1-diminutivos offline still shows Diminutivos | You're offline. Lessons, review and audio still work. / / Hide / / B1 · Gramática / / Diminutivos e superlativos — -inho/-zinho, -ito, -íssimo / / 10 min / / B1 · SMALL AND FOND WITH -INHO/-ZINHO/-ITO, VERY WITH -ÍSSIMO OR MUITO / / Bocadinho, beijinhos, lin | PASS | screenshots/offline-diminutivos.png |
| R12b | Offline /listen/radio-tempo-a2 | regression | Reloading /listen/radio-tempo-a2 offline still shows O tempo da semana | You're offline. Lessons, review and audio still work. / / Hide / / A2 · Antena 1 / / O tempo da semana / / 7 min / / A FORECAST IS A RADIO STAPLE: DAYS, NUMBERS, AND WHAT TO WEAR (#253). / / The week's weather / / European Portuguese. Play it once — or twice — | PASS | screenshots/offline-radio-tempo-a2.png |
| R12c | Offline /ciple | PR-focused | Reloading /ciple offline still shows CIPLE A2 practice | You're offline. Lessons, review and audio still work. / / Hide / Bica / Today / Path / Practice / You / CIPLE A2 practice / / PRÁTICA, NÃO É O EXAME OFICIAL / / Locked until Level A2 is complete. / / Finish the A2 path first — the set reuses its texts and tas… | PASS | screenshots/offline-ciple.png |
| R12d | Offline /ciple/listening | PR-focused | Reloading /ciple/listening offline still shows CIPLE A2 listening practice | You're offline. Lessons, review and audio still work. / / Hide / Bica / Today / Path / Practice / You / CIPLE A2 listening practice / / PRÁTICA, NÃO É O EXAME OFICIAL / / Locked until Level A2 is complete. / / Go to the path | PASS | screenshots/offline-ciple-listening.png |
| R15 | No uncaught page errors across the journey | regression | No pageerror events on the main context. A 404 console line for /no-such-page is not a product FAIL. | pageErrors none; console 1; 404-like 1; failed 0 | PASS | evidence/e2e-console.json |
| K01 | KPI sample | regression | n>=20, 40 on threshold trips, error rate 0 on expected statuses, compare to stored 79da214. Confirmed regressions fail the case | 56 rows, error rate 0, health samples 20/20 sha 755a9ab. 19 threshold trips, all cross-runner, 0 confirmed | PASS | kpis.json, evidence/kpi-comparison.json |


## Failures Detail
No product failure on the recorded run.

Earlier attempts that were test defects, then rerun against the written expectation:

- **P39, first execution.** `getByText("Atraso de vinte minutos.")` matched both the announcement paragraph and the explain line once the listening set actually mounted. Playwright's strict mode aborted the suite (`evidence/e2e-first-run.log`). The locator was narrowed to an exact match. The rerun shows `That's it.` and the explain line, then `6 / 6`.
- **P46, second execution.** The button's accessible name is the `aria-label` `Play the item twice`, not the visible words `Play twice`. The first locator waited for the visible words and timed out. The rerun clicks `Play the item twice`, and the button becomes `Stop` with `aria-pressed="true"`. A `TypeError` from assigning the test's plain mock object to `SpeechSynthesisUtterance.voice` is the mock, not a real `SpeechSynthesisVoice`. The control still toggles. Evidence: `evidence/P46-rerun.json`, `screenshots/ciple-listening-play-375.png`.
- **P44 / R15, second execution.** One minified React error #418 (text hydration mismatch) was recorded on the 375px pass of the locked navigation. Desktop in that same pass had no page error, and every URL, heading, client-navigation, reload, back, and forward check had already matched. An isolated rerun of those steps recorded 0 page errors (`evidence/P44-rerun.json`). The full suite rerun recorded 0 page errors (R15 PASS, P44 PASS). The #418 did not reproduce. It is not counted as a failure.

## Performance KPIs (backend)
| Endpoint | Method | Version | p50 (ms) | p95 (ms) | p99 (ms) | Throughput (req/s) | Error rate | Δ vs baseline |
|----------|--------|---------|----------|----------|----------|--------------------|------------|---------------|
| `GET /api/health` | GET | 755a9ab | 15.57 | 32.04 | 74.8 | 50.54 | 0 | p95 -0.36 ms; rps -4.3%; err 0 |
| `GET /api/ping` | GET | 755a9ab | 12.03 | 36.23 | 41.11 | 54.79 | 0 | p95 +9.58 ms; rps -20.72%; err 0; cross-runner |
| `POST /api/health` | POST | 755a9ab | 11.38 | 22.93 | 24.23 | 74.78 | 0 | p95 -0.53 ms; rps -9.19%; err 0 |
| `GET /api/csp-report` | GET | 755a9ab | 11.13 | 26.64 | 33.11 | 71.36 | 0 | p95 +12.53 ms; rps -18.86%; err 0; cross-runner |
| `POST /api/csp-report` | POST | 755a9ab | 11.18 | 34.51 | 62.44 | 64.55 | 0 | p95 +23.22 ms; rps -32.25%; err 0; cross-runner |
| `POST /_serverFn/a6c1db121df31c780863651ffdf226f842441dec27cf2216ec61f708eb327331` | POST | 755a9ab | 11.64 | 17.61 | 27.11 | 79.94 | 0 | p95 +3.53 ms; rps -4.73%; err 0; cross-runner |
| `POST /_serverFn/47bfa4d47f930add1773dbb7b4fd0f204baf8c45697d0c1c02954f772426ea64` | POST | 755a9ab | 11.29 | 13.93 | 15.29 | 84.65 | 0 | p95 +0.28 ms; rps -3.97%; err 0 |
| `GET /` | GET | 755a9ab | 18.95 | 24.02 | 25.93 | 52.88 | 0 | p95 +1.09 ms; rps -1.71%; err 0 |
| `GET /grammar/gram-a1-enclise` | GET | 755a9ab | 14.68 | 17.24 | 20.16 | 66.27 | 0 | p95 -1.42 ms; rps +1.19%; err 0 |
| `GET /read/read-aviso-horario` | GET | 755a9ab | 13.78 | 27.43 | 73.61 | 57.95 | 0 | p95 +11.87 ms; rps -19.81%; err 0; cross-runner |
| `GET /sw.js` | GET | 755a9ab | 13.36 | 17.04 | 34.79 | 67.46 | 0 | p95 -2.57 ms; rps -1.82%; err 0 |
| `GET /manifest.webmanifest` | GET | 755a9ab | 13.86 | 21.35 | 68.26 | 60.82 | 0 | p95 +5.6 ms; rps -13.56%; err 0; cross-runner |
| `GET /og.jpg` | GET | 755a9ab | 14.78 | 17.44 | 17.67 | 68.08 | 0 | p95 -5.67 ms; rps +12.7%; err 0 |
| `GET /scenes/phone.jpg` | GET | 755a9ab | 16.54 | 23.37 | 148.78 | 48.47 | 0 | p95 +1.95 ms; rps -24%; err 0; cross-runner |
| `GET /scenes/street.jpg` | GET | 755a9ab | 16.39 | 19.54 | 23.5 | 60.46 | 0 | p95 -0.46 ms; rps -6.34%; err 0 |
| `GET /scenes/padaria.jpg` | GET | 755a9ab | 16.37 | 24.92 | 38.85 | 56.18 | 0 | p95 +6.23 ms; rps -9.39%; err 0; cross-runner |
| `GET /scenes/terrace.jpg` | GET | 755a9ab | 15.61 | 18.31 | 20.45 | 63.4 | 0 | p95 -2.73 ms; rps +6.23%; err 0 |
| `GET /lesson/a2-ctt-banco` | GET | 755a9ab | 13.72 | 23.48 | 24.57 | 66.68 | 0 | p95 -3.35 ms; rps +7.7%; err 0 |
| `GET /lesson/a2-telefone` | GET | 755a9ab | 13.53 | 17.89 | 22.37 | 68.41 | 0 | p95 -2.64 ms; rps +2.93%; err 0 |
| `GET /lesson/a2-saude` | GET | 755a9ab | 13.33 | 16.48 | 23.9 | 72.56 | 0 | p95 +1.81 ms; rps -1.14%; err 0; cross-runner |
| `GET /lesson/a2-casa` | GET | 755a9ab | 12.92 | 31.48 | 164.32 | 53.99 | 0 | p95 +16.66 ms; rps -27.34%; err 0; cross-runner |
| `GET /lesson/a2-tempos-livres` | GET | 755a9ab | 13.04 | 15.4 | 20.26 | 73.56 | 0 | p95 -1.11 ms; rps -2.93%; err 0 |
| `GET /lesson/a1-roupa` | GET | 755a9ab | 12.68 | 16.94 | 17.27 | 75.01 | 0 | p95 -0.46 ms; rps +2.84%; err 0 |
| `GET /lesson/b1-trabalho-serio` | GET | 755a9ab | 13.44 | 15.11 | 27.07 | 71.16 | 0 | p95 -1.86 ms; rps +4.55%; err 0 |
| `GET /grammar/gram-a2-comparativos` | GET | 755a9ab | 14.23 | 21.33 | 78.21 | 59.27 | 0 | p95 +5.85 ms; rps -10.58%; err 0; cross-runner |
| `GET /grammar/gram-b1-perfeito-composto` | GET | 755a9ab | 14.28 | 20.02 | 22.9 | 65.94 | 0 | p95 +1.7 ms; rps -0.5%; err 0 |
| `GET /grammar/gram-b1-passiva` | GET | 755a9ab | 14.14 | 16.9 | 29.5 | 66.36 | 0 | p95 -1.67 ms; rps +8.18%; err 0 |
| `GET /verbs/verb-a2-preterito` | GET | 755a9ab | 15.32 | 22.25 | 27.46 | 62.09 | 0 | p95 +0.06 ms; rps +3.07%; err 0 |
| `GET /scene/scene-mercado` | GET | 755a9ab | 15.8 | 20.71 | 26.62 | 60.82 | 0 | p95 -4.64 ms; rps +1.23%; err 0 |
| `GET /scene/service-marcar-consulta` | GET | 755a9ab | 15.34 | 29.58 | 36.84 | 57.15 | 0 | p95 +6.67 ms; rps -6.48%; err 0; cross-runner |
| `GET /speak/mercado` | GET | 755a9ab | 13.73 | 16.19 | 16.34 | 71.06 | 0 | p95 -11.45 ms; rps +11.68%; err 0 |
| `GET /speak/entrevista` | GET | 755a9ab | 13.02 | 16.08 | 25.12 | 72.14 | 0 | p95 -12.46 ms; rps +15.91%; err 0 |
| `GET /speak/reclamacao` | GET | 755a9ab | 14.25 | 20.21 | 27.67 | 66.47 | 0 | p95 -6.43 ms; rps +2.09%; err 0 |
| `GET /speak/reuniao` | GET | 755a9ab | 13.86 | 16.09 | 30.09 | 68.31 | 0 | p95 +0.8 ms; rps -5.06%; err 0 |
| `GET /speak/marcar-consulta` | GET | 755a9ab | 13.66 | 14.9 | 15.01 | 73.62 | 0 | p95 -0.47 ms; rps +3.36%; err 0 |
| `GET /read/read-tarefa-mensagem` | GET | 755a9ab | 14.39 | 31.15 | 164.59 | 50.84 | 0 | p95 +8.72 ms; rps -25.78%; err 0; cross-runner |
| `GET /scenes/market.jpg` | GET | 755a9ab | 17.21 | 31.62 | 39.98 | 49 | 0 | p95 -12.27 ms; rps +24.18%; err 0 |
| `GET /scenes/office.jpg` | GET | 755a9ab | 14.86 | 28.13 | 36.69 | 59 | 0 | p95 -11.84 ms; rps +10.84%; err 0 |
| `GET /scenes/farmacia.jpg` | GET | 755a9ab | 16.06 | 27.93 | 121.3 | 51.07 | 0 | p95 +8.69 ms; rps -19.49%; err 0; cross-runner |
| `GET /ciple` | GET | 755a9ab | 13.4 | 19.37 | 30.97 | 70.89 | 0 | p95 +1.85 ms; rps -5.93%; err 0; cross-runner |
| `GET /ciple/listening` | GET | 755a9ab | 13.6 | 17.08 | 24.6 | 69.76 | 0 | p95 -1.82 ms; rps -2.05%; err 0 |
| `GET /listen/radio-tempo-a2` | GET | 755a9ab | 13.88 | 22.46 | 28.2 | 66.24 | 0 | p95 -9.07 ms; rps +6.55%; err 0 |
| `GET /listen/radio-noticias-a2` | GET | 755a9ab | 12.98 | 14.92 | 26.48 | 71.99 | 0 | p95 -0.16 ms; rps -3.49%; err 0 |
| `GET /listen/radio-aviso-a2` | GET | 755a9ab | 12.79 | 14.58 | 15.28 | 76.94 | 0 | p95 -1.08 ms; rps +4.59%; err 0 |
| `GET /listen/radio-tempo-b1` | GET | 755a9ab | 12.91 | 28.24 | 34.9 | 67.11 | 0 | p95 +14.01 ms; rps -14.47%; err 0; cross-runner |
| `GET /listen/radio-noticias-b1` | GET | 755a9ab | 13.51 | 16.57 | 20.09 | 71.66 | 0 | p95 -28.29 ms; rps +28.88%; err 0 |
| `GET /listen/radio-cultura-b1` | GET | 755a9ab | 13.12 | 19.05 | 28.63 | 68.47 | 0 | p95 -6.64 ms; rps -4.48%; err 0 |
| `GET /speak/escrita-mensagem` | GET | 755a9ab | 14.16 | 25.4 | 30.61 | 65.82 | 0 | p95 +8.38 ms; rps -12.61%; err 0; cross-runner |
| `GET /speak/escrita-email` | GET | 755a9ab | 13.28 | 16.57 | 37.34 | 67.48 | 0 | p95 -0.59 ms; rps -1.23%; err 0 |
| `GET /speak/exame-identificacao` | GET | 755a9ab | 13.64 | 15.38 | 25.81 | 69.14 | 0 | p95 -4.73 ms; rps +4.73%; err 0 |
| `GET /speak/exame-simulacao` | GET | 755a9ab | 14.06 | 26.12 | 159.64 | 54.24 | 0 | p95 +10.7 ms; rps -19.56%; err 0; cross-runner |
| `GET /speak/exame-atualidade` | GET | 755a9ab | 13.21 | 15.43 | 26.69 | 71.57 | 0 | p95 +0.04 ms; rps -3.3%; err 0 |
| `GET /read/read-tarefa-postal` | GET | 755a9ab | 13.81 | 16.48 | 19.74 | 70.17 | 0 | p95 -1.47 ms; rps +3.3%; err 0 |
| `GET /review` | GET | 755a9ab | 14.94 | 23.91 | 30.67 | 62.04 | 0 | p95 +3.77 ms; rps -2.47%; err 0; cross-runner |
| `GET /grammar/gram-b2-se-tivesse` | GET | 755a9ab | 13.27 | 16.7 | 17.73 | 72.42 | 0 | p95 -1.3 ms; rps +1.44%; err 0 |
| `GET /grammar/gram-b2-condicional-composto` | GET | 755a9ab | 13.52 | 14.32 | 32.5 | 69.65 | 0 | p95 -3.72 ms; rps +41.48%; err 0 |


Host `bica-staging.appelgriebsch.workers.dev`, version `755a9ab`. Throughput is sequential `n / sum(seconds)`. Error means a status other than the expected one (204, 403, and 405 count as success). Comparison is the stored `79da214` row. No `server-timing` header was observed on any sample. Edge colo on these samples was CMH. `GET /api/health` inside the KPI set was 20/20 sha `755a9abb9c245c83b1d128fb368b2567aef32546`.

Rows that crossed a threshold were resampled to n=40. The figures above are the resampled ones where a resample happened.

### Regressions / Warnings
- **No confirmed KPI regression.** `79da214` could not be measured in this session (D03).
- Error rate is 0 on every row (no +0.5 percentage-point move).
- Nineteen rows trip p95 or throughput and are labeled **cross-runner**. The movement is on untouched controls and on byte-identical responses, in the same direction (slower, lower sequential throughput):
  - `GET /api/ping` p95 26.65 → 36.23 ms (n=40), rps 69.11 → 54.79 (−20.72%), bytes 0
  - `GET /api/csp-report` p95 14.11 → 26.64 ms (n=40), rps −18.86%, bytes 0
  - `POST /api/csp-report` p95 11.29 → 34.51 ms (n=40), rps −32.25%, bytes 0
  - `GET /scenes/phone.jpg` rps −24% at the same 283280 bytes; `GET /scenes/farmacia.jpg` p95 +8.69 ms and rps −19.49% at the same 254763 bytes
  - `GET /og.jpg` stays 92853 bytes and does not trip. The control envelope is wide because ping and both CSP methods do trip.
- The only changed-byte row that trips is `GET /ciple`: p95 17.52 → 19.37 ms (n=40, +1.85 ms, limit 1.75 ms), rps −5.93% (under the 10% throughput rule), bytes 13435 → 13656. That p95 move is smaller than the control moves above, so it is cross-runner, not a confirmed regression. The extra bytes are the index document after the route split.
- `GET /ciple/listening`, the document #278 changes, does **not** trip: p95 18.9 → 17.08 ms, rps 71.22 → 69.76 (−2.05%), bytes 13858 → 12703. The smaller body is the listening lock card. On `79da214` this URL returned the written set.
- `GET /sw.js` is 9179 → 9207 bytes and does not trip (p95 19.61 → 17.04 ms). The precache list changed with the new route chunks. `GET /api/health` stays 127 bytes.

## New Baseline
`kpis.json` in this artifact folder is the `755a9ab` measurement (56 rows: endpoint, method, version, host, samples, p50, p95, p99, throughput_rps, error_rate, avg_bytes). It is the baseline to carry forward. It is not a same-runner pair with the stored `79da214` file. `evidence/kpi-comparison.json` records the threshold flags and the cross-runner label. `evidence/kpi-samples.json` has the raw sample times.

## Recommendation
**GO** for the `755a9ab` staging build.

What this release was for, and what passed: `/ciple/listening` shows `CIPLE A2 listening practice` in the server HTML and in the browser. Locked, it shows `Locked until Level A2 is complete.` and `Go to the path`. Unlocked, it shows `Station announcement`, `Aviso na estação`, `How late is the train to Porto?`, `1 / 6`, and the no-voice line `Reading set instead`. Choosing `20 minutes` shows `That's it.` and `Atraso de vinte minutos.` Finishing the six items shows `Your result` and `6 / 6`. There is no `Play twice` button without a pt-PT voice. With a mocked pt-PT voice, `Play the item twice` toggles to `Stop`.

`/ciple` still shows the written set: locked copy and `Listening practice set` at 375px, and unlocked `O talho`, the `75 min timer`, and `At the stall next door` → `That's it.` Clicking `Listening practice set` is a client navigation (no document request) to the listening heading. The Back link returns to the written set the same way. Reload, back, and forward keep the URL and the heading together, at 375px and at desktop width. Neither page overflows horizontally. An unknown child `/ciple/not-a-set` is `Page not found`. `/ciple/` still serves the written set. Security headers on `/ciple/listening` match the rest of the app. Offline reload still shows `CIPLE A2 practice` and `CIPLE A2 listening practice`.

The previous `79da214` failures P39a and P39 are closed. The repo suite is 610 passed, 0 failed, 34 skipped, including the new outlet guard and the `#277` render check. The journeys that passed on `79da214` passed again. Do not use the latency table as a block. The trips are cross-runner against the stored file.
