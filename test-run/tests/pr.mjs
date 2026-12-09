/**
 * PR-focused checks for #290, #297, #298, #300 against staging.
 * Application code is not modified.
 */
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { ORIGIN, ROOT, UA, request, textOf } from "./lib.mjs";

const { chromium } = createRequire(import.meta.url)("/agent/repos/bica/node_modules/playwright/index.js");
const SHOTS = `${ROOT}/screenshots`;
mkdirSync(SHOTS, { recursive: true });
mkdirSync(`${ROOT}/evidence`, { recursive: true });

const results = [];
function add(id, title, status, expected, actual, evidence) {
  results.push({ id, title, status, expected, actual, evidence });
  console.log(`${status} ${id} ${title}`);
}

function visible(html) {
  return html.replace(/<!--[\s\S]*?-->/g, "");
}

const VERB_PREFIXES = [
  "tiver", "tiveres", "tivermos", "tiverem",
  "tinha", "tinham", "tiveram",
  "puder", "puderem",
  "quiser", "quiserem",
  "deve", "devem", "devia",
  "podem", "posso",
  "esteve", "estava", "ficou",
];
const NOT_A_LETTER = /[^A-Za-zÀ-ÿ]+/;
const COMMON = new Set(
  `a o os as um uma uns umas de da do das dos em no na nos nas por para com sem sob sobre
  e ou mas que se como quando porque já não nao sim eu tu ele ela você voce nos vos eles elas
  me te lhe lhes o a os as
  bom dia tarde noite obrigado obrigada por favor
  quem onde esta este esse aquele isto isso aquilo
  muito pouco mais menos bem mal
  ser estar ter ir vir fazer dizer poder querer saber
  casa rua trabalho tempo gente pessoa
  mobília mobilia elevador escada predio prédio condomínio condominio
  receção rececao sexta feira segunda terça terca quarta quinta sábado sabado domingo
  mês mes semana ano hoje amanhã amanha ontem
  lisboa porto faro
  governo multa euros verão verao inverno
  patrulha estradas florestais incendios incêndios
  reforçar reforcar limpeza proprietários proprietarios
 `.split(/\s+/).filter(Boolean).map((w) => w.toLowerCase()),
);

function glueHits(text) {
  const hits = [];
  const punct = text.match(/[.!?,;:][A-Za-zÀ-ÿ]/g) || [];
  for (const m of punct) hits.push({ kind: "punctuation", token: m });
  const camel = text.match(/[a-zà-ÿ][A-ZÀ-Ý]/g) || [];
  for (const m of camel) hits.push({ kind: "camel", token: m });
  const dictSplits = [];
  for (const tok of text.split(NOT_A_LETTER).filter(Boolean)) {
    const low = tok.toLowerCase();
    for (const p of VERB_PREFIXES) {
      if (low.startsWith(p) && low.length >= p.length + 5) {
        hits.push({ kind: "verb-prefix", token: tok, prefix: p });
      }
    }
    if (low.length >= 8 && !COMMON.has(low)) {
      for (let i = 3; i <= low.length - 4; i++) {
        const left = low.slice(0, i);
        const right = low.slice(i);
        const leftOk = COMMON.has(left) || VERB_PREFIXES.includes(left);
        const rightOk = COMMON.has(right);
        if (leftOk && rightOk) {
          dictSplits.push({ token: tok, left, right });
          break;
        }
      }
    }
  }
  return { hits, dictSplits };
}

function sourceScripts() {
  const src = readFileSync("/agent/repos/bica/src/data/radio.ts", "utf8");
  const ids = [...src.matchAll(/id: "(radio-[^"]+)"/g)].map((m) => m[1]);
  const scripts = {};
  for (const id of ids) {
    const idx = src.indexOf(`id: "${id}"`);
    const slice = src.slice(idx, idx + 2500);
    const m = slice.match(/script:\s*\n\s*"((?:\\.|[^"\\])*)"/);
    scripts[id] = m ? JSON.parse(`"${m[1]}"`) : null;
  }
  return { ids, scripts };
}

