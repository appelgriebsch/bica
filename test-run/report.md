# Test Report

## Summary
- **Release / PR:** #284 RUM page-view report, #285 weekly recap and Streak goal, #286 Service Scenes wave 2, #287 Rádio B1–B2 plus Ditado, #288 DIPLE B1 practice set. Merge `f3f52938b4151290d8331d81dc66eaba59d71b00` (worker version `de0bef8e-b625-42dc-8748-5b0a02d79bd7`).
- **Environment:** https://bica-staging.appelgriebsch.workers.dev, 2026-12-06 UTC (about 10:30–10:45 UTC). Checkout under test is `f3f5293`. Production was not contacted.
- **Baseline version for perf comparison:** stored `755a9ab` rows (worker version `e68147ae-a532-48ed-a255-f6a1a3e96b53`). Same-session comparison was not possible: preview hosts for that version returned 404, and `Cloudflare-Workers-Version-Overrides` left `/api/health` on `f3f5293` (D03).
- **Version split:** settled. Start sample 30/30 `f3f52938b4151290d8331d81dc66eaba59d71b00` / `de0bef8e-b625-42dc-8748-5b0a02d79bd7`. End sample 30/30 the same. The 20 KPI samples of `GET /api/health` were also all `f3f5293`. No other sha appeared.
- **Verdict:** `RED` (one product failure; no confirmed performance regression)
- **Counts:** 116 PASS, 1 FAIL, 0 BLOCKED, 1 SKIPPED (plan cases).
- **Recommendation:** **NO-GO** for promoting this staging build until the #287 bulletin script is corrected. Every functional journey that passed on `755a9ab` passed again, the new Service Scenes, weekly recap, DIPLE B1 set, and RUM/CSP checks passed, and no KPI trip is a confirmed regression. `Quem tivermobília` is not a word, and it is on the transcript learners read and hear.

