/**
 * PR-focused checks for #302 (issue #292) against bica staging.
 * Application code is not modified. Expectations are the ones in TEST_PLAN.md.
 */
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { ORIGIN, ROOT, UA, request, textOf } from "./lib.mjs";

const { chromium } = createRequire(import.meta.url)("/agent/repos/bica/node_modules/playwright/index.js");
const SHOTS = `${ROOT}/screenshots`;
mkdirSync(SHOTS, { recursive: true });
mkdirSync(`${ROOT}/evidence`, { recursive: true });

const results = [];
function add(id, title, status, expected, actual, evidence) {
  results.push({ id, title, type: "PR-focused", status, expected, actual, evidence });
  console.log(`${status} ${id} ${title}`);
}

const B1_LESSONS = [
  "b1-historia", "b1-noticias", "b1-radio", "b1-livro", "b1-subjuntivo",
  "b1-trabalho-serio", "b1-bula", "b1-predio", "b1-ambiente",
];
const A2_LESSONS = [
  "a2-tempo", "a2-ontem", "a2-gosto", "a2-trabalho", "a2-tempos-livres", "a2-amigos",
  "a2-planos", "a2-farmacia", "a2-saude", "a2-compras", "a2-hotel", "a2-telefone",
  "a2-ctt-banco", "a2-casa", "a2-papeis", "a2-escola", "a2-comboio-carro",
  "a2-empadronamento", "a2-imt", "a2-irs", "a2-seguranca-social",
];

function seed(ids) {
  const completed = {};
  for (const id of ids) {
    completed[id] = { quizScore: 1, quizTotal: 1, xp: 10, completedAt: "2026-12-08T12:00:00.000Z" };
  }
  return {
    state: {
      completed,
      xp: ids.length * 10,
      streak: 1,
      lastStudyDate: "2026-12-08",
      floor: "A1",
      floorUpdatedAt: null,
      cards: {},
      savedWords: {},
      weeklyGoal: null,
    },
    version: 0,
  };
}

async function overflow(page) {
  return page.evaluate(() => {
    const el = document.documentElement;
    return { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, overflow: el.scrollWidth > el.clientWidth + 1 };
  });
}

async function shot(page, name) {
  await page.screenshot({ path: `${SHOTS}/${name}` });
  return `screenshots/${name}`;
}

function launch() {
  return chromium.launch({
    executablePath: "/usr/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
}

async function seededPage(browser, ids, width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, userAgent: UA });
  await ctx.addInitScript((payload) => localStorage.setItem("bica.progress.v1", JSON.stringify(payload)), seed(ids));
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err?.message || err)));
  page.errors = errors;
  return { ctx, page, errors };
}

async function timerBits(page) {
  return page.evaluate(() => {
    const timer = document.querySelector('[role="timer"]');
    const label = timer?.previousElementSibling?.textContent?.trim() || "";
    const value = timer?.textContent?.trim() || "";
    const live = [...document.querySelectorAll("[aria-live='polite']")].map((el) => el.textContent.trim()).filter(Boolean).join(" | ");
    const button = [...document.querySelectorAll("button")].map((b) => b.textContent.replace(/\s+/g, " ").trim()).find((t) => /timer/.test(t)) || "";
    const pressed = [...document.querySelectorAll("button")].find((b) => /timer/.test(b.textContent))?.getAttribute("aria-pressed");
    const h1 = document.querySelector("h1");
    const h1Style = h1 ? getComputedStyle(h1).textOverflow : "";
    return { label, value, live, button, pressed, h1: h1?.textContent?.trim() || "", h1Style };
  });
}

async function answer(page, step) {
  if (step.type === "type") {
    await page.locator("#typed-answer").fill(step.text);
    await page.getByRole("button", { name: "Check", exact: true }).click();
  } else {
    await page.getByRole("button", { name: step.name, exact: true }).click();
  }
  await page.getByText("That's it.", { exact: true }).waitFor({ timeout: 8000 });
  const see = page.getByRole("button", { name: "See results", exact: true });
  if (await see.count()) await see.click();
  else await page.getByRole("button", { name: "Next", exact: true }).click();
}