async function radioScan(browser) {
  const { ids, scripts } = sourceScripts();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, userAgent: UA });
  const page = await ctx.newPage();
  const rows = [];
  for (const id of ids) {
    await page.goto(`${ORIGIN}/listen/${id}`, { waitUntil: "domcontentloaded", timeout: 45000 });
    const show = page.getByRole("button", { name: "Show transcript" });
    await show.waitFor({ timeout: 8000 });
    const hide = page.getByRole("button", { name: "Hide transcript" });
    for (let attempt = 0; attempt < 6; attempt++) {
      if (await hide.isVisible().catch(() => false)) break;
      await show.click({ timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(500);
    }
    await hide.waitFor({ timeout: 8000 });
    const script = (await page.locator("p.font-display.text-lg.leading-relaxed").innerText()).replace(/\s+/g, " ").trim();
    const translation = (await page.locator("p.mt-3.text-sm.text-muted").innerText()).replace(/\s+/g, " ").trim();
    const g = glueHits(script);
    const source = (scripts[id] || "").replace(/\s+/g, " ").trim();
    rows.push({
      id,
      script,
      translation: translation.slice(0, 240),
      sourceMatch: source === script,
      sourceFound: Boolean(scripts[id]),
      hits: g.hits,
      dictSplits: g.dictSplits,
      hasTivermobilia: script.includes("tivermobília"),
      hasReforzar: script.includes("reforzar"),
      hasReforcar: script.includes("reforçar"),
    });
  }
  await page.screenshot({ path: `${SHOTS}/radio-scan-last.png` });
  await ctx.close();
  writeFileSync(`${ROOT}/evidence/M01-radio-scan.json`, JSON.stringify(rows, null, 2));
  const condo = rows.find((r) => r.id === "radio-condominio-b1");
  const fire = rows.find((r) => r.id === "radio-incendios-b2");
  const mechanical = rows.flatMap((r) => r.hits.map((h) => `${r.id}:${h.kind}:${h.token}`));
  const splits = rows.flatMap((r) => r.dictSplits.map((d) => `${r.id}:${d.token}=${d.left}+${d.right}`));
  const mismatches = rows.filter((r) => !r.sourceMatch).map((r) => r.id);
  const missing = rows.filter((r) => !r.script).map((r) => r.id);
  const ok =
    rows.length === ids.length &&
    missing.length === 0 &&
    mismatches.length === 0 &&
    mechanical.length === 0 &&
    splits.length === 0 &&
    condo &&
    !condo.hasTivermobilia &&
    condo.script.includes("Quem tiver mobília") &&
    fire &&
    fire.hasReforcar &&
    !fire.hasReforzar;
  add(
    "M01",
    "All radio transcripts, glued words",
    ok ? "PASS" : "FAIL",
    "Every /listen bulletin transcript matches the checkout script, contains no punctuation-glued letter, camel boundary, verb-prefix glue, or dictionary split, radio-condominio-b1 says Quem tiver mobília and not tivermobília, radio-incendios-b2 says reforçar and not reforzar",
    `bulletins ${rows.length}; mismatches ${mismatches.join(",") || "none"}; mechanical ${mechanical.join(" | ") || "none"}; splits ${splits.join(" | ") || "none"}; condo spaced ${condo?.script.includes("Quem tiver mobília")}; reforçar ${fire?.hasReforcar} reforzar ${fire?.hasReforzar}`,
    "evidence/M01-radio-scan.json",
  );
  if (condo) {
    writeFileSync(`${ROOT}/evidence/M01-condominio.txt`, condo.script);
  }
}

async function terminology(browser) {
  const pages = {
    "/ciple/b1": ["DEPLE B1 practice", "Locked until Level B1 is complete.", "Prática, não é o exame oficial"],
    "/ciple/b1-listening": ["DEPLE B1 listening practice", "Locked until Level B1 is complete."],
    "/grammar/gram-a2-mais-que-perfeito": ["the pluperfect", "O mais-que-perfeito", "já tinha saído"],
    "/lesson/a2-empadronamento": ["O atestado de residência", "Queria pedir um atestado de residência"],
    "/scene/service-empadronamento": ["O atestado de residência", "Queria pedir um atestado de residência"],
    "/speak/empadronamento": ["O atestado de residência", "queria pedir um atestado de residência"],
    "/read/read-tarefa-b1-email-formal": ["atestado de residência", "DEPLE B1"],
    "/read/read-tarefa-b1-carta-amigo": ["No DEPLE B1", "a escrita tem duas partes"],
  };
  const bannedPages = [
    "/ciple/b1",
    "/ciple/b1-listening",
    "/grammar/gram-a2-mais-que-perfeito",
    "/lesson/a2-empadronamento",
    "/scene/service-empadronamento",
    "/speak/empadronamento",
    "/speak/exame-b1-identificacao",
    "/speak/exame-b1-simulacao",
    "/speak/exame-b1-atualidade",
    "/practice",
    "/read/read-tarefa-b1-email-formal",
  ];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: UA });
  const page = await ctx.newPage();
  const found = {};
  for (const [path, needles] of Object.entries(pages)) {
    const res = await page.goto(ORIGIN + path, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForTimeout(400);
    const text = await page.evaluate(() => document.body.innerText + "\n" + document.body.textContent);
    found[path] = {
      status: res?.status() ?? 0,
      missing: needles.filter((n) => !text.includes(n)),
      dipleB1: /DIPLE B1/i.test(text),
      plusQue: /plus-que-parfait/i.test(text),
      empadronamento: /empadronamento/i.test(text),
      issueRef: /\(#\d+\)/.test(text),
    };
  }
  await page.screenshot({ path: `${SHOTS}/deple-b1-390.png` });
  await page.goto(ORIGIN + "/grammar/gram-a2-mais-que-perfeito", { waitUntil: "domcontentloaded" });
  await page.screenshot({ path: `${SHOTS}/pluperfect.png` });
  await page.goto(ORIGIN + "/lesson/a2-empadronamento", { waitUntil: "domcontentloaded" });
  await page.screenshot({ path: `${SHOTS}/lesson-atestado-390.png` });
  await page.goto(ORIGIN + "/read/read-tarefa-b1-email-formal", { waitUntil: "domcontentloaded" });
  await page.screenshot({ path: `${SHOTS}/email-atestado.png` });

  const banned = {};
  for (const path of bannedPages) {
    if (found[path]) {
      banned[path] = found[path];
      continue;
    }
    await page.goto(ORIGIN + path, { waitUntil: "domcontentloaded", timeout: 45000 });
    const text = await page.evaluate(() => document.body.innerText + "\n" + document.body.textContent);
    banned[path] = {
      dipleB1: /DIPLE B1/i.test(text),
      plusQue: /plus-que-parfait/i.test(text),
      empadronamento: /empadronamento/i.test(text),
      issueRef: /\(#\d+\)/.test(text),
    };
  }
  await ctx.close();
  writeFileSync(`${ROOT}/evidence/M03-terminology.json`, JSON.stringify({ found, banned }, null, 2));
  const missing = Object.entries(found).flatMap(([p, v]) => v.missing.map((m) => `${p}:${m}`));
  const bad = Object.entries(banned).flatMap(([p, v]) => {
    const bits = [];
    if (v.dipleB1) bits.push("DIPLE B1");
    if (v.plusQue) bits.push("plus-que-parfait");
    if (v.empadronamento) bits.push("empadronamento");
    if (v.issueRef) bits.push("(#digits)");
    return bits.map((b) => `${p}:${b}`);
  });
  const statusesOk = Object.values(found).every((v) => v.status === 200);
  add(
    "M03",
    "DEPLE, atestado, pluperfect pages",
    statusesOk && missing.length === 0 && bad.length === 0 ? "PASS" : "FAIL",
    "Changed pages are HTTP 200 and show DEPLE B1, O atestado de residência / queria pedir um atestado de residência, and the pluperfect. They do not show DIPLE B1, plus-que-parfait, empadronamento, or a (#digits) setting ref",
    `missing ${missing.join("; ") || "none"}; banned ${bad.join("; ") || "none"}`,
    "evidence/M03-terminology.json",
  );

  const ctx2 = await browser.newContext({ viewport: { width: 375, height: 812 }, userAgent: UA });
  const p2 = await ctx2.newPage();
  await p2.goto(ORIGIN + "/practice", { waitUntil: "domcontentloaded" });
  const practiceHref = await p2.locator('a[href="/ciple/b1"]').count();
  await p2.locator('a[href="/ciple/b1"]').first().click();
  await p2.waitForURL("**/ciple/b1");
  await p2.getByRole("heading", { name: "DEPLE B1 practice" }).waitFor({ timeout: 8000 });
  const onB1 = (await p2.locator("body").innerText()).includes("DEPLE B1 practice");
  await p2.getByRole("link", { name: "Listening practice set" }).click();
  await p2.waitForURL("**/ciple/b1-listening");
  await p2.getByRole("heading", { name: "DEPLE B1 listening practice" }).waitFor({ timeout: 8000 });
  const onLis = (await p2.locator("body").innerText()).includes("DEPLE B1 listening practice");
  await p2.goto(ORIGIN + "/grammar", { waitUntil: "domcontentloaded" });
  await p2.getByRole("link", { name: "Presente regular" }).click();
  await p2.waitForURL("**/grammar/gram-a1-presente-regular");
  const onDrill = p2.url().endsWith("/grammar/gram-a1-presente-regular");
  await p2.screenshot({ path: `${SHOTS}/nav-presente-regular.png` });
  await ctx2.close();
  const navOk = practiceHref > 0 && onB1 && onLis && onDrill;
  add(
    "M04",
    "DEPLE and drill navigation",
    navOk ? "PASS" : "FAIL",
    "Practice links to /ciple/b1, that page links to /ciple/b1-listening, and Grammar links Presente regular to /grammar/gram-a1-presente-regular",
    `practiceLink ${practiceHref} b1 ${onB1} listening ${onLis} drill ${onDrill}`,
    "screenshots/nav-presente-regular.png",
  );
}

async function drill(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: UA });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const res = await page.goto(ORIGIN + "/grammar/gram-a1-presente-regular", { waitUntil: "networkidle", timeout: 45000 });
  await page.getByRole("heading", { name: "Falo, como, abro — the regular present" }).waitFor();
  const intro = await page.evaluate(() => document.body.innerText);
  const introChecks = {
    status: res?.status() === 200,
    titlePt: intro.includes("Presente regular"),
    minutes: intro.includes("8 min"),
    falar: intro.includes("falar: falo, falas, fala, falamos, falam"),
    comer: intro.includes("comer: como, comes, come, comemos, comem"),
    abrir: intro.includes("abrir: abro, abres, abre, abrimos, abrem"),
    eu: intro.includes("Eu always ends in -o"),
    start: intro.includes("Start the drill"),
    noFalamos: !intro.includes("falámos"),
    progressive: intro.includes("estou a falar"),
    verbos: intro.includes("For ser, estar, ter, ir and querer"),
    examplesClean: !/\b(sou|estou|tenho|vou|quero)\b/i.test(
      ["falar: falo, falas, fala, falamos, falam", "comer: como, comes, come, comemos, comem", "abrir: abro, abres, abre, abrimos, abrem"]
        .filter((line) => intro.includes(line))
        .join("\n"),
    ),
  };
  const introOk = Object.values(introChecks).every(Boolean);
  await page.screenshot({ path: `${SHOTS}/drill-presente-intro-390.png` });
  const start = page.getByRole("button", { name: "Start the drill" });
  const q1 = page.getByText("Quiz · 1 / 7");
  await start.waitFor({ timeout: 8000 });
  for (let attempt = 0; attempt < 6 && !(await q1.isVisible().catch(() => false)); attempt++) {
    await start.click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(400);
  }
  await q1.waitFor({ timeout: 8000 });
  await page.getByRole("button", { name: "falas", exact: true }).click();
  await page.getByText("Not quite.").waitFor();
  const wrong1 = (await page.locator("body").innerText()).includes("Eu always ends in -o: falo.");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "comemos", exact: true }).click();
  await page.getByText("That's it.").waitFor();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "True", exact: true }).click();
  await page.getByText("That's it.").waitFor();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Portuguese", exact: true }).click();
  await page.getByText("That's it.").waitFor();
  await page.getByRole("button", { name: "Next" }).click();
  await page.locator("#typed-answer").fill("como mal");
  await page.getByRole("button", { name: "Check" }).click();
  await page.getByText("Not quite.").waitFor();
  const wrongType = (await page.locator("body").innerText()).includes("como um pastel de nata ao balcão");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "the eu form of abrir (I open)" }).click();
  await page.getByText("That's it.").waitFor();
  await page.getByRole("button", { name: "Next" }).click();
  await page.locator("#typed-answer").fill("falo português");
  await page.getByRole("button", { name: "Check" }).click();
  await page.getByText("That's it.").waitFor();
  await page.getByRole("button", { name: "See results" }).click();
  await page.getByText("Presente regular · 5/7 on the quiz").waitFor();
  const done = await page.locator("body").innerText();
  const stored = await page.evaluate(() => localStorage.getItem("bica.progress.v1"));
  const parsed = stored ? JSON.parse(stored) : null;
  const row = parsed?.state?.completed?.["gram-a1-presente-regular"];
  const scoreOk = row && row.quizScore === 5 && row.quizTotal === 7 && row.xp === 18;
  const boa = done.includes("Boa.");
  await page.screenshot({ path: `${SHOTS}/drill-presente-result-390.png` });
  await page.goto(ORIGIN + "/me", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);
  const me = await page.evaluate(() => document.body.innerText + "\n" + document.body.textContent);
  const progressOk = me.includes("A1, Gramática: 1 of 6 finished");
  await page.screenshot({ path: `${SHOTS}/drill-progress-me.png` });
  writeFileSync(
    `${ROOT}/evidence/M05-drill.json`,
    JSON.stringify({ introOk, introChecks, wrong1, wrongType, scoreOk, row, boa, progressOk, errors }, null, 2),
  );
  const ok = introOk && wrong1 && wrongType && scoreOk && boa && progressOk && errors.length === 0;
  add(
    "M05",
    "A1 regular present drill",
    ok ? "PASS" : "FAIL",
    "Drill loads Presente regular, 8 min, three paradigms, estou a falar, and the Verbos pointer for ser/estar/ter/ir/querer. Examples do not list sou/estou/tenho/vou/quero. No falámos. falas and como mal are Not quite. comemos, True, Portuguese, the eu form, and falo português are That's it. Result is Presente regular · 5/7, Boa., stored quizScore 5 quizTotal 7 xp 18. You shows A1, Gramática: 1 of 6 finished",
    `intro ${introOk} wrong1 ${wrong1} wrongType ${wrongType} score ${JSON.stringify(row)} boa ${boa} progress ${progressOk} errors ${errors.length}`,
    "evidence/M05-drill.json",
  );

  await ctx.close();
  const ctxb = await browser.newContext({ viewport: { width: 1280, height: 800 }, userAgent: UA });
  await ctxb.addInitScript(() => {
    const completed = {
      "gram-a1-ser-estar": { quizScore: 7, quizTotal: 7, xp: 22, completedAt: "2026-12-08T10:00:00.000Z" },
    };
    localStorage.setItem(
      "bica.progress.v1",
      JSON.stringify({
        state: { completed, xp: 22, streak: 1, lastStudyDate: "2026-12-08", floor: "A1", floorUpdatedAt: null, cards: {}, savedWords: {}, weeklyGoal: null },
        version: 0,
      }),
    );
  });
  const home = await ctxb.newPage();
  await home.goto(ORIGIN + "/", { waitUntil: "domcontentloaded" });
  await home.waitForTimeout(400);
  const homeText = await home.evaluate(() => document.body.innerText);
  const nextOk = homeText.includes("A1 · Presente regular") && homeText.includes("0/6 grammar") === false && homeText.includes("1/6 grammar");
  await home.screenshot({ path: `${SHOTS}/home-next-presente.png` });
  await ctxb.close();
  add(
    "M06",
    "A1 grammar count and next drill",
    nextOk ? "PASS" : "FAIL",
    "With only gram-a1-ser-estar finished, Today shows A1 · Presente regular and 1/6 grammar",
    homeText.includes("A1 · Presente regular") ? "next card present; " + (homeText.match(/\d\/6 grammar/) || ["no 1/6"])[0] : homeText.slice(0, 300).replace(/\n/g, " | "),
    "screenshots/home-next-presente.png",
  );
}

