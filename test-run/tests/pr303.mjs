/**
 * PR #303 (issue #304) against bica staging.
 * Expectations are in test-run/TEST_PLAN.md (E06, E09, E10).
 * Application code is not modified.
 */
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { ORIGIN, ROOT, UA } from "./lib.mjs";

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

const A2_PIECES = [
  { piece: "O talho", quiz: "Quiz · 1 / 3", prompt: "Where is the fish?", n: 3 },
  { piece: "Novo horário", quiz: "Quiz · 1 / 4", prompt: "On Saturday the bakery closes at…", n: 4 },
  { piece: "Mensagem", quiz: "Quiz · 1 / 3", prompt: "What time does she propose?", n: 3 },
  { piece: "Postal", quiz: "Quiz · 1 / 3", prompt: "Where is Ana?", n: 3 },
];
const B1_PIECES = [
  { piece: "Reunião de moradores", quiz: "Quiz · 1 / 4", prompt: "When is the meeting?", n: 4 },
  { piece: "Mensagem do senhorio", quiz: "Quiz · 1 / 3", prompt: "What is the new rent from March?", n: 3 },
  { piece: "A ponte", quiz: "Quiz · 1 / 4", prompt: "Lorry traffic on the bridge was…", n: 4 },
  { piece: "A bula na caixa", quiz: "Quiz · 1 / 4", prompt: "Maximum in 24 hours?", n: 4 },
];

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

async function seededPage(browser, ids, width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, userAgent: UA });
  await ctx.addInitScript((payload) => localStorage.setItem("bica.progress.v1", JSON.stringify(payload)), seed(ids));
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err?.message || err)));
  return { ctx, page, errors };
}

async function timerBits(page) {
  return page.evaluate(() => {
    const timer = document.querySelector('[role="timer"]');
    const label = timer?.previousElementSibling?.textContent?.trim() || "";
    const value = timer?.textContent?.trim() || "";
    const live = [...document.querySelectorAll("[aria-live='polite']")].map((el) => el.textContent.trim()).filter(Boolean).join(" | ");
    const button = [...document.querySelectorAll("button")].map((b) => b.textContent.replace(/\s+/g, " ").trim()).find((t) => /timer/i.test(t)) || "";
    return { label, value, live, button };
  });
}

async function snap(page) {
  return page.evaluate(() => {
    const piece = document.querySelector("article > h2")?.textContent?.replace(/\s+/g, " ").trim() || "";
    const lines = [...document.querySelectorAll("article p")].map((p) => p.textContent.replace(/\s+/g, " ").trim());
    const quiz = lines.find((t) => t.startsWith("Quiz ·")) || "";
    const prompt = document.querySelector("article article h2")?.textContent?.replace(/\s+/g, " ").trim() || "";
    const feedback = document.getElementById("quiz-result")?.textContent?.trim() || "";
    const typed = document.querySelector("#typed-answer");
    const options = [...document.querySelectorAll("article ul button")];
    const highlighted = options
      .filter((b) => /(^|\s)bg-success(\s|$)|(^|\s)bg-danger(\s|$)/.test(b.className))
      .map((b) => b.textContent.trim());
    const pressed = options.filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.textContent.trim());
    const bridge = [...document.querySelectorAll("button")].some((b) => b.textContent.replace(/\s+/g, " ").trim() === "Start writing");
    return {
      piece,
      quiz,
      prompt,
      feedback,
      typed: typed ? typed.value : null,
      highlighted,
      pressed,
      bridge,
    };
  });
}

function stepFor(prompt) {
  return BY_PROMPT.find(([needle]) => prompt.includes(needle))?.[1] || null;
}