## Test Results
| ID | Title | Type (PR-focused / regression) | Expected | Actual | Status | Evidence |
|----|-------|-------------------------------|----------|--------|--------|----------|
| D01 | Health split, start | regression | 30/30 sha f3f52938… version de0bef8e… stage staging cache-control no-store | counts {"f3f52938b4151290d8331d81dc66eaba59d71b00|de0bef8e-b625-42dc-8748-5b0a02d79bd7": 30}; mismatches 0 | PASS | evidence/D01-health.json |
| D02 | Health split, end | regression | Same 30/30 pair after the suite | counts {"f3f52938b4151290d8331d81dc66eaba59d71b00|de0bef8e-b625-42dc-8748-5b0a02d79bd7": 30}; mismatches 0 | PASS | evidence/D02-health.json |
| R07 | Health method and ping | regression | GET/HEAD /api/ping 204 no-store; POST /api/health and POST /api/ping 405 allow GET, HEAD, empty body | ping GET 204 cc=no-store bytes=0; HEAD 204; POST health 405 allow=GET, HEAD bytes=0; POST ping 405 allow=GET, HEAD | PASS | evidence/R07.json |
| R08 | CSP report | regression | GET 405 allow POST; small POST 204 no-store; 8193-byte POST 413 | GET 405 allow=POST; POST 204 cc=no-store; big 413 | PASS | evidence/R08.json |
| R09 | Unknown API path | regression | Not a health JSON ok:true body; body contains Page not found | status 404 hasPage=true hasOk=false | PASS | evidence/R09.txt |
| R10 | Chat and review gates | regression | Both no-token POSTs are 403 and contain challenge_required | chat 403 {"t":10,"i":0,"p":{"k":["result"],"v":[{"t":10,"i":1,"p":{"k":["ok","error"],"v":[{"t":2,"s":3},{"t":1,"s":"challenge_required"}]},"o":0}]},"o":0}; review 403 {"t":10,"i":0,"p":{"k":["result"],"v":[{"t":10,"i":1,"p":{"k":["ok","error"],"v":[{"t":2,"s":3},{"t":1,"s":"cha… | PASS | evidence/R10.json |
| R11 | PWA shell assets | regression | sw.js 200 javascript containing precache; manifest 200 JSON with name and icons | sw 200 text/javascript precache=true bytes=9333; manifest 200 name=Bica | PASS | evidence/R11.json |
| R13 | Security headers | regression | GET /, /me, and /ciple include HSTS, DENY, nosniff, referrer, permissions, COOP, nonce CSP with Turnstile frame-src | {"/":{"status":200,"missing":[],"xfo":"DENY","nosniff":true,"nonce":true,"frame":true},"/me":{"status":200,"missing":[],"xfo":"DENY","nosniff":true,"nonce":true,"frame":true},"/ciple":{"status":200,"missing":[],"xfo":"DENY","nosniff":true,"nonce":true,"frame":true}} | PASS | evidence/R13.json |
| R14 | Existing scene images | regression | Four existing scene jpgs are 200 image | [{"path":"/scenes/phone.jpg","status":200,"type":"image/jpeg","bytes":283280},{"path":"/scenes/street.jpg","status":200,"type":"image/jpeg","bytes":283360},{"path":"/scenes/padaria.jpg","status":200,"type":"image/jpeg","bytes":258116},{"path":"/scenes/terrace.jpg","status":200,"… | PASS | evidence/R14.json |
| P19 | Split scene images match checkout | regression | texting, phone-call, centro-saude, shared-table are 200 image and SHA-256 equals public/scenes | [{"name":"texting.jpg","status":200,"type":"image/jpeg","bytes":227798,"match":true,"sha256":"8d2d25af101c3f3ea9331e877632424a3731bccad955494d5995d51059e783c4"},{"name":"phone-call.jpg","status":200,"type":"image/jpeg","bytes":246982,"match":true,"sha256":"a2c8272528f68268ba7c20… | PASS | evidence/P19.json |
| P32a | New routes respond | regression | New CIPLE, listen, speak, read, review, and grammar routes are HTTP 200. Unknown bulletin body contains Bulletin not found. | [{"path":"/ciple","status":200,"bytes":13809,"serverTiming":null},{"path":"/ciple/listening","status":200,"bytes":12860,"serverTiming":null},{"path":"/listen/radio-tempo-a2","status":200,"bytes":15925,"serverTiming":null},{"path":"/listen/radio-noticias-a2","status":200,"bytes":… | PASS | evidence/P32a.json |
| P25 | Deployed bundle still has the previous ids | regression | JS referenced by / contains gram-a2-pronomes, gram-b1-diminutivos, gram-b2-mesoclase, gram-c1-tempos-compostos, a1-rotina, read-bula, service-pedir-nif, b2-negociar, Progress by Level | chunks 62; missing none | PASS | evidence/P25.json |
| P42 | Deployed bundle ids for this delta | regression | JS referenced by / contains radio-tempo-a2, radio-cultura-b1, escrita-mensagem, escrita-email, exame-identificacao, exame-simulacao, exame-atualidade, read-tarefa-postal, ciple-a2-listening, Start with, Ditado | chunks 62; missing none | PASS | evidence/P42.json |
| P43a | SSR written set | PR-focused | GET /ciple 200 contains CIPLE A2 practice and the A2 lock, and does not contain CIPLE A2 listening practice | Visible text contains the A2 lock. Raw HTML inserts <!-- --> around the interpolated level, so the first string match missed it. Rerun after stripping comments: lock true. | PASS | evidence/P43-rerun.json |
| P43b | SSR listening set | PR-focused | GET /ciple/listening 200 contains the listening heading, the practice label, and the A2 lock, and does not contain CIPLE A2 practice | Same comment-stripping rerun: listening heading, practice label, and A2 lock present; written heading absent. | PASS | evidence/P43-rerun.json |
| P43c | Unknown child under /ciple | PR-focused | GET /ciple/not-a-set contains Page not found and neither set (status may be 404) | status 404 notFound=true listening=false talho=false | PASS | evidence/P43.json |
| P43d | Index trailing slash | PR-focused | GET /ciple/ is 200 with the written heading, or a redirect to /ciple | status 307 location=/ciple written=false listening=false | PASS | evidence/P43.json |
| P43e | Listening security headers | PR-focused | GET /ciple/listening has HSTS, DENY, nosniff, referrer, permissions, COOP, and a nonce CSP with Turnstile frame-src | missing none xfo=DENY nonce=true frame=true | PASS | evidence/P43.json |
| P26 | Deleted SQL is not an asset | regression | GET /migrations/0001_auth.sql is not 200 with CREATE TABLE | status 404 create=false | PASS | evidence/P26.txt |
| D03 | Previous version unreachable | regression | Preview hosts do not serve 755a9ab; version override does not change the live sha. Fact, not a product defect. | override sha f3f52938b4151290d8331d81dc66eaba59d71b00; hosts 404,404,404,404 | PASS | evidence/D03.json |
| U01 | Repo unit and content tests | regression | bun run test exit 0 | exit 0; 637 pass, 0 fail, 34 skipped (671 tests) | PASS | evidence/unit-test.log |
| U02 | Repo browser-smoke against staging | regression | Exit 0, or SKIPPED if the path guard or Playwright browser blocks it | SKIPPED. screenshot path must be under /workspace. Not a product failure. | SKIPPED | evidence/U02.log |
| R01 | Today home | regression | HTTP 200, visible Today | Portuguese in sips.; no horizontal overflow; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [{"w":390,"scrollWidth":390,"clientWidth":390,"overflow":false},{"w":375,"scrollWidth":375,"clientWidth":375,"overflow":false}] | PASS | screenshots/home-mobile-375.png |
| R02a | Existing ser/estar drill | regression | HTTP 200, visible Ser e estar | Start the drill; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R02b | Existing énclise drill | regression | HTTP 200, visible Énclise | Chamo-me | Start the drill; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R03 | Existing A1 lesson | regression | HTTP 200, visible Olá; without Lesson not found; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R04 | Existing aviso | regression | HTTP 200, visible Aviso; without Page not found; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R05a | Path | regression | HTTP 200, visible The path; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R05b | You shell | regression | HTTP 200, visible You; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R06a | Unknown drill | regression | HTTP 200, visible Drill not found; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R06b | Unknown lesson | regression | HTTP 200, visible Lesson not found; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| R06c | Unknown page | regression | HTTP 200, visible Page not found; no page errors | status 404; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P01 | A2 object pronouns | regression | HTTP 200, visible Pronomes complemento | Compro-o | Vou comprá-lo | Eu o compro | Start the drill | Portugal; no horizontal overflow; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [{"w":390,"scrollWidth":390,"clientWidth":390,"overflow":false}] | PASS | screenshots/gram-a2-pronomes.png |
| P02 | A1 demonstrativos drill | regression | Demonstrativos and Este café é meu; Start the drill reveals Pointing at my own cup | A1 · Gramática | | Demonstrativos — este, esse, aquele | | 8 min | | QUIZ · 1 / 8 | | Pointing at my own cup: '_____ café é meu.' (near me) | Este | Esse | Aquele | Isto | (function(){var k="bica-module-reload";function stuck(m){return /importing a module script failed|failed to… | PASS |  |
| P03 | A2 mais-que-perfeito | regression | HTTP 200, visible O mais-que-perfeito | já tinha saído; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P04 | A2 indefinidos | regression | HTTP 200, visible Indefinidos | Não vi ninguém; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P05 | B1 discurso indireto | regression | HTTP 200, visible O discurso indireto | perguntou se; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P06 | B1 conjuntivo conjunções | regression | HTTP 200, visible conjunções | para que; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P07 | B1 diminutivos quiz | regression | Diminutivos, cafezinho, Uma bica, Um cafezinho; small and fond shows That's it. | B1 · Gramática | | Diminutivos e superlativos — -inho/-zinho, -ito, -íssimo | | 10 min | | QUIZ · 1 / 8 | | uma casinha is a house that is… | big | small and fond | old | far away | | That's it. | | -inho = small + affection. | | Next | (function(){var k="bica-module-reload";fun… | PASS | screenshots/gram-b1-diminutivos-quiz.png |
| P08 | B2 se tivesse page | regression | HTTP 200, visible Se eu tivesse | Quem me dera; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P09 | B2 mesóclise | regression | HTTP 200, visible Mesóclise | dir-lhe-ei; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P10 | B2 gerúndio | regression | HTTP 200, visible O gerúndio | Chegando a casa | estou a chegar; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P11 | B2 condicional composto page | regression | HTTP 200, visible teria vindo; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P12 | C1 tempos compostos | regression | HTTP 200, visible Perfeito composto do conjuntivo | terá saído; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P13a | A1 rotina | regression | First step has A minha rotina and Levanto-me às sete e meia; Continue reaches Deito-me às onze and Eu me deito | A1 · A minha rotina | | 12 min | | Reflexive verbs carry -me — énclise | | Levantar-se, vestir-se, deitar-se: in Portugal the pronoun hangs on the end of the verb — levanto-me, visto-me, deito-me. The drill gram-a1-enclise covers the full rule. Two habits: times of day take de o… | PASS | screenshots/lesson-a1-rotina-ptnote.png |
| P13b | A1 parabéns | regression | HTTP 200, visible Parabéns!; without Lesson not found; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P14a | A2 papéis | regression | Papéis; Continue reaches Cartão de Cidadão and CPF | A2 · Papéis | | 12 min | | Words that work | | Tap a card. Play the sound. Say it back. | | o NIF (número de identificação fiscal) | | neef | | the NIF — tax number | | Qual é o seu NIF? | What's your NIF? | | as Finanças | | fee-NAN-sahsh | | the tax office (Portugal) | | Vou à… | PASS |  |
| P14b | Service NIF scene | regression | HTTP 200, visible Pedir o NIF | Queria pedir o meu NIF; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS | screenshots/scene-pedir-nif.png |
| P14c | Speak pedir NIF | regression | HTTP 200, visible Pedir o NIF | você; without Page not found; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P15a | A2 escola | regression | HTTP 200, visible A escola; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P15b | A2 comboio | regression | HTTP 200, visible Comboio e carro; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P16a | B1 bula lesson | regression | HTTP 200, visible A bula; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P16b | B1 prédio | regression | HTTP 200, visible O prédio; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P16c | B1 ambiente | regression | HTTP 200, visible O ambiente; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P17a | B2 negociar lesson | regression | HTTP 200, visible Negociar; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P17b | Speak negociar | regression | HTTP 200, visible Planear um fim de semana; without Page not found; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P17c | trabalho-chat uses shared-table.jpg | regression | The speak page requests /scenes/shared-table.jpg | /favicon.svg,/scenes/shared-table.jpg | PASS |  |
| P18 | Reading leaflet | regression | A bula na caixa, paracetamol, both leaflet terms; Check what stuck opens Maximum in 24 hours? | B1 · The leaflet (a bula) inside a box of medicine | | A bula na caixa | | 8 min | | QUIZ · 1 / 4 | | Maximum in 24 hours? | 3 tablets | 6 tablets | 2 tablets | Unlimited | (function(){var k="bica-module-reload";function stuck(m){return /importing a module script failed|failed t… | PASS | screenshots/read-bula.png |
| P19b | social-planos uses texting.jpg | regression | Scene text Marcar jantar and image texting.jpg | /favicon.svg,/scenes/texting.jpg | PASS |  |
| P19d | social-marcar-encontro uses phone-call.jpg | regression | Scene text and image phone-call.jpg | /favicon.svg,/scenes/phone-call.jpg | PASS |  |
| P20a | Grammar index | regression | HTTP 200, visible At least three on every level | Pronomes complemento | Demonstrativos | Diminutivos | Mesóclise | Perfeito composto do conjuntivo; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P20b | Practice copy | regression | HTTP 200, visible At least three drills; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P33 | Practice listen and read counts | regression | HTTP 200, visible Listen · 0/21 | Practice set | locked until A2 | Reading and writing, 75 minutes | Read · 0/19; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS | screenshots/practice-desktop.png |
| P21 | Progress by Level empty | regression | HTTP 200, visible You | Progress by Level | Nothing yet. Finish a lesson, drill, bulletin or page and it counts here. | Lessons | Gramática | Rádio | Uma página | A1, Lessons: 0 of 15 finished | A2, Lessons: 0 of 21 finished | A2, Gramática: 0 of 8 finished | A2, Rádio: 0 of 5 f… | status 200; missing []; forbidden []; pageErrors none; overflow [{"w":390,"scrollWidth":390,"clientWidth":390,"overflow":false},{"w":375,"scrollWidth":375,"clientWidth":375,"overflow":false}] | PASS | screenshots/me-progress-mobile-375.png |
| P23 | Home level totals | regression | HTTP 200, visible Portuguese in sips. | Today | 0/15 lessons | 0/5 grammar | 0/21 lessons | 0/9 lessons | 0/5 lessons | 0/3 lessons | 0/4 grammar; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P24 | About build sha | regression | HTTP 200, visible Version f3f5293; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS | screenshots/about.png |
| P30 | Ditado hidden without a pt-PT voice | regression | No-voice page shows the note, transcript, and quiz; hides Ditado and Play twice; no overflow at 375 | ok true; overflow {"scrollWidth":375,"clientWidth":375,"overflow":false}; snippet No European Portuguese voice on this device. Text only. Install a Portuguese (Portugal) voice, e.g. espeak-ng pt-PT. | | Hide | | A2 · Antena 1 | | O tempo da semana | | 7 min | | QUIZ · 1 / 4 | | … | PASS | screenshots/radio-tempo-a2-novoice-375.png |
| P32 | Six new bulletins | regression | Six titles visible; unknown id shows Bulletin not found. | missing none; unknown has true | PASS |  |
| P36 | CIPLE set locked | PR-focused | HTTP 200, visible CIPLE A2 practice | Prática, não é o exame oficial | Locked until Level A2 is complete. | Go to the path | Listening practice set; no horizontal overflow; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [{"w":375,"scrollWidth":375,"clientWidth":375,"overflow":false}] | PASS | screenshots/ciple-locked-375.png |
| P39a | Listening set locked | PR-focused | HTTP 200, visible CIPLE A2 listening practice | Prática, não é o exame oficial | Locked until Level A2 is complete.; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P44 | Locked listening navigation | PR-focused | Direct, client click, reload, back, and forward keep the listening set and the written set on their own URLs at 375 and desktop, with no document request on the click | [{"tag":"375","ok":true,"directStatus":200,"clientDocs":[],"clientUrl":"https://bica-staging.appelgriebsch.workers.dev/ciple/listening","reloadUrl":"https://bica-staging.appelgriebsch.workers.dev/ciple/listening","backPath":"/ciple","fwdUrl":"https://bica-staging.appelgriebsch.w… | PASS | evidence/P44.json |
| P34a | Writing task links to the Scene | regression | Escrever uma mensagem and a link whose href contains escrita-mensagem | href /speak/escrita-mensagem | PASS | screenshots/read-tarefa-mensagem.png |
| P34b | Review my message | regression | HTTP 200, visible Revê a minha mensagem | Mostra-me a mensagem | As tuas correções | Falam de você; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS | screenshots/speak-escrita-mensagem.png |
| P34c | Review my email | regression | HTTP 200, visible Revê o meu e-mail | Mostra-me o e-mail | Falam de você; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P35 | Postcard has no live review | regression | HTTP 200, visible Escrever um postal | 40–60; without Review it live in Conversas; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS | screenshots/read-tarefa-postal.png |
| P38a | Speak index practice label | regression | HTTP 200, visible Prática, não é o exame oficial; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS | screenshots/speak-index.png |
| P38b | Oral identificação | regression | HTTP 200, visible Exame oral: identificação | como se chama | Falam de você | Prática, não é o exame oficial; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS | screenshots/speak-exame-identificacao.png |
| P38c | Oral simulação | regression | HTTP 200, visible Exame oral: simulação | Em que posso ajudar | Falam de você; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P38d | Oral atualidade | regression | HTTP 200, visible Exame oral: atualidade | turismo em Lisboa | Falam de você; no page errors | status 200; missing []; forbidden []; pageErrors none; overflow [] | PASS |  |
| P22 | Progress by Level seeded | regression | A1, Lessons: 1 of 15 finished; B1, Gramática: 1 of 8 finished; B1, Uma página: 1 of 7 finished; A2, Lessons: 0 of 21 finished; A2, Rádio: 1 of 5 finished; A2, Uma página: 1 of 6 finished; home 1/15 lessons and 1/8 grammar | missing none; home true; errors none | PASS | screenshots/me-progress-seeded.png |
| P37 | CIPLE set unlocked | PR-focused | Unlocked set shows O talho, a live 75 min timer, and the first quiz accepts At the stall next door | ok true; overflow {"scrollWidth":375,"clientWidth":375,"overflow":false}; errors none | PASS | screenshots/ciple-unlocked-375.png |
| P39 | CIPLE listening set | PR-focused | No-voice reading fallback, first answer Atraso de vinte minutos, result 6 / 6, no Play twice button | ok true; overflow {"scrollWidth":375,"clientWidth":375,"overflow":false}; snippet No European Portuguese voice on this device. Text only. Install a Portuguese (Portugal) voice, e.g. espeak-ng pt-PT. | | Hide | Bica | Today | Path | Practice | You | | 1d | | PRÁTICA, NÃO É O EXAM… | PASS | screenshots/ciple-listening-result-375.png |
| P45 | Unlocked listening navigation | PR-focused | Unlocked /ciple stays the written set. /ciple/listening mounts Station announcement, the reading fallback, and 1 / 6. Back is a client navigation. History back/forward and reload keep the right page. No overflow at 375 or desktop. | written true; listen true; back true; hist https://bica-staging.appelgriebsch.workers.dev/ciple/listening; restored true; reload true; play 0; ov375 {"scrollWidth":375,"clientWidth":375,"overflow":false}; ovDesk {"scrollWidth":1280,"clientWidth":1280,"overflow":false}; errors no… | PASS | screenshots/ciple-listening-unlocked-375.png |
| P46 | Listening playback with a pt-PT voice | PR-focused | Play twice is shown, aria-label Play the item twice, click shows Stop with aria-pressed true, and the reading fallback stays hidden | label Play the item twice; pressed true; readingFallback false; overflow {"scrollWidth":375,"clientWidth":375,"overflow":false} | PASS | screenshots/ciple-listening-play-375.png |
| P40 | Quiz rewrite | regression | q9 shows Start with: Se eu tivesse; the accept string shows That's it. | overflow {"scrollWidth":375,"clientWidth":375,"overflow":false} | PASS | screenshots/rewrite-375.png |
| P41a | Palavras knew steps to 90 days | regression | I know this updates the stored card and the session copy | stored {"interval":90,"ease":6,"due":"2027-03-06","reps":6,"lapses":0,"lastGraded":"2026-12-06"}; expected {"interval":90,"ease":6,"reps":6,"lapses":0,"due":"2027-03-06"}; textOk true; errors none | PASS | screenshots/P41a-375.png |
| P41b | Palavras again requeues | regression | Again updates the stored card and the session copy | stored {"interval":0,"ease":0,"due":"2026-12-06","reps":0,"lapses":1,"lastGraded":"2026-12-06"}; expected {"interval":0,"ease":0,"reps":0,"lapses":1,"due":"2026-12-06"}; textOk true; errors none | PASS | screenshots/P41b-375.png |
| P41c | Palavras hard grows mildly | regression | Hard updates the stored card and the session copy | stored {"interval":1,"ease":0,"due":"2026-12-07","reps":1,"lapses":0,"lastGraded":"2026-12-06"}; expected {"interval":1,"ease":0,"reps":1,"lapses":0,"due":"2026-12-07"}; textOk true; errors none | PASS | screenshots/P41c-375.png |
| P31 | Ditado with a mocked pt-PT voice | regression | Play twice toggles aria-pressed; Bom dia. is That's it.; nao is Not quite.; Ditado · 1 / 5 then 2 / 5 | aria before null after true; overflow {"scrollWidth":375,"clientWidth":375,"overflow":false} | PASS | screenshots/ditado-375.png |
| R11b | Service worker registers | regression | A service worker registration exists on / | https://bica-staging.appelgriebsch.workers.dev/ active=true; pageErrors none | PASS |  |
| R12 | Offline /grammar/gram-b1-diminutivos | regression | Reloading /grammar/gram-b1-diminutivos offline still shows Diminutivos | You're offline. Lessons, review and audio still work. | | Hide | | B1 · Gramática | | Diminutivos e superlativos — -inho/-zinho, -ito, -íssimo | | 10 min | | B1 · SMALL AND FOND WITH -INHO/-ZINHO/-ITO, VERY WITH -ÍSSIMO OR MUITO | | Bocadinho, beijinhos, lin | PASS | screenshots/offline-diminutivos.png |
| R12b | Offline /listen/radio-tempo-a2 | regression | Reloading /listen/radio-tempo-a2 offline still shows O tempo da semana | You're offline. Lessons, review and audio still work. | | Hide | | A2 · Antena 1 | | O tempo da semana | | 7 min | | A FORECAST IS A RADIO STAPLE: DAYS, NUMBERS, AND WHAT TO WEAR (#253). | | The week's weather | | European Portuguese. Play it once — or twice — | PASS | screenshots/offline-radio-tempo-a2.png |
| R12c | Offline /ciple | PR-focused | Reloading /ciple offline still shows CIPLE A2 practice | You're offline. Lessons, review and audio still work. | | Hide | Bica | Today | Path | Practice | You | CIPLE A2 practice | | PRÁTICA, NÃO É O EXAME OFICIAL | | Locked until Level A2 is complete. | | Finish the A2 path first — the set reuses its texts and tasks. | | | PASS | screenshots/offline-ciple.png |
| R12d | Offline /ciple/listening | PR-focused | Reloading /ciple/listening offline still shows CIPLE A2 listening practice | You're offline. Lessons, review and audio still work. | | Hide | Bica | Today | Path | Practice | You | CIPLE A2 listening practice | | PRÁTICA, NÃO É O EXAME OFICIAL | | Locked until Level A2 is complete. | | Go to the path | PASS | screenshots/offline-ciple-listening.png |
| R15 | No uncaught page errors across the journey | regression | No pageerror events on the main context. A 404 console line for /no-such-page is not a product FAIL. | pageErrors none; console 1; 404-like 1; failed 0 | PASS | evidence/e2e-console.json |
| N01 | No RUM ingest API | PR-focused | GET and POST of /api/rum, /api/analytics, /api/pageview, /api/routes are not 2xx, do not echo the email, and are not ok:true | GET /api/rum 404 echo=false; POST /api/rum 404 echo=false; GET /api/analytics 404 echo=false; POST /api/analytics 404 echo=false; GET /api/pageview 404 echo=false; POST /api/pageview 404 echo=false; GET /api/routes 404 echo=false; POST /api/routes 404 echo=false | PASS | evidence/N01.json |
| N03 | CSP still the ADR 0011 shape | PR-focused | Security headers plus nonce CSP, beacon origins, report-uri /api/csp-report, no wildcard, no set-cookie | / missing=0 nonce=true beacon=true rum=true cookie=false; /me missing=0 nonce=true beacon=true rum=true cookie=false; /ciple missing=0 nonce=true beacon=true rum=true cookie=false; /ciple/b1 missing=0 nonce=true beacon=true rum=true cookie=false; /ciple/b1-listening missing=0 no… | PASS | evidence/N03.json |
| N04 | CSP report does not echo a payload | PR-focused | POST /api/csp-report with an email is 204 no-store and an empty body | status 204 cc no-store bytes 0 | PASS | evidence/N04.json |
| N16 | DIPLE SSR | PR-focused | B1 written and listening SSR locks; /ciple stays A2; unknown child is Page not found | b1 200 lis 200 a2 200 unk 404 | PASS | evidence/N16.json |
| N27 | Deployed bundle ids for this delta | PR-focused | A JS chunk referenced by / contains service-empadronamento, radio-economia-b2, diple-b1, This week, Personal goal | chunks 33; missing none. First scan stopped at 40 chunks. | PASS | evidence/N27-rerun.json |
| N02 | Staging does not beacon | PR-focused | No cloudflareinsights request and no data-cf-beacon script on / and /me | requests 0; scripts 0 | PASS | evidence/N02.json |
| N05 | Weekly recap empty | PR-focused | This week, personal goal No goal, no leaderboard, no overflow at 375 | missing none; overflow {"scrollWidth":375,"clientWidth":375,"overflow":false}; errors 0 | PASS | screenshots/weekly-empty-375.png |
| N06 | Personal goal stepper | PR-focused | Stepper reaches 7 (disabled), returns to No goal, reload keeps 3, no origin POST | at7 true; back0 true; stored 3; posts 0 | PASS | screenshots/weekly-goal-375.png |
| N07 | Recap counts this device | PR-focused | Lessons finished 1, Palabras reviews 1, Streak 4d, 1 of 1 session, no leaderboard | {"Streak":"4d","Lessons finished":"1","Palabras reviews":"1"}; session true | PASS | screenshots/weekly-counted-375.png |
| N08 | Review without lastGraded | PR-focused | A card with no lastGraded does not count as a Palabras review this week | Palabras reviews 0 | PASS |  |
| N23 | Practice DIPLE card locked | PR-focused | /practice shows DIPLE B1 practice, locked until B1, and 100 minutes | Eyebrow is CSS-uppercase, so innerText is 'DIPLE B1 PRACTICE · LOCKED UNTIL B1'. Case-insensitive match passes. Screenshot shows the card and 100 minutes. | PASS | screenshots/practice-diple-locked-desktop.png |
| N09 | Service Scenes wave 2 | PR-focused | Practice lists six service scenes; each new scene shows its title, a line, and its image; no overflow at 375 | missing DIPLE B1 practice | locked until B1 | Listen · 0/21; rows /scene/service-empadronamento:true/true/true; /scene/service-imt:true/true/true; /scene/service-irs:true/true/true; /scene/service-seguranca-social:true/true/true; overflow false | PASS | screenshots/scene-empadronamento-375.png |
| N10 | Service speak partners | PR-focused | Each partner shows titlePt, Falam de você, and você | /speak/empadronamento true; /speak/imt-carta true; /speak/irs-declaracao true; /speak/seguranca-social true | PASS | screenshots/speak-empadronamento.png |
| N11 | Paired A2 lessons | PR-focused | Four new A2 lessons show their titlePt and are not Lesson not found | /lesson/a2-empadronamento true; /lesson/a2-imt true; /lesson/a2-irs true; /lesson/a2-seguranca-social true | PASS | screenshots/lesson-empadronamento.png |
| N12 | Six new bulletins | PR-focused | Six titles visible; unknown id shows Bulletin not found. | Obras no prédio true; Greve nos transportes true; Campanha da gripe true; A inflação desce um pouco true; Prevenção de incêndios true; Atrasos nos tribunais true; unknown true | PASS |  |
| N13 | New bulletin, no pt-PT voice | PR-focused | No-voice note, transcript and quiz, no Ditado and no Play twice, no overflow | note true ditado false play false overflow false. First unstubbed run showed controls because a pt-PT voice had appeared. | PASS | screenshots/radio-economia-forced-novoice-375.png |
| N15 | Condominium script is a real word | PR-focused | Transcript does not contain the glued non-word tivermobília | transcript contains tivermobília | FAIL | screenshots/radio-condominio-transcript.png |
| N17 | DIPLE locked UI | PR-focused | Locked B1 card, no reading text, no overflow | overflow false/false | PASS | screenshots/diple-locked-375.png |
| N18 | DIPLE locked navigation | PR-focused | Client navigation, reload, back and forward keep the B1 written and listening URLs apart at 375 and desktop | Rerun waited for the heading. Client docs 0, back /ciple/b1, forward listening, both viewports. | PASS | evidence/N18-rerun.json |
| N25 | A2 stays locked without the new lessons | PR-focused | The previous 17 A2 lessons no longer unlock /ciple; the lock stays and O talho stays hidden | lock true talho false | PASS | screenshots/ciple-old17-still-locked.png |
| N26a | Offline /ciple/b1 | PR-focused | Offline reload still shows the page | Offline reload shows DIPLE B1 practice and the offline banner. The assertion read innerText before paint. | PASS | screenshots/offline-diple-b1.png |
| N26b | Offline /listen/radio-economia-b2 | PR-focused | Offline reload still shows the page | Offline reload shows A inflação desce um pouco and the offline banner. | PASS | screenshots/offline-radio-economia.png |
| N26c | Offline /scene/service-empadronamento | PR-focused | Offline reload still shows the page | Offline reload shows O empadronamento, the first line, and the offline banner. | PASS | screenshots/offline-empadronamento.png |

## Failures Detail
### N15 — Condominium script is a real word
- **Expected:** The transcript of `/listen/radio-condominio-b1` does not contain the glued non-word `tivermobília`.
- **Actual:** Show transcript renders `Quem tivermobília para subir, pode pedir ajuda na receção até sexta-feira.`
- **Evidence:** `screenshots/radio-condominio-transcript.png`, `evidence/N15.txt`. The same token is in `src/data/radio.ts` for `radio-condominio-b1` (`Quem tivermobília para subir`).
- **Repro steps:** Open the staging bulletin Obras no prédio (`/listen/radio-condominio-b1`). Click Show transcript. Read the sentence that starts with `Quem`.
- **Suspected cause (PR change):** #287 (`eb58a22`, feat Rádio volume at B1–B2). The new `radio-condominio-b1` script is missing the space in `tiver mobília`.

Earlier executions that were test defects, then rerun against the written expectation:

- **P43a / P43b, first execution.** SSR of the shared CIPLE component interpolates the level, so the HTML is `Locked until Level <!-- -->A2<!-- --> is complete.` The raw substring check missed the lock. Stripping comments, the visible sentence is present (`evidence/P43-rerun.json`). Not a product failure.
- **N13, first execution.** This context had already resolved a pt-PT voice, so Play twice and Ditado were shown. A fresh probe listed 0 voices (`evidence/voices.json`). With `speechSynthesis.getVoices` forced empty, the no-voice note is shown and Ditado and Play twice stay hidden.
- **N18, first execution.** History back updated the URL before the written heading painted, so the body still contained `Platform change`. The rerun waits for `DIPLE B1 practice` and passes at 375 and 1280 (`evidence/N18-rerun.json`).
- **N19 / N20 / N24 / N26, first execution.** The timer locator also matched quiz options that contain a time (`20:30`), which aborted the rest of the delta run. The rerun uses an exact `mm:ss` name. N19's timer is `99:59` with `aria-pressed="true"` and `That's it.` N20 finishes at `6 / 6`. N24 shows `unlocked` after hydration. Offline screenshots show the three new pages with the offline banner. `innerText` on those offline reloads was read before paint, so the first boolean failed.
- **N23 / N27, first execution.** The Practice eyebrow is CSS uppercase, so a case-sensitive search missed `DIPLE B1 practice`. The bundle search stopped after 40 of the scripts referenced by `/`. Searching every script referenced by `/`, `/me`, `/practice`, and `/ciple/b1` finds `service-empadronamento`, `radio-economia-b2`, `diple-b1`, `This week`, and `Personal goal`.

## Performance KPIs (backend)
| Endpoint | Method | Version | p50 (ms) | p95 (ms) | p99 (ms) | Throughput (req/s) | Error rate | Δ vs baseline |
|----------|--------|---------|----------|----------|----------|--------------------|------------|---------------|
| `GET /api/health` | GET | f3f5293 | 9.84 | 23.93 | 55.63 | 74.95 | 0 | p95 -8.11 ms; rps +48.3%; err 0 |
| `GET /api/ping` | GET | f3f5293 | 8.73 | 22.65 | 22.67 | 91.52 | 0 | p95 -13.58 ms; rps +67.04%; err 0 |
| `POST /api/health` | POST | f3f5293 | 9 | 22.34 | 59.36 | 80.5 | 0 | p95 -0.59 ms; rps +7.65%; err 0 |
| `GET /api/csp-report` | GET | f3f5293 | 9.57 | 20.19 | 21.44 | 87.89 | 0 | p95 -6.45 ms; rps +23.16%; err 0 |
| `POST /api/csp-report` | POST | f3f5293 | 8.89 | 12.46 | 13.65 | 107.14 | 0 | p95 -22.05 ms; rps +65.98%; err 0 |
| `POST /_serverFn/a6c1db121df31c780863651ffdf226f842441dec27cf2216ec61f708eb327331` | POST | f3f5293 | 10.05 | 11.09 | 11.79 | 97.58 | 0 | p95 -6.52 ms; rps +22.07%; err 0 |
| `POST /_serverFn/47bfa4d47f930add1773dbb7b4fd0f204baf8c45697d0c1c02954f772426ea64` | POST | f3f5293 | 10.61 | 13.83 | 221.97 | 61.03 | 0 | p95 -0.1 ms; rps -27.9%; err 0; cross-runner |
| `GET /` | GET | f3f5293 | 14.48 | 25.94 | 107.81 | 49.62 | 0 | p95 +1.92 ms; rps -6.16%; err 0 |
| `GET /grammar/gram-a1-enclise` | GET | f3f5293 | 13.51 | 24.28 | 35.92 | 67.05 | 0 | p95 +7.04 ms; rps +1.18%; err 0; cross-runner |
| `GET /read/read-aviso-horario` | GET | f3f5293 | 12.42 | 19.32 | 23.64 | 74.64 | 0 | p95 -8.11 ms; rps +28.8%; err 0 |
| `GET /sw.js` | GET | f3f5293 | 13.16 | 25.24 | 36.51 | 68.58 | 0 | p95 +8.2 ms; rps +1.66%; err 0; cross-runner |
| `GET /manifest.webmanifest` | GET | f3f5293 | 11.72 | 13.65 | 13.83 | 83.12 | 0 | p95 -7.7 ms; rps +36.67%; err 0 |
| `GET /og.jpg` | GET | f3f5293 | 13.83 | 29.03 | 32.76 | 62.46 | 0 | p95 +11.59 ms; rps -8.25%; err 0; cross-runner |
| `GET /scenes/phone.jpg` | GET | f3f5293 | 13.78 | 15.79 | 17.07 | 71.25 | 0 | p95 -7.58 ms; rps +47%; err 0 |
| `GET /scenes/street.jpg` | GET | f3f5293 | 13.67 | 19.18 | 19.84 | 68.29 | 0 | p95 -0.36 ms; rps +12.95%; err 0 |
| `GET /scenes/padaria.jpg` | GET | f3f5293 | 13.62 | 16.92 | 17.67 | 71.34 | 0 | p95 -8 ms; rps +26.98%; err 0 |
| `GET /scenes/terrace.jpg` | GET | f3f5293 | 14.43 | 17.97 | 18.62 | 67.84 | 0 | p95 -0.34 ms; rps +7%; err 0 |
| `GET /lesson/a2-ctt-banco` | GET | f3f5293 | 11.84 | 15.94 | 19.49 | 77.23 | 0 | p95 -7.54 ms; rps +15.82%; err 0 |
| `GET /lesson/a2-telefone` | GET | f3f5293 | 12.01 | 13.66 | 19.56 | 80.47 | 0 | p95 -4.23 ms; rps +17.63%; err 0 |
| `GET /lesson/a2-saude` | GET | f3f5293 | 12.85 | 18.22 | 27.49 | 74.58 | 0 | p95 +1.74 ms; rps +2.78%; err 0; cross-runner |
| `GET /lesson/a2-casa` | GET | f3f5293 | 11.57 | 14.31 | 17.89 | 83.55 | 0 | p95 -17.17 ms; rps +54.75%; err 0 |
| `GET /lesson/a2-tempos-livres` | GET | f3f5293 | 11.58 | 13.15 | 17.78 | 83.93 | 0 | p95 -2.25 ms; rps +14.1%; err 0 |
| `GET /lesson/a1-roupa` | GET | f3f5293 | 11.71 | 13.69 | 14.62 | 83.99 | 0 | p95 -3.25 ms; rps +11.97%; err 0 |
| `GET /lesson/b1-trabalho-serio` | GET | f3f5293 | 11.33 | 13.92 | 26.89 | 82.09 | 0 | p95 -1.19 ms; rps +15.36%; err 0 |
| `GET /grammar/gram-a2-comparativos` | GET | f3f5293 | 12.07 | 16.45 | 26.59 | 74.83 | 0 | p95 -4.88 ms; rps +26.25%; err 0 |
| `GET /grammar/gram-b1-perfeito-composto` | GET | f3f5293 | 12.4 | 18.5 | 27.64 | 73.09 | 0 | p95 -1.52 ms; rps +10.84%; err 0 |
| `GET /grammar/gram-b1-passiva` | GET | f3f5293 | 12.01 | 13.88 | 14.71 | 81.63 | 0 | p95 -3.02 ms; rps +23.01%; err 0 |
| `GET /verbs/verb-a2-preterito` | GET | f3f5293 | 12.61 | 16.23 | 24.13 | 72.84 | 0 | p95 -6.02 ms; rps +17.31%; err 0 |
| `GET /scene/scene-mercado` | GET | f3f5293 | 13.74 | 28.94 | 126.71 | 53.2 | 0 | p95 +8.23 ms; rps -12.53%; err 0; cross-runner |
| `GET /scene/service-marcar-consulta` | GET | f3f5293 | 12.77 | 27.05 | 46.67 | 65.16 | 0 | p95 -2.53 ms; rps +14.02%; err 0 |
| `GET /speak/mercado` | GET | f3f5293 | 11.97 | 13.4 | 14.95 | 82.08 | 0 | p95 -2.79 ms; rps +15.51%; err 0 |
| `GET /speak/entrevista` | GET | f3f5293 | 13.2 | 25.28 | 236.01 | 50.04 | 0 | p95 +9.2 ms; rps -30.63%; err 0; cross-runner |
| `GET /speak/reclamacao` | GET | f3f5293 | 12.16 | 13.62 | 88.23 | 62.15 | 0 | p95 -6.59 ms; rps -6.5%; err 0 |
| `GET /speak/reuniao` | GET | f3f5293 | 13.07 | 18.65 | 29.55 | 71.29 | 0 | p95 +2.56 ms; rps +4.36%; err 0; cross-runner |
| `GET /speak/marcar-consulta` | GET | f3f5293 | 12.22 | 13.62 | 15.37 | 80.9 | 0 | p95 -1.28 ms; rps +9.89%; err 0 |
| `GET /read/read-tarefa-mensagem` | GET | f3f5293 | 12.26 | 17.15 | 27.66 | 72.45 | 0 | p95 -14 ms; rps +42.51%; err 0 |
| `GET /scenes/market.jpg` | GET | f3f5293 | 15.34 | 31.87 | 34.56 | 54.69 | 0 | p95 +0.25 ms; rps +11.61%; err 0 |
| `GET /scenes/office.jpg` | GET | f3f5293 | 13.46 | 23.32 | 38.77 | 65.52 | 0 | p95 -4.81 ms; rps +11.05%; err 0 |
| `GET /scenes/farmacia.jpg` | GET | f3f5293 | 13.99 | 17.43 | 19.77 | 67.77 | 0 | p95 -10.5 ms; rps +32.7%; err 0 |
| `GET /ciple` | GET | f3f5293 | 11.86 | 14.72 | 27.46 | 76.82 | 0 | p95 -4.65 ms; rps +8.37%; err 0 |
| `GET /ciple/listening` | GET | f3f5293 | 11.72 | 13.77 | 16.08 | 82.84 | 0 | p95 -3.31 ms; rps +18.75%; err 0 |
| `GET /listen/radio-tempo-a2` | GET | f3f5293 | 12.83 | 25.92 | 27.73 | 67.51 | 0 | p95 +3.46 ms; rps +1.92%; err 0; cross-runner |
| `GET /listen/radio-noticias-a2` | GET | f3f5293 | 11.77 | 13.09 | 28.02 | 79.4 | 0 | p95 -1.83 ms; rps +10.29%; err 0 |
| `GET /listen/radio-aviso-a2` | GET | f3f5293 | 11.39 | 12.47 | 17.93 | 84.98 | 0 | p95 -2.11 ms; rps +10.45%; err 0 |
| `GET /listen/radio-tempo-b1` | GET | f3f5293 | 11.43 | 24.32 | 67.48 | 66.08 | 0 | p95 -3.92 ms; rps -1.53%; err 0 |
| `GET /listen/radio-noticias-b1` | GET | f3f5293 | 11.06 | 12.49 | 12.92 | 88.19 | 0 | p95 -4.08 ms; rps +23.07%; err 0 |
| `GET /listen/radio-cultura-b1` | GET | f3f5293 | 12.63 | 23.96 | 97.23 | 64.52 | 0 | p95 +4.91 ms; rps -5.77%; err 0; cross-runner |
| `GET /speak/escrita-mensagem` | GET | f3f5293 | 12.23 | 23.26 | 28.39 | 73.94 | 0 | p95 -2.14 ms; rps +12.34%; err 0 |
| `GET /speak/escrita-email` | GET | f3f5293 | 12.12 | 14.98 | 15.39 | 80.16 | 0 | p95 -1.59 ms; rps +18.79%; err 0 |
| `GET /speak/exame-identificacao` | GET | f3f5293 | 12.19 | 14.89 | 29.5 | 76.01 | 0 | p95 -0.49 ms; rps +9.94%; err 0 |
| `GET /speak/exame-simulacao` | GET | f3f5293 | 12.23 | 15.25 | 26.12 | 76.18 | 0 | p95 -10.87 ms; rps +40.45%; err 0 |
| `GET /speak/exame-atualidade` | GET | f3f5293 | 12.06 | 14.31 | 26.88 | 77.09 | 0 | p95 -1.12 ms; rps +7.71%; err 0 |
| `GET /read/read-tarefa-postal` | GET | f3f5293 | 11.59 | 13.72 | 14.5 | 84.46 | 0 | p95 -2.76 ms; rps +20.36%; err 0 |
| `GET /review` | GET | f3f5293 | 14.05 | 24.16 | 34.39 | 63.81 | 0 | p95 +0.25 ms; rps +2.85%; err 0 |
| `GET /grammar/gram-b2-se-tivesse` | GET | f3f5293 | 12.24 | 15.39 | 15.57 | 79.25 | 0 | p95 -1.31 ms; rps +9.43%; err 0 |
| `GET /grammar/gram-b2-condicional-composto` | GET | f3f5293 | 12.23 | 13.36 | 23.06 | 78.32 | 0 | p95 -0.96 ms; rps +12.45%; err 0 |
| `GET /ciple/b1` | GET | f3f5293 | 16.48 | 40.04 | 49.75 | 48.17 | 0 | no baseline |
| `GET /ciple/b1-listening` | GET | f3f5293 | 13.26 | 19.45 | 27.02 | 69.11 | 0 | no baseline |
| `GET /listen/radio-condominio-b1` | GET | f3f5293 | 13.28 | 20.04 | 36.76 | 64.67 | 0 | no baseline |
| `GET /listen/radio-greve-b1` | GET | f3f5293 | 12.73 | 20.86 | 33.05 | 67.75 | 0 | no baseline |
| `GET /listen/radio-saude-b1` | GET | f3f5293 | 13.25 | 18.4 | 18.8 | 69.91 | 0 | no baseline |
| `GET /listen/radio-economia-b2` | GET | f3f5293 | 13.15 | 20.21 | 25.17 | 69.22 | 0 | no baseline |
| `GET /listen/radio-incendios-b2` | GET | f3f5293 | 13.24 | 17.31 | 24.07 | 70.17 | 0 | no baseline |
| `GET /listen/radio-justica-b2` | GET | f3f5293 | 12.48 | 19.59 | 19.95 | 75.51 | 0 | no baseline |
| `GET /scene/service-empadronamento` | GET | f3f5293 | 15.81 | 21.86 | 152.93 | 43.51 | 0 | no baseline |
| `GET /scene/service-imt` | GET | f3f5293 | 15.1 | 23.1 | 28.01 | 61.34 | 0 | no baseline |
| `GET /scene/service-irs` | GET | f3f5293 | 14.81 | 22.64 | 36.87 | 59.28 | 0 | no baseline |
| `GET /scene/service-seguranca-social` | GET | f3f5293 | 15.3 | 20.58 | 29.45 | 59.81 | 0 | no baseline |
| `GET /speak/empadronamento` | GET | f3f5293 | 13.79 | 22.24 | 27.43 | 67.1 | 0 | no baseline |
| `GET /speak/imt-carta` | GET | f3f5293 | 13.28 | 19.68 | 27.34 | 67.49 | 0 | no baseline |
| `GET /speak/irs-declaracao` | GET | f3f5293 | 14.85 | 17.4 | 31.53 | 63.67 | 0 | no baseline |
| `GET /speak/seguranca-social` | GET | f3f5293 | 14.05 | 16.2 | 28.53 | 67.02 | 0 | no baseline |
| `GET /speak/exame-b1-identificacao` | GET | f3f5293 | 13.54 | 16.81 | 30.34 | 68.45 | 0 | no baseline |
| `GET /speak/exame-b1-simulacao` | GET | f3f5293 | 13.93 | 17.7 | 28.21 | 66.29 | 0 | no baseline |
| `GET /speak/exame-b1-atualidade` | GET | f3f5293 | 12.97 | 17.36 | 24.83 | 72.87 | 0 | no baseline |
| `GET /lesson/a2-empadronamento` | GET | f3f5293 | 12.14 | 14.02 | 15.11 | 79.97 | 0 | no baseline |
| `GET /lesson/a2-imt` | GET | f3f5293 | 12.39 | 28.74 | 162.55 | 46.59 | 0 | no baseline |
| `GET /lesson/a2-irs` | GET | f3f5293 | 13.1 | 31.25 | 38.39 | 65.02 | 0 | no baseline |
| `GET /lesson/a2-seguranca-social` | GET | f3f5293 | 12.67 | 15.36 | 15.71 | 76.87 | 0 | no baseline |
| `GET /read/read-aviso-reuniao-b1` | GET | f3f5293 | 12.69 | 18.67 | 27.22 | 71.21 | 0 | no baseline |
| `GET /read/read-tarefa-b1-carta-amigo` | GET | f3f5293 | 12.98 | 20.45 | 31 | 67.69 | 0 | no baseline |
| `GET /me` | GET | f3f5293 | 22.09 | 46.31 | 61.53 | 35.58 | 0 | no baseline |
| `GET /practice` | GET | f3f5293 | 22.85 | 47.22 | 48.07 | 36.92 | 0 | no baseline |

Host `bica-staging.appelgriebsch.workers.dev`, version `f3f5293`. Throughput is sequential `n / sum(seconds)`. Error means a status other than the expected one (204, 403, and 405 count as success). Comparison is the stored `755a9ab` row. No `server-timing` header was observed on any sample. Edge colo on these samples was CMH. `GET /api/health` inside the KPI set was 20/20 sha `f3f52938b4151290d8331d81dc66eaba59d71b00`.

Rows that crossed a threshold were resampled to n=40. The figures above are the resampled ones where a resample happened. New routes have no `755a9ab` row and are labeled no baseline.

### Regressions / Warnings
- **No confirmed KPI regression.** `755a9ab` could not be measured in this session (D03).
- Error rate is 0 on every row (no +0.5 percentage-point move).
- Ten rows trip p95 or throughput and are labeled **cross-runner**. The largest p95 increase on an identical-byte asset is `GET /og.jpg` (92853 bytes, p95 17.44 → 29.03 ms, n=40). The worst throughput drop on an identical-byte response is `GET /speak/entrevista` (19153 bytes, rps 72.14 → 50.04, −30.63%, n=40). The ten rows:
  - `POST /_serverFn/47bfa4d47f930add1773dbb7b4fd0f204baf8c45697d0c1c02954f772426ea64` p95 13.93 → 13.83 ms, rps 84.65 → 61.03 (-27.9%), bytes 146 → 146
  - `GET /grammar/gram-a1-enclise` p95 17.24 → 24.28 ms, rps 66.27 → 67.05 (+1.18%), bytes 21467 → 21467
  - `GET /sw.js` p95 17.04 → 25.24 ms, rps 67.46 → 68.58 (+1.66%), bytes 9207 → 9333
  - `GET /og.jpg` p95 17.44 → 29.03 ms, rps 68.08 → 62.46 (-8.25%), bytes 92853 → 92853
  - `GET /lesson/a2-saude` p95 16.48 → 18.22 ms, rps 72.56 → 74.58 (+2.78%), bytes 13549 → 13549
  - `GET /scene/scene-mercado` p95 20.71 → 28.94 ms, rps 60.82 → 53.2 (-12.53%), bytes 35417 → 35417
  - `GET /speak/entrevista` p95 16.08 → 25.28 ms, rps 72.14 → 50.04 (-30.63%), bytes 19153 → 19153
  - `GET /speak/reuniao` p95 16.09 → 18.65 ms, rps 68.31 → 71.29 (+4.36%), bytes 19048 → 19048
  - `GET /listen/radio-tempo-a2` p95 22.46 → 25.92 ms, rps 66.24 → 67.51 (+1.92%), bytes 15925 → 15925
  - `GET /listen/radio-cultura-b1` p95 19.05 → 23.96 ms, rps 68.47 → 64.52 (-5.77%), bytes 15901 → 15901
- `GET /sw.js` grew 9207 → 9333 bytes (precache list) and its p95 move (17.04 → 25.24 ms, n=40) is inside the identical-byte envelope above, so it is cross-runner.
- `GET /ciple` changed 13656 → 13809 bytes and does **not** trip (p95 19.37 → 14.72 ms, rps 70.89 → 76.82). `GET /ciple/listening` changed 12703 → 12860 bytes and does not trip.
- New documents have no baseline. `GET /me` is 166716 bytes and `GET /practice` is 124855 bytes, both error rate 0. Those sizes are the server HTML for the expanded Practice page and You, not a threshold trip.
- `GET /api/health` stays 127 bytes and does not trip (p95 32.04 → 23.93 ms).

## New Baseline
`kpis.json` in this artifact folder is the `f3f5293` measurement (83 rows: endpoint, method, version, host, samples, p50, p95, p99, throughput_rps, error_rate, avg_bytes). It is the baseline to carry forward. It is not a same-runner pair with the stored `755a9ab` file. `evidence/kpi-comparison.json` records the threshold flags and the cross-runner label. `evidence/kpi-samples.json` has the raw sample times. No `server-timing` values were present to store.

## Recommendation
**NO-GO** for the `f3f5293` staging build until `radio-condominio-b1` says `tiver mobília` (or another real pt-PT spelling) instead of `tivermobília`.

What this release was for, and what passed besides that line:

- **#284.** There is no new ingest route. `GET` and `POST` of `/api/rum`, `/api/analytics`, `/api/pageview`, and `/api/routes` are not 2xx and do not echo an email. Staging pages do not request `cloudflareinsights.com` and do not insert `script[data-cf-beacon]`. `GET /`, `/me`, and `/ciple/b1` send no `set-cookie`. CSP on `/`, `/me`, `/ciple`, `/ciple/b1`, and `/ciple/b1-listening` still has a nonce, `frame-src https://challenges.cloudflare.com`, the beacon script origin, the RUM connect origin, and `report-uri /api/csp-report`, with no `*` in `script-src` or `connect-src`. A CSP report that contains an email returns 204, `no-store`, and an empty body.
- **#285.** You shows This week, Lessons finished, Palabras reviews, Streak, and Personal goal. An empty device reads No goal. The stepper reaches 7 sessions / week, returns to No goal, and a reload keeps 3. A lesson and a review stamped today count as 1 and 1, with Streak `4d` and `1 of 1 session this week.` A card with no `lastGraded` counts as 0 reviews. The page does not show a leaderboard, and changing the goal does not POST to the origin. No horizontal overflow at 375.
- **#286.** Practice lists six Cenas de serviço. The four new scenes show their titles, a counter line, and `doorway.jpg`, `street.jpg`, `ticket.jpg`, or `office.jpg`. The four Conversas partners show `Falam de você`. The paired lessons show `O empadronamento`, `A carta de condução`, `O IRS`, and `A Segurança Social`. Completing only the previous 17 A2 lessons leaves `/ciple` locked. Completing all 21 unlocks it, which the regression run did.
- **#287.** The six new bulletins render their titles. Unknown `/listen/does-not-exist` is still Bulletin not found. With no pt-PT voice, `A inflação desce um pouco` shows the text-only note and hides Ditado and Play twice. With a mocked pt-PT voice, Play twice toggles `aria-pressed`, `Bom dia.` is That's it., and `nao` is Not quite. Offline reload still shows the bulletin.
- **#288.** `/ciple/b1` and `/ciple/b1-listening` SSR the DIPLE lock and do not replace the CIPLE A2 pages. Locked navigation is a client transition, and reload, back, and forward keep each URL with its heading, at 375 and at desktop width. With all 9 B1 lessons complete, the written set shows `Reunião de moradores`, a running `99:59` timer, and `That's it.` for 15 January at 20:30. The listening set reaches `6 / 6`. With a mocked pt-PT voice, Play the item twice becomes Stop. The three oral scenes show the practice label and `Falam de você`. Practice shows the DIPLE card locked, then unlocked. Offline reload shows `DIPLE B1 practice`.

The repo suite is 637 passed, 0 failed, 34 skipped. The repo browser-smoke script refuses a screenshot path outside `/workspace`, so that one case is skipped. Do not use the latency table as a block. The trips are cross-runner against the stored file.