const BY_PROMPT = [
  ["Where is the fish?", { name: "At the stall next door" }],
  ["They only take cash.", { name: "False" }],
  ["Tanto faz", { name: "Either is fine" }],
  ["On Saturday the bakery closes at", { name: "13:00" }],
  ["The bakery is open on Sundays.", { name: "False" }],
  ["Encerrado", { name: "Closed (PT form)" }],
  ["public holiday", { type: "type", text: "feriado" }],
  ["What time does she propose?", { name: "20:00" }],
  ["Combinado", { name: "Close a plan" }],
  ["how about", { type: "type", text: "que tal" }],
  ["Where is Ana?", { name: "Porto" }],
  ["Giro", { name: "Lovely" }],
  ["francesinha today", { name: "True" }],
  ["When is the meeting?", { name: "January 15 at 20:30" }],
  ["cannot attend can vote", { name: "True" }],
  ["What is on the agenda?", { name: "The roof works and the cleaning contract" }],
  ["Quem não puder", { type: "type", text: "Quem não puder aparecer pode enviar o voto por escrito" }],
  ["new rent from March", { name: "850 euros" }],
  ["reply by the end of the month", { name: "True" }],
  ["Se tiver alguma dúvida", { type: "type", text: "Se tiver alguma dúvida, podemos falar por telefone" }],
  ["Lorry traffic", { name: "Stopped during the morning" }],
  ["Câmara", { name: "City hall" }],
  ["ran on time", { name: "False" }],
  ["on a whim", { type: "type", text: "à toa" }],
  ["Maximum in 24 hours?", { name: "6 tablets" }],
  ["must you NOT take it", { name: "If you are allergic to paracetamol" }],
  ["down the drain", { name: "False" }],
  ["posologia", { type: "type", text: "posologia" }],
];

async function walkReading(page) {
  const seen = [];
  for (let i = 0; i < 20; i++) {
    if (await page.getByRole("button", { name: "Start writing", exact: true }).count()) {
      return { seen, bridge: true };
    }
    const snap = await page.evaluate(() => ({
      piece: document.querySelector("article h2")?.textContent?.trim() || "",
      prompt: [...document.querySelectorAll("article article h2")].at(-1)?.textContent?.trim() || "",
      feedback: document.getElementById("quiz-result")?.textContent?.trim() || "",
    }));
    if (!snap.prompt) return { seen, bridge: false, stuck: "no quiz", ...snap };
    const step = BY_PROMPT.find(([needle]) => snap.prompt.includes(needle))?.[1];
    if (!step) return { seen, bridge: false, stuck: snap.prompt, ...snap };
    if (!snap.feedback) {
      if (step.type === "type") {
        await page.locator("#typed-answer").fill(step.text);
        await page.getByRole("button", { name: "Check", exact: true }).click();
      } else {
        await page.getByRole("button", { name: step.name, exact: true }).click();
      }
      const feedback = await page.evaluate(() => document.getElementById("quiz-result")?.textContent?.trim() || "");
      seen.push({ ...snap, answered: step.name || step.text, feedback });
      if (feedback !== "That's it.") return { seen, bridge: false, stuck: snap.prompt };
    } else {
      seen.push({ ...snap, stale: true });
    }
    const see = page.getByRole("button", { name: "See results", exact: true });
    const next = page.getByRole("button", { name: "Next", exact: true });
    if (await see.count()) await see.click();
    else if (await next.count()) await next.click();
    else return { seen, bridge: false, stuck: "no next" };
  }
  return { seen, bridge: false, stuck: "limit" };
}

const browser = await launch();