async function claim(browser) {
  const removed = [
    "60 a 80 palavras, em registo formal",
    "60 to 80 words, formal register",
    "mensagem de 60–80 palavras",
    "mensagem de 60-80 palavras",
    "60–80-word message",
    "60-80-word message",
    "Two short texts, 60–80 words each.",
    "Two short texts, 60-80 words each.",
    "Task done: a 60–80-word message",
    "Task done: a 60-80-word message",
    "Cumpri a tarefa: mensagem de 60–80 palavras",
    "Cumpri a tarefa: mensagem de 60-80 palavras",
  ];
  const paths = ["/", "/practice", "/read/read-tarefa-mensagem", "/read/read-tarefa-postal", "/read/read-tarefa-b1-carta-amigo", "/read/read-tarefa-b1-email-formal", "/read/read-tarefa-b1-postal", "/ciple", "/ciple/b1"];
  const blobs = [];
  const seen = new Set();
  for (const path of paths) {
    const res = await request(path);
    blobs.push({ url: path, status: res.status, body: textOf(res) });
    for (const m of textOf(res).matchAll(/\/assets\/[^"']+\.js/g)) {
      if (seen.has(m[0])) continue;
      seen.add(m[0]);
      const js = await request(m[0]);
      if (js.status === 200) blobs.push({ url: m[0], status: js.status, body: textOf(js) });
    }
  }
  const hits = [];
  for (const blob of blobs) {
    for (const phrase of removed) {
      if (blob.body.includes(phrase)) hits.push({ url: blob.url, phrase });
    }
  }
  const rangeRe = /60\s*[–—-]{1,2}\s*80|60\s+a\s+80|60\s+to\s+80/g;
  const ranges = [];
  for (const blob of blobs) {
    for (const m of blob.body.matchAll(rangeRe)) {
      const at = m.index;
      const window = blob.body.slice(Math.max(0, at - 80), at + 80).replace(/\s+/g, " ");
      ranges.push({ url: blob.url, match: m[0], window });
    }
  }
  writeFileSync(`${ROOT}/evidence/M07-claim.json`, JSON.stringify({ removedHits: hits, ranges, chunks: seen.size }, null, 2));
  const rangeTest = (body) => /60\s*[–—-]{1,2}\s*80|60\s+a\s+80|60\s+to\s+80/.test(body);
  const a2 = blobs.find((b) => b.url === "/read/read-tarefa-mensagem");
  const a2bad = a2 ? rangeTest(a2.body) : true;
  const b1Urls = ["/read/read-tarefa-b1-carta-amigo", "/read/read-tarefa-b1-email-formal", "/read/read-tarefa-b1-postal"];
  const b1bad = b1Urls.filter((url) => rangeTest(blobs.find((b) => b.url === url)?.body || "missing"));
  const ok = hits.length === 0 && !a2bad && b1bad.length === 0;
  add(
    "M07",
    "A2 60-80 claim is gone",
    ok ? "PASS" : "FAIL",
    "The removed A2 sentences are absent from the sampled pages and every JS chunk they reference. /read/read-tarefa-mensagem and the three B1 writing tasks (carta, e-mail, postal) contain no 60-80 / 60 a 80 / 60 to 80 range. #302 removed the B1 range that #300 had kept.",
    `removed hits ${hits.length}; a2 page range ${a2bad}; b1 ranges ${b1bad.join(",") || "none"}; range windows ${ranges.length}; chunks ${seen.size}`,
    "evidence/M07-claim.json",
  );

  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: UA });
  const page = await ctx.newPage();
  await page.goto(ORIGIN + "/read/read-tarefa-mensagem", { waitUntil: "domcontentloaded" });
  const counter = page.locator("p.tabular-nums", { hasText: "palavras" });
  const before = await counter.innerText();
  const body = await page.locator("body").innerText();
  await page.locator("textarea").fill("olá senhor");
  const after = await counter.innerText();
  const checklist = body.includes("Cumpri a tarefa: mensagem ao senhorio") && !body.includes("60");
  const check = page.getByRole("button", { name: "Check what stuck" });
  const quiz = page.getByText("Quiz · 1 /");
  for (let attempt = 0; attempt < 6 && !(await quiz.isVisible().catch(() => false)); attempt++) {
    await check.click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(400);
  }
  await quiz.waitFor({ timeout: 8000 });
  await page.getByRole("button", { name: "Two", exact: true }).click();
  const explain = await page.locator("body").innerText();
  const explainOk = explain.includes("Two short texts.") && !explain.includes("60");
  await page.screenshot({ path: `${SHOTS}/a2-message-counter-390.png` });
  await page.goto(ORIGIN + "/read/read-tarefa-postal", { waitUntil: "domcontentloaded" });
  const postal = await page.locator("p.tabular-nums", { hasText: "palavras" }).innerText();
  await page.screenshot({ path: `${SHOTS}/postal-counter.png` });
  await page.goto(ORIGIN + "/read/read-tarefa-b1-carta-amigo", { waitUntil: "domcontentloaded" });
  const b1counter = await page.locator("p.tabular-nums", { hasText: "palavras" }).innerText();
  const b1body = await page.locator("body").innerText();
  await ctx.close();
  const b1range = /60\s*a\s*80|60\s*[–-]80|60\s+to\s+80/.test(b1body);
  const counterOk = before === "0 palavras" && after === "2 palavras" && postal === "0 / 40–60 palavras" && b1counter === "0 palavras" && b1body.includes("No DEPLE B1") && !b1range;
  writeFileSync(`${ROOT}/evidence/M08-counter.json`, JSON.stringify({ before, after, checklist, explainOk, postal, b1counter, explainHas60: explain.includes("60") }, null, 2));
  add(
    "M08",
    "Word counter and kept ranges",
    counterOk && checklist && explainOk ? "PASS" : "FAIL",
    "A2 message counter is 0 palavras, then 2 palavras after two words, with no 60 on the page. Checklist is mensagem ao senhorio. Quiz explain is Two short texts. Postcard counter is 0 / 40–60 palavras. B1 letter counter is 0 palavras, the page says No DEPLE B1, and it does not say 60 a 80 or 60–80",
    `before ${before}; after ${after}; checklist ${checklist}; explain ${explainOk}; postal ${postal}; b1 ${b1counter}`,
    "evidence/M08-counter.json",
  );
}

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
try {
  await radioScan(browser);
  await terminology(browser);
  await drill(browser);
  await claim(browser);
} catch (err) {
  add("M99", "PR suite aborted", "FAIL", "The PR-focused run finishes every case", String(err?.stack || err), "");
  console.error(err);
} finally {
  await browser.close();
  writeFileSync(`${ROOT}/evidence/pr-results.json`, JSON.stringify(results, null, 2));
  const failed = results.filter((r) => r.status === "FAIL");
  console.log(`pr pass=${results.filter((r) => r.status === "PASS").length} fail=${failed.length}`);
  if (failed.length) process.exitCode = 1;
}