function freshProblems(row, expected) {
  const problems = [];
  if (!expected) {
    problems.push(`unexpected piece ${row.piece}`);
    return problems;
  }
  if (row.piece !== expected.piece) problems.push(`piece ${row.piece} !== ${expected.piece}`);
  if (row.quiz !== expected.quiz) problems.push(`quiz ${JSON.stringify(row.quiz)} !== ${expected.quiz}`);
  if (row.prompt !== expected.prompt) problems.push(`prompt ${JSON.stringify(row.prompt)}`);
  if (row.feedback) problems.push(`feedback already ${row.feedback}`);
  if (row.typed) problems.push(`typed already ${JSON.stringify(row.typed)}`);
  if (row.highlighted.length) problems.push(`preselected ${row.highlighted.join(",")}`);
  if (row.pressed.length) problems.push(`aria-pressed ${row.pressed.join(",")}`);
  return problems;
}

/**
 * Answer reading questions until Start writing, or until `stop` returns true
 * after a scored question. Records the opening snap of every piece.
 */
async function walkReading(page, { stop, onOpen } = {}) {
  const opens = [];
  const scored = [];
  const beforeSee = [];
  let pieceIndex = -1;
  let lastKey = "";
  for (let i = 0; i < 40; i++) {
    const cur = await snap(page);
    if (cur.bridge) return { opens, scored, beforeSee, bridge: true, stuck: null };
    if (!cur.prompt) return { opens, scored, beforeSee, bridge: false, stuck: "no quiz", cur };
    const key = `${cur.piece}|${cur.quiz}|${cur.prompt}`;
    if (key === lastKey && cur.feedback) {
      return { opens, scored, beforeSee, bridge: false, stuck: "same question after answer", cur };
    }
    lastKey = key;
    if (cur.quiz.startsWith("Quiz · 1 /") && !opens.some((o) => o.piece === cur.piece)) {
      pieceIndex += 1;
      opens.push({ ...cur, pieceIndex });
      if (onOpen) await onOpen(cur);
    }
    if (cur.feedback) {
      return { opens, scored, beforeSee, bridge: false, stuck: "feedback before answer", cur };
    }
    const step = stepFor(cur.prompt);
    if (!step) return { opens, scored, beforeSee, bridge: false, stuck: `no step for ${cur.prompt}`, cur };
    if (step.type === "type") {
      await page.locator("#typed-answer").fill(step.text);
      await page.getByRole("button", { name: "Check", exact: true }).click();
    } else {
      await page.getByRole("button", { name: step.name, exact: true }).click();
    }
    const feedback = await page.locator("#quiz-result").innerText({ timeout: 8000 }).catch(() => "");
    scored.push({ piece: cur.piece, prompt: cur.prompt, answer: step.name || step.text, feedback: feedback.trim() });
    if (feedback.trim() !== "That's it.") {
      return { opens, scored, beforeSee, bridge: false, stuck: `scored ${feedback.trim()} on ${cur.prompt}`, cur };
    }
    if (stop && stop({ opens, scored, cur })) {
      return { opens, scored, beforeSee, bridge: false, stuck: null, stopped: true, cur };
    }
    const see = page.getByRole("button", { name: "See results", exact: true });
    const next = page.getByRole("button", { name: "Next", exact: true });
    const prevPrompt = cur.prompt;
    if (await see.count()) {
      beforeSee.push(await timerBits(page));
      await see.click();
    } else if (await next.count()) {
      await next.click();
    } else {
      return { opens, scored, beforeSee, bridge: false, stuck: "no next", cur };
    }
    await page.waitForFunction(
      (prev) => {
        const bridge = [...document.querySelectorAll("button")].some(
          (b) => b.textContent.replace(/\s+/g, " ").trim() === "Start writing",
        );
        const prompt = document.querySelector("article article h2")?.textContent?.replace(/\s+/g, " ").trim() || "";
        return bridge || (prompt && prompt !== prev);
      },
      prevPrompt,
      { timeout: 8000 },
    );
  }
  return { opens, scored, beforeSee, bridge: false, stuck: "limit" };
}