try {
  // E01 — B1 oral part 2 is a workplace scene
  {
    const expected = "Unlocked or not, /speak/exame-b1-simulacao shows Exame oral B1 — simulação, partner Your supervisor (o chefe), opener Bom dia. Queria falar comigo? Diga lá., setting text about a professional situation and days off, goals queria pedir uns dias de férias and quem me pode substituir, image /scenes/office.jpg, register você, and Prática, não é o exame oficial. It does not show Em que posso ajudar or junta de freguesia. Part 1 /speak/exame-b1-identificacao still shows Diga-me quem é. No horizontal overflow at 375 or 1280. No page errors.";
    try {
      const { ctx, page, errors } = await seededPage(browser, [], 375, 812);
      const reqs = [];
      page.on("request", (r) => reqs.push(r.url()));
      await page.goto(ORIGIN + "/speak/exame-b1-simulacao", { waitUntil: "domcontentloaded", timeout: 45000 });
      await page.getByRole("heading", { name: "Exame oral B1 — simulação" }).waitFor({ timeout: 8000 });
      const body = await page.evaluate(() => document.body.innerText + "\n" + document.body.textContent);
      const setting = page.locator("p.whitespace-pre-line");
      const whiteSpace = await setting.evaluate((el) => getComputedStyle(el).whiteSpace);
      const srcs = await page.evaluate(() => [...document.images].map((i) => i.getAttribute("src")));
      const ov375 = await overflow(page);
      const s375 = await shot(page, "e01-oral-part2-375.png");
      await page.setViewportSize({ width: 1280, height: 800 });
      const ov1280 = await overflow(page);
      const s1280 = await shot(page, "e01-oral-part2-1280.png");
      await page.goto(ORIGIN + "/speak/exame-b1-identificacao", { waitUntil: "domcontentloaded", timeout: 45000 });
      await page.getByRole("heading", { name: "Exame oral B1 — identificação" }).waitFor({ timeout: 8000 });
      const part1 = await page.locator("body").innerText();
      const checks = {
        title: body.includes("Exame oral B1 — simulação"),
        partner: body.toLowerCase().includes("your supervisor (o chefe)"),
        opener: body.includes("Bom dia. Queria falar comigo? Diga lá."),
        professional: /professional situation|small company in Lisbon/i.test(body),
        daysOff: /days off|dias de férias/i.test(body),
        goalCover: body.includes("quem me pode substituir"),
        polite: /o senhor \/ a senhora/.test(body),
        voce: body.includes("você"),
        practice: body.includes("Prática, não é o exame oficial"),
        office: srcs.some((s) => (s || "").includes("/scenes/office.jpg")),
        officeReq: reqs.some((u) => u.includes("/scenes/office.jpg")),
        noClerk: !body.includes("Em que posso ajudar"),
        noJunta: !/junta de freguesia/i.test(body),
        preLine: whiteSpace === "pre-line",
        part1: part1.includes("Diga-me quem é"),
        ov375: !ov375.overflow,
        ov1280: !ov1280.overflow,
        errors: errors.length === 0,
      };
      const ok = Object.values(checks).every(Boolean);
      writeFileSync(`${ROOT}/evidence/E01.json`, JSON.stringify({ checks, ov375, ov1280, errors, whiteSpace }, null, 2));
      add("E01", "B1 oral part 2 is a workplace scene", ok ? "PASS" : "FAIL", expected, JSON.stringify(checks), `${s375} ${s1280}`);
      await ctx.close();
    } catch (err) {
      add("E01", "B1 oral part 2 is a workplace scene", "FAIL", expected, String(err?.stack || err), "");
    }
  }

  // E02 — B1 oral part 3 teletrabalho
  {
    const expected = " /speak/exame-b1-atualidade shows Exame oral B1 — atualidade, opener Já leu a informação? Diga-me, o que acha do teletrabalho?, and a setting whose text contains Informação — Teletrabalho plus the two opinion lines about working from home, with a line break (white-space pre-line). Goals include segundo a informação and e o senhor / a senhora, o que acha?. The page does not contain trabalho remoto or remote work. No horizontal overflow at 375 or 1280. No page errors.";
    try {
      const { ctx, page, errors } = await seededPage(browser, [], 375, 812);
      await page.goto(ORIGIN + "/speak/exame-b1-atualidade", { waitUntil: "domcontentloaded", timeout: 45000 });
      await page.getByRole("heading", { name: "Exame oral B1 — atualidade" }).waitFor({ timeout: 8000 });
      const setting = page.locator("p.whitespace-pre-line");
      const text = await setting.innerText();
      const whiteSpace = await setting.evaluate((el) => getComputedStyle(el).whiteSpace);
      const body = await page.locator("body").innerText();
      const ov375 = await overflow(page);
      const s375 = await shot(page, "e02-teletrabalho-375.png");
      await page.setViewportSize({ width: 1280, height: 800 });
      const ov1280 = await overflow(page);
      const s1280 = await shot(page, "e02-teletrabalho-1280.png");
      const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
      const checks = {
        title: body.includes("Exame oral B1 — atualidade"),
        opener: body.includes("Já leu a informação? Diga-me, o que acha do teletrabalho?"),
        sheet: text.includes("Informação — Teletrabalho"),
        lineHome: text.includes("trabalham a partir de casa"),
        lineAlone: text.includes("mais sozinhas"),
        breaks: lines.length >= 3,
        preLine: whiteSpace === "pre-line",
        goalInfo: /segundo a informação/i.test(body),
        goalBack: /o que acha\?/i.test(body),
        practice: body.includes("Prática, não é o exame oficial"),
        noRemoto: !/trabalho remoto/i.test(body),
        noRemoteWork: !/remote work/i.test(body),
        ov375: !ov375.overflow,
        ov1280: !ov1280.overflow,
        errors: errors.length === 0,
      };
      const ok = Object.values(checks).every(Boolean);
      writeFileSync(`${ROOT}/evidence/E02.json`, JSON.stringify({ checks, lines, whiteSpace, ov375, ov1280, errors }, null, 2));
      add("E02", "B1 oral part 3 covers teletrabalho", ok ? "PASS" : "FAIL", expected, JSON.stringify(checks), `${s375} ${s1280}`);
      await ctx.close();
    } catch (err) {
      add("E02", "B1 oral part 3 covers teletrabalho", "FAIL", expected, String(err?.stack || err), "");
    }
  }

  // E03 — timer optional, 30+60 strip, exam usable without it
  {
    const expected = "With B1 lessons complete, /ciple/b1 shows a separate strip labelled Reading · 30 min, role=timer 30:00, button Start timer, and status Optional. It never cuts you off. The button has no aria-pressed. Without starting the timer, choosing January 15 at 20:30 shows That's it. and the strip stays 30:00 with Start timer. No horizontal overflow at 375 or 1280. The h1 text-overflow is not ellipsis. No page errors.";
    try {
      const { ctx, page, errors } = await seededPage(browser, B1_LESSONS, 375, 812);
      await page.goto(ORIGIN + "/ciple/b1", { waitUntil: "domcontentloaded", timeout: 45000 });
      await page.getByText("Reunião de moradores").waitFor({ timeout: 8000 });
      const before = await timerBits(page);
      const ov375 = await overflow(page);
      const s375 = await shot(page, "e03-b1-timer-off-375.png");
      await page.setViewportSize({ width: 1280, height: 800 });
      const ov1280 = await overflow(page);
      const s1280 = await shot(page, "e03-b1-timer-off-1280.png");
      await page.setViewportSize({ width: 375, height: 812 });
      await page.getByRole("button", { name: "January 15 at 20:30", exact: true }).click();
      await page.getByText("That's it.", { exact: true }).waitFor({ timeout: 8000 });
      const after = await timerBits(page);
      const checks = {
        label: before.label === "Reading · 30 min",
        value: before.value === "30:00",
        button: before.button === "Start timer",
        idle: before.live === "Optional. It never cuts you off.",
        noPressed: before.pressed === null,
        still: after.value === "30:00" && after.button === "Start timer" && after.live.includes("Optional. It never cuts you off."),
        answered: true,
        h1: before.h1 === "DEPLE B1 practice" && before.h1Style !== "ellipsis",
        ov375: !ov375.overflow,
        ov1280: !ov1280.overflow,
        errors: errors.length === 0,
      };
      const ok = Object.values(checks).every(Boolean);
      writeFileSync(`${ROOT}/evidence/E03.json`, JSON.stringify({ checks, before, after, ov375, ov1280, errors }, null, 2));
      add("E03", "B1 timer is optional and split 30 + 60", ok ? "PASS" : "FAIL", expected, JSON.stringify(checks), `${s375} ${s1280}`);
      await ctx.close();
    } catch (err) {
      add("E03", "B1 timer is optional and split 30 + 60", "FAIL", expected, String(err?.stack || err), "");
    }
  }

  // E04 — fake clock to 0:00
  {
    const expected = "On the B1 set, Start timer then a Playwright clock fast-forward of 25:01 shows status 5 minutes left; a further 4:00 shows 1 minute left; a further 1:05 shows role=timer 00:00, button Restart timer, and status Time is up. Keep going or finish. The reading text is still on screen. Clicking Restart timer returns 30:00, Pause timer, and Timer started. Pause then shows Resume timer and Paused., and a further fast-forward leaves the timer at 30:00. Resume shows Pause timer and Timer resumed.";
    try {
      const { ctx, page, errors } = await seededPage(browser, B1_LESSONS, 375, 812);
      await page.clock.install({ time: new Date("2026-12-08T12:00:00Z") });
      await page.goto(ORIGIN + "/ciple/b1", { waitUntil: "domcontentloaded", timeout: 45000 });
      await page.getByText("Reunião de moradores").waitFor({ timeout: 8000 });
      await page.getByRole("button", { name: "Start timer", exact: true }).click();
      await page.getByRole("button", { name: "Pause timer", exact: true }).waitFor({ timeout: 8000 });
      await page.clock.fastForward("25:01");
      await page.getByText("5 minutes left").waitFor({ timeout: 8000 });
      const at5 = await timerBits(page);
      await page.clock.fastForward("04:00");
      await page.getByText("1 minute left").waitFor({ timeout: 8000 });
      const at1 = await timerBits(page);
      await page.clock.fastForward("01:05");
      await page.getByRole("button", { name: "Restart timer", exact: true }).waitFor({ timeout: 8000 });
      const at0 = await timerBits(page);
      const stillReading = (await page.locator("body").innerText()).includes("Reunião de moradores");
      const s0 = await shot(page, "e04-restart-timer-375.png");
      await page.setViewportSize({ width: 1280, height: 800 });
      const ov1280 = await overflow(page);
      const s1280 = await shot(page, "e04-restart-timer-1280.png");
      await page.getByRole("button", { name: "Restart timer", exact: true }).click();
      await page.getByRole("button", { name: "Pause timer", exact: true }).waitFor({ timeout: 8000 });
      const restarted = await timerBits(page);
      await page.getByRole("button", { name: "Pause timer", exact: true }).click();
      await page.getByRole("button", { name: "Resume timer", exact: true }).waitFor({ timeout: 8000 });
      const paused = await timerBits(page);
      await page.clock.fastForward("05:00");
      const held = await timerBits(page);
      await page.getByRole("button", { name: "Resume timer", exact: true }).click();
      await page.getByRole("button", { name: "Pause timer", exact: true }).waitFor({ timeout: 8000 });
      const resumed = await timerBits(page);
      const ov375 = await page.setViewportSize({ width: 375, height: 812 }).then(() => overflow(page));
      const checks = {
        five: at5.live.includes("5 minutes left"),
        one: at1.live.includes("1 minute left"),
        zero: at0.value === "00:00" && at0.button === "Restart timer" && at0.live.includes("Time is up. Keep going or finish."),
        stillReading,
        restart: restarted.value === "30:00" && restarted.button === "Pause timer" && restarted.live.includes("Timer started."),
        pause: paused.button === "Resume timer" && paused.live.includes("Paused.") && paused.value === "30:00",
        held: held.value === "30:00" && held.button === "Resume timer",
        resume: resumed.button === "Pause timer" && resumed.live.includes("Timer resumed."),
        ov375: !ov375.overflow,
        ov1280: !ov1280.overflow,
        errors: errors.length === 0,
      };
      const ok = Object.values(checks).every(Boolean);
      writeFileSync(`${ROOT}/evidence/E04.json`, JSON.stringify({ checks, at5, at1, at0, restarted, paused, held, resumed, errors }, null, 2));
      add("E04", "B1 timer shows Restart timer at 0:00", ok ? "PASS" : "FAIL", expected, JSON.stringify(checks), `${s0} ${s1280}`);
      await ctx.close();
    } catch (err) {
      add("E04", "B1 timer shows Restart timer at 0:00", "FAIL", expected, String(err?.stack || err), "");
    }
  }

  // E05 — A2 stays 75
  {
    const expected = "With A2 lessons complete, /ciple shows strip Timer · 75 min, role=timer 75:00, button Start timer, status Optional. It never cuts you off. It does not show Reading · 30 min or Writing · 60 min. Answering At the stall next door without starting the timer shows That's it. and leaves 75:00 and Start timer. No overflow at 375 or 1280. No page errors.";
    try {
      const { ctx, page, errors } = await seededPage(browser, A2_LESSONS, 1280, 800);
      await page.goto(ORIGIN + "/ciple", { waitUntil: "domcontentloaded", timeout: 45000 });
      await page.getByText("O talho").waitFor({ timeout: 8000 });
      const before = await timerBits(page);
      const body = await page.locator("body").innerText();
      const ov1280 = await overflow(page);
      const s1280 = await shot(page, "e05-a2-timer-1280.png");
      await page.setViewportSize({ width: 375, height: 812 });
      const ov375 = await overflow(page);
      const s375 = await shot(page, "e05-a2-timer-375.png");
      await page.getByRole("button", { name: "At the stall next door", exact: true }).click();
      await page.getByText("That's it.", { exact: true }).waitFor({ timeout: 8000 });
      const after = await timerBits(page);
      const checks = {
        label: before.label === "Timer · 75 min",
        value: before.value === "75:00",
        button: before.button === "Start timer",
        idle: before.live.includes("Optional. It never cuts you off."),
        noSplit: !body.includes("Reading · 30 min") && !body.includes("Writing · 60 min"),
        still: after.value === "75:00" && after.button === "Start timer",
        ov375: !ov375.overflow,
        ov1280: !ov1280.overflow,
        errors: errors.length === 0,
      };
      const ok = Object.values(checks).every(Boolean);
      writeFileSync(`${ROOT}/evidence/E05.json`, JSON.stringify({ checks, before, after, errors }, null, 2));
      add("E05", "A2 exam timer stays at 75 minutes", ok ? "PASS" : "FAIL", expected, JSON.stringify(checks), `${s375} ${s1280}`);
      await ctx.close();
    } catch (err) {
      add("E05", "A2 exam timer stays at 75 minutes", "FAIL", expected, String(err?.stack || err), "");
    }
  }

  // E06, E09, and E10 are owned by pr303.mjs for this release.

  // E07 — No DEPLE B1 and old wording gone
  {
    const expected = "Visible text on /read/read-tarefa-b1-carta-amigo, /read/read-tarefa-b1-email-formal, and /read/read-tarefa-b1-postal contains the exact phrase No DEPLE B1. The letter says a escrita tem duas partes. The email says a Parte I pode ser uma carta. The postcard says Parte II. None of those pages, /practice, or the B1 oral pages show 60 a 80, 60 to 80, 60–80, DIPLE B1, Reading, writing and listening, 100 minutes, or 100 min timer. The letter quiz option Part I: a text or a letter; Part II: a message or a postcard shows That's it. Counters are 0 palavras. No overflow at 375.";
    try {
      const pages = [
        "/read/read-tarefa-b1-carta-amigo",
        "/read/read-tarefa-b1-email-formal",
        "/read/read-tarefa-b1-postal",
        "/practice",
        "/speak/exame-b1-simulacao",
        "/speak/exame-b1-atualidade",
        "/ciple/b1",
      ];
      const fetched = {};
      for (const path of pages) {
        const res = await request(path);
        fetched[path] = { status: res.status, body: textOf(res) };
      }
      const banned = /60\s*a\s*80|60\s+to\s+80|60\s*[–—-]{1,2}\s*80|DIPLE B1|Reading, writing and listening, 100 minutes|100 min timer/;
      const bannedHits = Object.entries(fetched).flatMap(([path, row]) => (banned.test(row.body) ? [path] : []));
      const phrases = {
        carta: fetched["/read/read-tarefa-b1-carta-amigo"].body.includes("No DEPLE B1") && fetched["/read/read-tarefa-b1-carta-amigo"].body.includes("a escrita tem duas partes"),
        email: fetched["/read/read-tarefa-b1-email-formal"].body.includes("No DEPLE B1") && fetched["/read/read-tarefa-b1-email-formal"].body.includes("a Parte I pode ser uma carta"),
        postal: fetched["/read/read-tarefa-b1-postal"].body.includes("No DEPLE B1") && fetched["/read/read-tarefa-b1-postal"].body.includes("Parte II"),
        practice: fetched["/practice"].body.includes("Reading 30 min, writing 60 min, practice — not the official exam."),
        statuses: Object.values(fetched).every((r) => r.status === 200),
        banned: bannedHits.length === 0,
      };
      const { ctx, page, errors } = await seededPage(browser, [], 375, 812);
      await page.goto(ORIGIN + "/read/read-tarefa-b1-carta-amigo", { waitUntil: "domcontentloaded", timeout: 45000 });
      await page.getByText("No DEPLE B1").first().waitFor({ timeout: 8000 });
      const counter = (await page.locator("p.tabular-nums", { hasText: "palavras" }).innerText()).trim();
      const ov = await overflow(page);
      const s375 = await shot(page, "e07-carta-375.png");
      await page.setViewportSize({ width: 1280, height: 800 });
      const s1280 = await shot(page, "e07-carta-1280.png");
      const check = page.getByRole("button", { name: "Check what stuck" });
      for (let i = 0; i < 6 && !(await page.getByText("DEPLE B1 writing has").isVisible().catch(() => false)); i++) {
        await check.click({ timeout: 2000 }).catch(() => {});
        await page.waitForTimeout(300);
      }
      await page.getByRole("button", { name: "Part I: a text or a letter; Part II: a message or a postcard", exact: true }).click();
      await page.getByText("That's it.", { exact: true }).waitFor({ timeout: 8000 });
      const explain = await page.locator("body").innerText();
      await page.goto(ORIGIN + "/read/read-tarefa-b1-postal", { waitUntil: "domcontentloaded", timeout: 45000 });
      await page.getByText("Um postal para um amigo", { exact: true }).waitFor({ timeout: 8000 });
      const postal = await page.locator("body").innerText();
      const postalCounter = (await page.locator("p.tabular-nums", { hasText: "palavras" }).innerText()).trim();
      const ovP = await overflow(page);
      const sPost = await shot(page, "e07-postal-1280.png");
      await page.setViewportSize({ width: 375, height: 812 });
      const ovP375 = await overflow(page);
      const sPost375 = await shot(page, "e07-postal-375.png");
      const checks = {
        ...phrases,
        counter: counter === "0 palavras",
        explain: explain.includes("Parte I: um texto ou uma carta. Parte II: uma mensagem ou um postal."),
        postalTitle: postal.includes("Um postal para um amigo") && postal.includes("No DEPLE B1"),
        postalCounter: postalCounter === "0 palavras",
        ov: !ov.overflow && !ovP.overflow && !ovP375.overflow,
        errors: errors.length === 0,
      };
      const ok = Object.values(checks).every(Boolean);
      writeFileSync(`${ROOT}/evidence/E07.json`, JSON.stringify({ checks, bannedHits, counter, postalCounter, errors }, null, 2));
      add("E07", "Copy says No DEPLE B1 and the old wording is gone", ok ? "PASS" : "FAIL", expected, JSON.stringify({ checks, bannedHits }), `${s375} ${s1280} ${sPost} ${sPost375}`);
      await ctx.close();
    } catch (err) {
      add("E07", "Copy says No DEPLE B1 and the old wording is gone", "FAIL", expected, String(err?.stack || err), "");
    }
  }

  // E08 — practice card, counts, bundle
  {
    const expected = "GET /practice is 200 and contains Reading 30 min, writing 60 min, practice — not the official exam. and Read · 0/20. It does not contain 100 minutes or Reading, writing and listening, 100 minutes. The A2 card still says Reading and writing, 75 minutes. A JS chunk referenced by /ciple/b1 contains Restart timer, teletrabalho, No DEPLE B1, and Reading 30 min, writing 60 min, and does not contain the removed sentence a escrita inclui uma carta informal a um amigo — 60 a 80 palavras. No overflow at 375.";
    try {
      const practice = await request("/practice");
      const html = textOf(practice);
      const chunkUrls = [...html.matchAll(/\/assets\/[^"']+\.js/g)].map((m) => m[0]);
      const b1 = await request("/ciple/b1");
      for (const m of textOf(b1).matchAll(/\/assets\/[^"']+\.js/g)) chunkUrls.push(m[0]);
      const unique = [...new Set(chunkUrls)];
      let blob = "";
      for (const url of unique) {
        const js = await request(url);
        if (js.status === 200) blob += `\n${textOf(js)}`;
      }
      const removed = "a escrita inclui uma carta informal a um amigo — 60 a 80 palavras";
      const checks = {
        status: practice.status === 200,
        split: html.includes("Reading 30 min, writing 60 min, practice — not the official exam."),
        readHtml: /Read ·\s*(?:<!-- -->)?0(?:<!-- -->)?\/(?:<!-- -->)?20/.test(html),
        no100: !html.includes("100 minutes") && !html.includes("Reading, writing and listening, 100 minutes"),
        a2: html.includes("Reading and writing, 75 minutes"),
        restart: blob.includes("Restart timer"),
        tele: blob.includes("teletrabalho"),
        phrase: blob.includes("No DEPLE B1"),
        card: blob.includes("Reading 30 min, writing 60 min"),
        oldGone: !blob.includes(removed) && !html.includes(removed),
      };
      const { ctx, page, errors } = await seededPage(browser, [], 375, 812);
      await page.goto(ORIGIN + "/practice", { waitUntil: "domcontentloaded", timeout: 45000 });
      await page.getByText("Reading 30 min, writing 60 min").waitFor({ timeout: 8000 });
      const visible = await page.locator("body").innerText();
      const ov = await overflow(page);
      const s375 = await shot(page, "e08-practice-375.png");
      await page.setViewportSize({ width: 1280, height: 800 });
      const s1280 = await shot(page, "e08-practice-1280.png");
      checks.visibleSplit = visible.includes("Reading 30 min, writing 60 min");
      const visibleRaw = await page.evaluate(() => document.body.textContent || "");
      checks.visibleRead = /read · 0\/20/i.test(visible) || visibleRaw.includes("Read · 0/20");
      checks.ov = !ov.overflow;
      checks.errors = errors.length === 0;
      const ok = Object.values(checks).every(Boolean);
      writeFileSync(`${ROOT}/evidence/E08.json`, JSON.stringify({ checks, chunks: unique.length, errors }, null, 2));
      add("E08", "Practice card, page count, and bundle strings", ok ? "PASS" : "FAIL", expected, JSON.stringify(checks), `${s375} ${s1280}`);
      await ctx.close();
    } catch (err) {
      add("E08", "Practice card, page count, and bundle strings", "FAIL", expected, String(err?.stack || err), "");
    }
  }
} finally {
  await browser.close();
}

writeFileSync(`${ROOT}/evidence/pr302-results.json`, JSON.stringify(results, null, 2));
const failed = results.filter((r) => r.status !== "PASS");
if (failed.length) {
  console.error(`PR302 not all pass: ${failed.map((f) => f.id).join(", ")}`);
  process.exitCode = 1;
}