async function openSet(page, path, heading) {
  await page.goto(ORIGIN + "/practice", { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.goto(ORIGIN + path, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.getByRole("heading", { level: 2, name: heading, exact: true }).waitFor({ timeout: 15000 });
}

const E06_EXPECTED =
  "Each reading piece on /ciple and /ciple/b1 opens at Quiz · 1 / N with no preselected answer, correct answers score That's it., Start writing appears, A2 copy is Next: writing. Your 75-minute timer keeps running., B1 copy is Next: writing, 60 min. Time left over from reading does not carry over., Reading done is not rendered, the B1 strip on that screen is Writing · 60 min at 60:00, the timer just before that screen is neither 30:00 nor 60:00, writing walks to Your result, and the counter text is Reading: 13/13 (A2) and Reading: 15/15 (B1). No overflow at 375. No page errors.";
const E09_EXPECTED =
  "On each set, task 1 accepts a draft, Show model answer becomes Hide model answer, and checklist boxes tick. Task 2 has an empty draft, Show model answer (model hidden), and no ticks. A2 task 2 counter is 0 / 40–60 palavras. B1 task 2 counter is 0 palavras. There is no previous-task control. Back goes to /practice. history.back() leaves the set and does not restore the draft. No overflow at 375. No page errors.";
const E10_EXPECTED =
  "A2 Novo horário opens at Quiz · 1 / 4 after a 3-question piece and 13:00 scores That's it. Mensagem then opens at Quiz · 1 / 3 and 20:00 scores That's it. B1 Mensagem do senhorio opens at Quiz · 1 / 3 after a 4-question piece and 850 euros scores That's it. A ponte then opens at Quiz · 1 / 4 and Stopped during the morning scores That's it. No preselected answer, no overflow at 375, no page errors.";

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

try {
  // E06 — full reading walk, interstitial, writing, exact score
  {
    try {
      const a2 = await seededPage(browser, A2_LESSONS, 375, 812);
      await openSet(a2.page, "/ciple", "O talho");
      const a2Walk = await walkReading(a2.page);
      const a2Body = await a2.page.locator("body").innerText();
      const a2Timer = a2Walk.bridge ? await timerBits(a2.page) : null;
      const ovA2 = await overflow(a2.page);
      const sA2 = await shot(a2.page, a2Walk.bridge ? "e06-a2-bridge-375.png" : "e06-a2-stuck-375.png");
      await a2.page.setViewportSize({ width: 1280, height: 800 });
      const sA2d = await shot(a2.page, a2Walk.bridge ? "e06-a2-bridge-1280.png" : "e06-a2-stuck-1280.png");
      await a2.page.setViewportSize({ width: 375, height: 812 });
      let a2Write = "";
      let a2Live = "";
      let a2Result = "";
      let sA2r = sA2;
      if (a2Walk.bridge) {
        await a2.page.getByRole("button", { name: "Start writing", exact: true }).click();
        await a2.page.getByText("Writing · 1 / 2").waitFor({ timeout: 8000 });
        a2Write = await a2.page.evaluate(() => document.body.textContent || "");
        a2Live = (await timerBits(a2.page)).live;
        await a2.page.getByRole("button", { name: "Next task", exact: true }).click();
        await a2.page.getByText("Writing · 2 / 2").waitFor({ timeout: 8000 });
        await a2.page.getByRole("button", { name: "Finish the set" }).click();
        await a2.page.getByRole("heading", { name: "Your result" }).waitFor({ timeout: 8000 });
        a2Result = await a2.page.locator("body").innerText();
        sA2r = await shot(a2.page, "e06-a2-result-375.png");
        await a2.page.setViewportSize({ width: 1280, height: 800 });
        await shot(a2.page, "e06-a2-result-1280.png");
      }

      const b1 = await seededPage(browser, B1_LESSONS, 375, 812);
      await b1.page.clock.install({ time: new Date("2026-12-08T12:00:00Z") });
      await openSet(b1.page, "/ciple/b1", "Reunião de moradores");
      await b1.page.getByRole("button", { name: "Start timer", exact: true }).click();
      await b1.page.getByRole("button", { name: "Pause timer", exact: true }).waitFor({ timeout: 8000 });
      await b1.page.clock.fastForward("02:00");
      await b1.page.waitForFunction(
        () => {
          const t = document.querySelector('[role="timer"]')?.textContent?.trim();
          return t && t !== "30:00";
        },
        { timeout: 8000 },
      ).catch(() => {});
      const mid = await timerBits(b1.page);
      const b1Walk = await walkReading(b1.page);
      const b1Body = b1Walk.bridge ? await b1.page.locator("body").innerText() : "";
      const b1Timer = b1Walk.bridge ? await timerBits(b1.page) : null;
      const ovB1 = await overflow(b1.page);
      const sB1 = await shot(b1.page, b1Walk.bridge ? "e06-b1-bridge-375.png" : "e06-b1-stuck-375.png");
      await b1.page.setViewportSize({ width: 1280, height: 800 });
      const sB1d = await shot(b1.page, b1Walk.bridge ? "e06-b1-bridge-1280.png" : "e06-b1-stuck-1280.png");
      await b1.page.setViewportSize({ width: 375, height: 812 });
      let task1 = "";
      let counter1 = "";
      let task3 = "";
      let b1Result = "";
      let sTask = sB1;
      const lastBefore = b1Walk.beforeSee.at(-1) || null;
      if (b1Walk.bridge) {
        await b1.page.getByRole("button", { name: "Start writing", exact: true }).click();
        await b1.page.getByText("Writing · 1 / 3").waitFor({ timeout: 8000 });
        task1 = await b1.page.evaluate(() => document.body.textContent || "");
        counter1 = (await b1.page.locator("p.tabular-nums", { hasText: "palavras" }).innerText()).trim();
        await b1.page.getByRole("button", { name: "Next task", exact: true }).click();
        await b1.page.getByText("Writing · 2 / 3").waitFor({ timeout: 8000 });
        await b1.page.getByRole("button", { name: "Next task", exact: true }).click();
        await b1.page.getByText("Writing · 3 / 3").waitFor({ timeout: 8000 });
        task3 = await b1.page.evaluate(() => document.body.textContent || "");
        sTask = await shot(b1.page, "e06-b1-postal-task-375.png");
        await b1.page.getByRole("button", { name: "Finish the set" }).click();
        await b1.page.getByRole("heading", { name: "Your result" }).waitFor({ timeout: 8000 });
        b1Result = await b1.page.locator("body").innerText();
        await shot(b1.page, "e06-b1-result-375.png");
        await b1.page.setViewportSize({ width: 1280, height: 800 });
        await shot(b1.page, "e06-b1-result-1280.png");
      }

      const a2OpenProblems = A2_PIECES.flatMap((exp, i) => freshProblems(a2Walk.opens[i] || { piece: "(missing)" }, exp).map((p) => `a2[${i}] ${p}`));
      const b1OpenProblems = B1_PIECES.flatMap((exp, i) => freshProblems(b1Walk.opens[i] || { piece: "(missing)" }, exp).map((p) => `b1[${i}] ${p}`));
      const a2Scores = a2Walk.scored.length === 13 && a2Walk.scored.every((s) => s.feedback === "That's it.");
      const b1Scores = b1Walk.scored.length === 15 && b1Walk.scored.every((s) => s.feedback === "That's it.");
      const checks = {
        a2Opens: a2OpenProblems.length === 0,
        b1Opens: b1OpenProblems.length === 0,
        a2Scores,
        b1Scores,
        a2Bridge: a2Walk.bridge === true && a2Walk.stuck == null,
        b1Bridge: b1Walk.bridge === true && b1Walk.stuck == null,
        a2Copy: a2Body.includes("Next: writing. Your 75-minute timer keeps running."),
        a2Button: a2Body.includes("Start writing"),
        a2NoLiteral: !a2Body.includes("Reading done"),
        a2Strip: a2Timer?.label === "Timer · 75 min",
        a2Write: a2Write.includes("Writing · 1 / 2") && a2Live.includes("Writing."),
        a2Result: a2Result.includes("Your result") && a2Result.includes("Reading: 13/13") && a2Result.includes("The weaker part is"),
        b1Copy: b1Body.includes("Next: writing, 60 min. Time left over from reading does not carry over."),
        b1Button: b1Body.includes("Start writing"),
        b1NoLiteral: !b1Body.includes("Reading done"),
        b1Held: b1Timer?.label === "Writing · 60 min" && b1Timer?.value === "60:00",
        midNotFull: mid.value !== "30:00" && mid.value !== "60:00",
        beforeBridge: lastBefore != null && lastBefore.value !== "30:00" && lastBefore.value !== "60:00",
        task1: task1.includes("Escreva uma carta informal") && !/60\s*a\s*80|60\s*[–-]80/.test(task1) && counter1 === "0 palavras",
        task3: task3.includes("Escreva um postal") && task3.includes("Writing · 3 / 3"),
        b1Result: b1Result.includes("Your result") && b1Result.includes("Reading: 15/15") && b1Result.includes("The weaker part is"),
        ov: !ovA2.overflow && !ovB1.overflow,
        errors: a2.errors.length === 0 && b1.errors.length === 0,
      };
      const ok = Object.values(checks).every(Boolean);
      const a2ScoreLine = (a2Result.match(/Reading: \d+\/\d+[^\n]*/)?.[0]) || "";
      const b1ScoreLine = (b1Result.match(/Reading: \d+\/\d+[^\n]*/)?.[0]) || "";
      writeFileSync(
        `${ROOT}/evidence/E06.json`,
        JSON.stringify({ checks, a2OpenProblems, b1OpenProblems, a2Walk, b1Walk, mid, lastBefore, a2Timer, b1Timer, counter1, a2ScoreLine, b1ScoreLine, errors: { a2: a2.errors, b1: b1.errors } }, null, 2),
      );
      add(
        "E06",
        "Reading interstitial on both exam sets",
        ok ? "PASS" : "FAIL",
        E06_EXPECTED,
        JSON.stringify({ checks, a2OpenProblems, b1OpenProblems, stuck: { a2: a2Walk.stuck, b1: b1Walk.stuck }, a2ScoreLine, b1ScoreLine }),
        `${sA2} ${sA2d} ${sA2r} ${sB1} ${sB1d} ${sTask}`,
      );
      await a2.ctx.close();
      await b1.ctx.close();
    } catch (err) {
      add("E06", "Reading interstitial on both exam sets", "FAIL", E06_EXPECTED, String(err?.stack || err), "");
    }
  }

  // E09 — writing task state isolation
  {
    async function isolate(browser, ids, path, heading, counterExpected, tag, modelNeedle) {
      const { ctx, page, errors } = await seededPage(browser, ids, 375, 812);
      await openSet(page, path, heading);
      const walk = await walkReading(page);
      if (!walk.bridge) {
        const s = await shot(page, `e09-${tag}-stuck-375.png`);
        await ctx.close();
        return { ok: false, detail: { stuck: walk.stuck, opens: walk.opens.map((o) => o.piece) }, shots: [s], errors };
      }
      await page.getByRole("button", { name: "Start writing", exact: true }).click();
      await page.getByText(/Writing · 1 \/ /).waitFor({ timeout: 8000 });
      const box = page.getByRole("textbox", { name: "A sua mensagem" });
      await box.fill("Rascunho isolado um dois");
      const draft1 = await box.inputValue();
      await page.getByRole("button", { name: "Show model answer", exact: true }).click();
      await page.getByRole("button", { name: "Hide model answer", exact: true }).waitFor({ timeout: 8000 });
      const modelVisible = (await page.locator("body").innerText()).includes(modelNeedle);
      const boxes = page.getByRole("checkbox");
      const n = await boxes.count();
      for (let i = 0; i < n; i++) await boxes.nth(i).check();
      const ticked = await boxes.evaluateAll((els) => els.every((el) => el.checked));
      await page.getByRole("button", { name: "Next task", exact: true }).click();
      await page.getByText(/Writing · 2 \/ /).waitFor({ timeout: 8000 });
      const draft2 = await page.getByRole("textbox", { name: "A sua mensagem" }).inputValue();
      const show = await page.getByRole("button", { name: "Show model answer", exact: true }).count();
      const hide = await page.getByRole("button", { name: "Hide model answer", exact: true }).count();
      const ticks2 = await page.getByRole("checkbox").evaluateAll((els) => els.map((el) => el.checked));
      const counter = (await page.locator("p.tabular-nums", { hasText: "palavras" }).innerText()).trim();
      const carriedModel = (await page.locator("body").innerText()).includes("Rascunho isolado um dois");
      const prev = await page.getByRole("button", { name: /previous task|back to task/i }).count();
      const backHref = await page.getByRole("link", { name: "Back" }).getAttribute("href");
      const ov = await overflow(page);
      const s375 = await shot(page, `e09-${tag}-task2-375.png`);
      await page.setViewportSize({ width: 1280, height: 800 });
      const s1280 = await shot(page, `e09-${tag}-task2-1280.png`);
      await page.goBack({ waitUntil: "domcontentloaded", timeout: 20000 });
      const afterBack = page.url();
      const stillDraft = (await page.locator("body").innerText()).includes("Rascunho isolado um dois");
      const detail = {
        bridge: walk.bridge,
        draft1,
        modelVisible,
        ticked,
        n,
        draft2,
        show,
        hide,
        ticks2,
        counter,
        carriedModel,
        prev,
        backHref,
        afterBack,
        stillDraft,
        ov,
        errors,
      };
      const ok =
        draft1 === "Rascunho isolado um dois" &&
        modelVisible === true &&
        ticked &&
        n > 0 &&
        draft2 === "" &&
        show === 1 &&
        hide === 0 &&
        ticks2.length > 0 &&
        ticks2.every((t) => t === false) &&
        counter === counterExpected &&
        carriedModel === false &&
        prev === 0 &&
        (backHref || "").includes("/practice") &&
        afterBack.includes("/practice") &&
        stillDraft === false &&
        !ov.overflow &&
        errors.length === 0;
      await ctx.close();
      return { ok, detail, shots: [s375, s1280] };
    }
    try {
      const a2 = await isolate(browser, A2_LESSONS, "/ciple", "O talho", "0 / 40–60 palavras", "a2", "Boa tarde, senhor Silva.");
      const b1 = await isolate(browser, B1_LESSONS, "/ciple/b1", "Reunião de moradores", "0 palavras", "b1", "Olá, Miguel!");
      const ok = a2.ok && b1.ok;
      writeFileSync(`${ROOT}/evidence/E09.json`, JSON.stringify({ a2: a2.detail, b1: b1.detail }, null, 2));
      add(
        "E09",
        "Writing task state does not carry to the next task",
        ok ? "PASS" : "FAIL",
        E09_EXPECTED,
        JSON.stringify({ a2ok: a2.ok, b1ok: b1.ok, a2: a2.detail, b1: b1.detail }),
        [...a2.shots, ...b1.shots].join(" "),
      );
    } catch (err) {
      add("E09", "Writing task state does not carry to the next task", "FAIL", E09_EXPECTED, String(err?.stack || err), "");
    }
  }

  // E10 — question-count changes
  {
    async function transitions(ids, path, heading, stopPrompt, tag, shotsAt) {
      const { ctx, page, errors } = await seededPage(browser, ids, 375, 812);
      const shots = [];
      await openSet(page, path, heading);
      const walk = await walkReading(page, {
        stop: ({ scored }) => scored.at(-1)?.prompt.includes(stopPrompt),
        onOpen: async (cur) => {
          if (!shotsAt.includes(cur.piece)) return;
          const slug = cur.piece.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "-").toLowerCase();
          shots.push(await shot(page, `e10-${tag}-${slug}-375.png`));
          await page.setViewportSize({ width: 1280, height: 800 });
          shots.push(await shot(page, `e10-${tag}-${slug}-1280.png`));
          await page.setViewportSize({ width: 375, height: 812 });
        },
      });
      if (shots.length === 0) shots.push(await shot(page, `e10-${tag}-375.png`));
      const ov = await overflow(page);
      await ctx.close();
      return { walk, errors, shots, ov };
    }
    try {
      const a2 = await transitions(A2_LESSONS, "/ciple", "O talho", "What time does she propose?", "a2", ["Novo horário", "Mensagem"]);
      const b1 = await transitions(B1_LESSONS, "/ciple/b1", "Reunião de moradores", "Lorry traffic on the bridge was…", "b1", ["Mensagem do senhorio", "A ponte"]);
      function pairOk(walk, from, to, answerNeedle) {
        const a = walk.opens.find((o) => o.piece === from.piece);
        const b = walk.opens.find((o) => o.piece === to.piece);
        const scored = walk.scored.find((s) => s.prompt.includes(answerNeedle));
        return {
          from: a ? freshProblems(a, from) : ["missing " + from.piece],
          to: b ? freshProblems(b, to) : ["missing " + to.piece],
          score: scored?.feedback === "That's it.",
        };
      }
      const a2First = pairOk(a2.walk, A2_PIECES[0], A2_PIECES[1], "On Saturday");
      const a2Second = pairOk(a2.walk, A2_PIECES[1], A2_PIECES[2], "What time does she propose?");
      const b1First = pairOk(b1.walk, B1_PIECES[0], B1_PIECES[1], "new rent");
      const b1Second = pairOk(b1.walk, B1_PIECES[1], B1_PIECES[2], "Lorry traffic");
      const groups = [a2First, a2Second, b1First, b1Second];
      const ok =
        groups.every((g) => g.from.length === 0 && g.to.length === 0 && g.score) &&
        a2.walk.stuck == null &&
        b1.walk.stuck == null &&
        !a2.ov.overflow &&
        !b1.ov.overflow &&
        a2.errors.length === 0 &&
        b1.errors.length === 0;
      writeFileSync(
        `${ROOT}/evidence/E10.json`,
        JSON.stringify({ a2First, a2Second, b1First, b1Second, a2Stuck: a2.walk.stuck, b1Stuck: b1.walk.stuck, a2Opens: a2.walk.opens, b1Opens: b1.walk.opens, errors: { a2: a2.errors, b1: b1.errors } }, null, 2),
      );
      add(
        "E10",
        "Quiz state resets when the next piece has a different question count",
        ok ? "PASS" : "FAIL",
        E10_EXPECTED,
        JSON.stringify({ a2First, a2Second, b1First, b1Second, a2Stuck: a2.walk.stuck, b1Stuck: b1.walk.stuck }),
        [...a2.shots, ...b1.shots].join(" "),
      );
    } catch (err) {
      add("E10", "Quiz state resets when the next piece has a different question count", "FAIL", E10_EXPECTED, String(err?.stack || err), "");
    }
  }
} finally {
  await browser.close();
}

writeFileSync(`${ROOT}/evidence/pr303-results.json`, JSON.stringify(results, null, 2));
const failed = results.filter((r) => r.status !== "PASS");
if (failed.length) {
  console.error(`PR303 not all pass: ${failed.map((f) => f.id).join(", ")}`);
  process.exitCode = 1;
}
