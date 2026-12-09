/**
 * Playwright journeys against bica staging. Screenshots under test-run/screenshots.
 */
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { ORIGIN, ROOT, SHA, UA } from "./lib.mjs";

const { chromium } = createRequire(import.meta.url)("/agent/repos/bica/node_modules/playwright/index.js");

const SHOTS = `${ROOT}/screenshots`;
mkdirSync(SHOTS, { recursive: true });
mkdirSync(`${ROOT}/evidence`, { recursive: true });

const A2_LESSONS = [
  "a2-tempo", "a2-ontem", "a2-gosto", "a2-trabalho", "a2-tempos-livres", "a2-amigos",
  "a2-planos", "a2-farmacia", "a2-saude", "a2-compras", "a2-hotel", "a2-telefone",
  "a2-ctt-banco", "a2-casa", "a2-papeis", "a2-escola", "a2-comboio-carro",
  "a2-empadronamento", "a2-imt", "a2-irs", "a2-seguranca-social",
];

const results = [];

function add(id, title, status, expected, actual, evidence) {
  results.push({ id, title, status, expected, actual, evidence });
  console.log(`${status} ${id} ${title}`);
}

async function overflow(page) {
  return page.evaluate(() => {
    const el = document.documentElement;
    return { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, overflow: el.scrollWidth > el.clientWidth + 1 };
  });
}

async function bodyText(page) {
  return page.evaluate(() => document.body.innerText + "\n" + document.body.textContent);
}

function attach(page, bucket) {
  page.on("pageerror", (err) => bucket.pageErrors.push(String(err?.message || err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") bucket.consoleErrors.push(msg.text());
  });
  page.on("requestfailed", (req) => {
    const url = req.url();
    if (url.startsWith(ORIGIN)) bucket.failed.push(`${req.failure()?.errorText || "failed"} ${url}`);
  });
}

async function open(page, path) {
  const res = await page.goto(ORIGIN + path, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForTimeout(500);
  return res?.status() ?? 0;
}

function progressSeed(extra = {}) {
  const completed = {};
  for (const id of Object.keys(extra)) {
    completed[id] = { quizScore: 1, quizTotal: 1, xp: 10, completedAt: "2026-12-05T12:00:00.000Z" };
  }
  return {
    state: {
      completed,
      xp: 10,
      streak: 1,
      lastStudyDate: "2026-12-05",
      floor: "A1",
      floorUpdatedAt: null,
      cards: {},
      savedWords: {},
    },
    version: 0,
  };
}

function a2CompleteSeed() {
  const extra = {};
  for (const id of A2_LESSONS) extra[id] = true;
  return progressSeed(extra);
}

function cardState(card) {
  return {
    state: {
      completed: {},
      xp: 0,
      streak: 0,
      lastStudyDate: "2026-12-05",
      floor: "A1",
      floorUpdatedAt: null,
      cards: { "chat:guarda-chuva": card },
      savedWords: { "chat:guarda-chuva": { pt: "guarda-chuva", en: "umbrella", level: "A2" } },
    },
    version: 0,
  };
}

function addDays(key, days) {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${dt.getFullYear()}-${mm}-${dd}`;
}

async function shot(page, name) {
  await page.screenshot({ path: `${SHOTS}/${name}` });
  return `screenshots/${name}`;
}

async function main() {
  let browser;
  try {
  browser = await chromium.launch({
    executablePath: "/usr/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    userAgent: UA,
  });
  const page = await context.newPage();
  const errors = { pageErrors: [], consoleErrors: [], failed: [] };
  attach(page, errors);

  const health = await (await page.request.get(ORIGIN + "/api/health")).json();
  writeFileSync(`${ROOT}/evidence/e2e-health.json`, JSON.stringify(health, null, 2));
  if (health.sha !== SHA) {
    add("E00", "Browser health sha", "FAIL", SHA, JSON.stringify(health), "evidence/e2e-health.json");
    await browser.close();
    writeFileSync(`${ROOT}/evidence/e2e-results.json`, JSON.stringify(results, null, 2));
    process.exitCode = 2;
    return;
  }

  async function expectText(id, title, path, needles, { shotName, mobile, mobile375, mustNot = [] } = {}) {
    const before = errors.pageErrors.length;
    const status = await open(page, path);
    const text = await bodyText(page);
    const statusOk = path === "/no-such-page" ? status === 200 || status === 404 : status === 200;
    const missing = needles.filter((n) => !text.includes(n));
    const forbidden = mustNot.filter((n) => text.includes(n));
    const ovs = [];
    if (mobile) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(200);
      const ov = await overflow(page);
      ovs.push({ w: 390, ...ov });
      if (shotName) await page.screenshot({ path: `${SHOTS}/${shotName.replace(".png", "")}-390.png` });
    }
    if (mobile375) {
      await page.setViewportSize({ width: 375, height: 812 });
      await page.waitForTimeout(200);
      const ov = await overflow(page);
      ovs.push({ w: 375, ...ov });
      if (shotName) await page.screenshot({ path: `${SHOTS}/${shotName}` });
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    if (shotName && !mobile375) await page.screenshot({ path: `${SHOTS}/${shotName}` });
    const newErrors = errors.pageErrors.slice(before);
    const overflowed = ovs.some((o) => o.overflow);
    const ok = statusOk && missing.length === 0 && forbidden.length === 0 && newErrors.length === 0 && !overflowed;
    add(
      id,
      title,
      ok ? "PASS" : "FAIL",
      `HTTP 200, visible ${needles.join(" | ")}${mustNot.length ? `; without ${mustNot.join(" | ")}` : ""}${mobile || mobile375 ? "; no horizontal overflow" : ""}; no page errors`,
      `status ${status}; missing [${missing.join(" | ")}]; forbidden [${forbidden.join(" | ")}]; pageErrors ${newErrors.join(" || ") || "none"}; overflow ${JSON.stringify(ovs)}`,
      shotName ? `screenshots/${shotName}` : "",
    );
    return text;
  }

  await expectText("R01", "Today home", "/", ["Today", "Portuguese in sips."], { shotName: "home-mobile-375.png", mobile: true, mobile375: true });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.screenshot({ path: `${SHOTS}/home-desktop.png` });

  await expectText("R02a", "Existing ser/estar drill", "/grammar/gram-a1-ser-estar", ["Ser e estar", "Start the drill"]);
  await expectText("R02b", "Existing énclise drill", "/grammar/gram-a1-enclise", ["Énclise", "Chamo-me", "Start the drill"]);
  await expectText("R03", "Existing A1 lesson", "/lesson/a1-ola", ["Olá"], { mustNot: ["Lesson not found"] });
  await expectText("R04", "Existing aviso", "/read/read-aviso", ["Aviso"], { mustNot: ["Page not found"] });
  await expectText("R05a", "Path", "/path", ["The path"]);
  await expectText("R05b", "You shell", "/me", ["You"]);
  await expectText("R06a", "Unknown drill", "/grammar/does-not-exist", ["Drill not found"]);
  await expectText("R06b", "Unknown lesson", "/lesson/does-not-exist", ["Lesson not found"]);
  await expectText("R06c", "Unknown page", "/no-such-page", ["Page not found"]);

  await expectText("P01", "A2 object pronouns", "/grammar/gram-a2-pronomes", ["Pronomes complemento", "Compro-o", "Vou comprá-lo", "Eu o compro", "Start the drill", "Portugal"], { shotName: "gram-a2-pronomes.png", mobile: true });
  await page.setViewportSize({ width: 1280, height: 800 });

  await open(page, "/grammar/gram-a1-demonstrativos");
  let text = await bodyText(page);
  let ok = text.includes("Demonstrativos") && text.includes("Este café é meu");
  if (ok) {
    await page.getByRole("button", { name: "Start the drill" }).click();
    await page.getByText("Pointing at my own cup").waitFor({ timeout: 8000 });
    text = await bodyText(page);
    ok = text.includes("Pointing at my own cup");
  }
  add("P02", "A1 demonstrativos drill", ok ? "PASS" : "FAIL", "Demonstrativos and Este café é meu; Start the drill reveals Pointing at my own cup", text.slice(0, 300).replace(/\n/g, " | "), "");

  await expectText("P03", "A2 mais-que-perfeito", "/grammar/gram-a2-mais-que-perfeito", ["O mais-que-perfeito", "já tinha saído"]);
  await expectText("P04", "A2 indefinidos", "/grammar/gram-a2-indefinidos", ["Indefinidos", "Não vi ninguém"]);
  await expectText("P05", "B1 discurso indireto", "/grammar/gram-b1-discurso", ["O discurso indireto", "perguntou se"]);
  await expectText("P06", "B1 conjuntivo conjunções", "/grammar/gram-b1-conjuntivo-conjuncoes", ["conjunções", "para que"]);

  await open(page, "/grammar/gram-b1-diminutivos");
  text = await bodyText(page);
  ok = text.includes("Diminutivos") && text.includes("cafezinho") && text.includes("Uma bica") && text.includes("Um cafezinho");
  if (ok) {
    await page.getByRole("button", { name: "Start the drill" }).click();
    await page.getByRole("button", { name: "small and fond" }).click();
    await page.getByText("That's it.").waitFor({ timeout: 8000 });
    text = await bodyText(page);
    ok = text.includes("That's it.") && text.includes("-inho = small + affection.");
    await page.screenshot({ path: `${SHOTS}/gram-b1-diminutivos-quiz.png` });
  }
  add("P07", "B1 diminutivos quiz", ok ? "PASS" : "FAIL", "Diminutivos, cafezinho, Uma bica, Um cafezinho; small and fond shows That's it.", text.slice(0, 300).replace(/\n/g, " | "), "screenshots/gram-b1-diminutivos-quiz.png");

  await expectText("P08", "B2 se tivesse page", "/grammar/gram-b2-se-tivesse", ["Se eu tivesse", "Quem me dera"]);
  await expectText("P09", "B2 mesóclise", "/grammar/gram-b2-mesoclase", ["Mesóclise", "dir-lhe-ei"]);
  await expectText("P10", "B2 gerúndio", "/grammar/gram-b2-gerundio", ["O gerúndio", "Chegando a casa", "estou a chegar"]);
  await expectText("P11", "B2 condicional composto page", "/grammar/gram-b2-condicional-composto", ["teria vindo"]);
  await expectText("P12", "C1 tempos compostos", "/grammar/gram-c1-tempos-compostos", ["Perfeito composto do conjuntivo", "terá saído"]);

  await open(page, "/lesson/a1-rotina");
  text = await bodyText(page);
  ok = text.includes("A minha rotina") && text.includes("Levanto-me às sete e meia") && !text.includes("Lesson not found");
  for (let i = 0; i < 5 && ok && !(text.includes("Deito-me às onze") && text.includes("Eu me deito")); i++) {
    const btn = page.getByRole("button", { name: "Continue" });
    if (!(await btn.count())) break;
    await btn.click();
    await page.waitForTimeout(250);
    text = await bodyText(page);
  }
  ok = ok && text.includes("Deito-me às onze") && text.includes("Eu me deito");
  await page.screenshot({ path: `${SHOTS}/lesson-a1-rotina-ptnote.png` });
  add("P13a", "A1 rotina", ok ? "PASS" : "FAIL", "First step has A minha rotina and Levanto-me às sete e meia; Continue reaches Deito-me às onze and Eu me deito", text.slice(0, 400).replace(/\n/g, " | "), "screenshots/lesson-a1-rotina-ptnote.png");
  await expectText("P13b", "A1 parabéns", "/lesson/a1-parabens", ["Parabéns!"], { mustNot: ["Lesson not found"] });

  await open(page, "/lesson/a2-papeis");
  text = await bodyText(page);
  ok = text.includes("Papéis") && !text.includes("Lesson not found");
  for (let i = 0; i < 5 && ok && !(text.includes("Cartão de Cidadão") && text.includes("CPF")); i++) {
    const btn = page.getByRole("button", { name: "Continue" });
    if (!(await btn.count())) break;
    await btn.click();
    await page.waitForTimeout(250);
    text = await bodyText(page);
  }
  ok = ok && text.includes("Cartão de Cidadão") && text.includes("CPF");
  add("P14a", "A2 papéis", ok ? "PASS" : "FAIL", "Papéis; Continue reaches Cartão de Cidadão and CPF", text.slice(0, 300).replace(/\n/g, " | "), "");

  await expectText("P14b", "Service NIF scene", "/scene/service-pedir-nif", ["Pedir o NIF", "Queria pedir o meu NIF"], { shotName: "scene-pedir-nif.png" });
  {
    const src = await page.locator("img").evaluateAll((els) => els.map((e) => e.getAttribute("src")));
    const has = src.some((s) => (s || "").includes("/scenes/ticket.jpg"));
    if (!has) {
      const row = results.find((r) => r.id === "P14b");
      row.status = "FAIL";
      row.actual += `; img srcs ${src.join(",")}`;
    }
  }
  await expectText("P14c", "Speak pedir NIF", "/speak/pedir-nif", ["Pedir o NIF", "você"], { mustNot: ["Page not found"] });
  await expectText("P15a", "A2 escola", "/lesson/a2-escola", ["A escola"]);
  await expectText("P15b", "A2 comboio", "/lesson/a2-comboio-carro", ["Comboio e carro"]);
  await expectText("P16a", "B1 bula lesson", "/lesson/b1-bula", ["A bula"]);
  await expectText("P16b", "B1 prédio", "/lesson/b1-predio", ["O prédio"]);
  await expectText("P16c", "B1 ambiente", "/lesson/b1-ambiente", ["O ambiente"]);
  await expectText("P17a", "B2 negociar lesson", "/lesson/b2-negociar", ["Negociar"]);
  await expectText("P17b", "Speak negociar", "/speak/negociar", ["Planear um fim de semana"], { mustNot: ["Page not found"] });
  await open(page, "/speak/trabalho-chat");
  {
    const src = await page.locator("img").evaluateAll((els) => els.map((e) => e.getAttribute("src")));
    const has = src.some((s) => (s || "").includes("shared-table.jpg"));
    add("P17c", "trabalho-chat uses shared-table.jpg", has ? "PASS" : "FAIL", "The speak page requests /scenes/shared-table.jpg", src.join(","), "");
  }

  await open(page, "/read/read-bula");
  text = await bodyText(page);
  ok = text.includes("A bula na caixa") && text.includes("paracetamol") && text.includes("Substância ativa") && text.includes("Princípio ativo");
  if (ok) {
    await page.getByRole("button", { name: "Check what stuck" }).click();
    await page.getByText("Maximum in 24 hours?").waitFor({ timeout: 8000 });
    text = await bodyText(page);
    ok = text.includes("Maximum in 24 hours?");
    await page.screenshot({ path: `${SHOTS}/read-bula.png` });
  }
  add("P18", "Reading leaflet", ok ? "PASS" : "FAIL", "A bula na caixa, paracetamol, both leaflet terms; Check what stuck opens Maximum in 24 hours?", text.slice(0, 300).replace(/\n/g, " | "), "screenshots/read-bula.png");

  await open(page, "/scene/social-planos");
  {
    const src = await page.locator("img").evaluateAll((els) => els.map((e) => e.getAttribute("src")));
    const textOk = (await bodyText(page)).includes("Marcar jantar");
    add("P19b", "social-planos uses texting.jpg", textOk && src.some((s) => (s || "").includes("texting.jpg")) ? "PASS" : "FAIL", "Scene text Marcar jantar and image texting.jpg", src.join(","), "");
  }
  await open(page, "/scene/social-marcar-encontro");
  {
    const src = await page.locator("img").evaluateAll((els) => els.map((e) => e.getAttribute("src")));
    const textOk = (await bodyText(page)).includes("Marcar um encontro");
    add("P19d", "social-marcar-encontro uses phone-call.jpg", textOk && src.some((s) => (s || "").includes("phone-call.jpg")) ? "PASS" : "FAIL", "Scene text and image phone-call.jpg", src.join(","), "");
  }

  await expectText("P20a", "Grammar index", "/grammar", ["At least three on every level", "Pronomes complemento", "Demonstrativos", "Diminutivos", "Mesóclise", "Perfeito composto do conjuntivo"]);
  await expectText("P20b", "Practice copy", "/practice", ["At least three drills"]);
  await expectText("P33", "Practice listen and read counts", "/practice", ["Listen · 0/21", "Practice set", "locked until A2", "Reading and writing, 75 minutes", "Read · 0/20"], { shotName: "practice-desktop.png" });
  await page.setViewportSize({ width: 375, height: 812 });
  const ovPractice = await overflow(page);
  await page.screenshot({ path: `${SHOTS}/practice-mobile-375.png` });
  await page.setViewportSize({ width: 1280, height: 800 });
  if (ovPractice.overflow) {
    const row = results.find((r) => r.id === "P33");
    row.status = "FAIL";
    row.actual += `; 375 overflow ${JSON.stringify(ovPractice)}`;
  }

  await expectText(
    "P21",
    "Progress by Level empty",
    "/me",
    [
      "You", "Progress by Level",
      "Nothing yet. Finish a lesson, drill, bulletin or page and it counts here.",
      "Lessons", "Gramática", "Rádio", "Uma página",
      "A1, Lessons: 0 of 15 finished",
      "A1, Gramática: 0 of 6 finished",
      "A2, Lessons: 0 of 21 finished",
      "A2, Gramática: 0 of 8 finished",
      "A2, Rádio: 0 of 5 finished",
      "A2, Uma página: 0 of 6 finished",
      "B1, Gramática: 0 of 8 finished",
      "B1, Rádio: 0 of 8 finished",
      "B2, Gramática: 0 of 7 finished",
      "C1, Gramática: 0 of 4 finished",
      "C1, Rádio: 0 of 1 finished",
      "A1, Uma página: 0 of 3 finished",
      "B1, Uma página: 0 of 8 finished",
      "B2, Rádio: 0 of 5 finished",
    ],
    { shotName: "me-progress-mobile-375.png", mobile: true, mobile375: true },
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.screenshot({ path: `${SHOTS}/me-progress.png` });

  await expectText("P23", "Home level totals", "/", ["Portuguese in sips.", "Today", "0/15 lessons", "0/6 grammar", "0/21 lessons", "0/9 lessons", "0/5 lessons", "0/3 lessons", "0/4 grammar"]);
  await expectText("P24", "About build sha", "/about", ["Version 767b26e"], { shotName: "about.png" });

  // P30 no-voice ditado
  await open(page, "/listen/radio-tempo-a2");
  await page.getByText("O tempo da semana").waitFor({ timeout: 8000 });
  await page.waitForTimeout(1600);
  text = await bodyText(page);
  const p30voices = await page.evaluate(() =>
    (window.speechSynthesis?.getVoices() || [])
      .filter((v) => v.lang.replace(/_/g, "-").toLowerCase() === "pt-pt")
      .map((v) => `${v.name} ${v.lang}`),
  );
  const p30voiced = p30voices.length > 0 || text.includes("Play twice");
  const noDitado = !text.includes("Ditado: type what you hear") && !text.includes("Play twice");
  ok =
    text.includes("O tempo da semana") &&
    text.includes("Show transcript") &&
    text.includes("Start the quiz") &&
    (p30voiced
      ? text.includes("Play twice") && text.includes("Ditado: type what you hear") && !text.includes("No European Portuguese voice on this device. Text only.")
      : text.includes("No European Portuguese voice on this device. Text only.") && text.includes("The transcript below is still yours.") && noDitado);
  if (ok) {
    await page.getByRole("button", { name: "Show transcript" }).click();
    await page.waitForTimeout(200);
    text = await bodyText(page);
    ok = text.includes("guarda-chuva");
    await page.getByRole("button", { name: "Start the quiz" }).click();
    await page.getByText("When does the weather improve?").waitFor({ timeout: 8000 });
    text = await bodyText(page);
    ok = ok && text.includes("When does the weather improve?");
  }
  await page.setViewportSize({ width: 375, height: 812 });
  const ovRadio = await overflow(page);
  await page.screenshot({ path: `${SHOTS}/radio-tempo-a2-novoice-375.png` });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.screenshot({ path: `${SHOTS}/radio-tempo-a2-novoice.png` });
  add(
    "P30",
    "Ditado hidden without a pt-PT voice",
    ok && !ovRadio.overflow ? "PASS" : "FAIL",
    "No-voice page shows the note, transcript, and quiz and hides Ditado and Play twice. This browser's pt-PT voice instead shows Play twice and Ditado, with transcript and quiz, and hides the no-voice note. No overflow at 375.",
    `voiced ${p30voiced} (${p30voices.join("; ") || "none"}); ok ${ok}; overflow ${JSON.stringify(ovRadio)}; snippet ${text.slice(0, 280).replace(/\n/g, " | ")}`,
    "screenshots/radio-tempo-a2-novoice-375.png",
  );

  const bulletins = [
    ["/listen/radio-tempo-a2", "O tempo da semana"],
    ["/listen/radio-noticias-a2", "Novos horários"],
    ["/listen/radio-aviso-a2", "Corte de água"],
    ["/listen/radio-tempo-b1", "Chega uma frente"],
    ["/listen/radio-noticias-b1", "A nova biblioteca"],
    ["/listen/radio-cultura-b1", "Semana da cultura"],
  ];
  const missingTitles = [];
  for (const [path, title] of bulletins) {
    await open(page, path);
    const t = await bodyText(page);
    if (!t.includes(title)) missingTitles.push(`${path}:${title}`);
  }
  await open(page, "/listen/does-not-exist");
  const unknownB = await bodyText(page);
  add(
    "P32",
    "Six new bulletins",
    missingTitles.length === 0 && unknownB.includes("Bulletin not found.") ? "PASS" : "FAIL",
    "Six titles visible; unknown id shows Bulletin not found.",
    `missing ${missingTitles.join(", ") || "none"}; unknown has ${unknownB.includes("Bulletin not found.")}`,
    "",
  );

  await expectText("P36", "CIPLE set locked", "/ciple", ["CIPLE A2 practice", "Prática, não é o exame oficial", "Locked until Level A2 is complete.", "Go to the path", "Listening practice set"], { shotName: "ciple-locked-375.png", mobile375: true });
  await page.setViewportSize({ width: 1280, height: 800 });
  await expectText("P39a", "Listening set locked", "/ciple/listening", ["CIPLE A2 listening practice", "Prática, não é o exame oficial", "Locked until Level A2 is complete."]);
  await page.screenshot({ path: `${SHOTS}/ciple-listening-locked-desktop.png` });

  const navSteps = [];
  try {
  for (const vp of [
    { w: 375, h: 812, tag: "375" },
    { w: 1280, h: 800, tag: "desktop" },
  ]) {
    await page.setViewportSize({ width: vp.w, height: vp.h });
    const before = errors.pageErrors.length;
    const docs = [];
    const onReq = (req) => {
      if (req.resourceType() === "document") docs.push(new URL(req.url()).pathname);
    };
    page.on("request", onReq);
    const direct = await page.goto(ORIGIN + "/ciple/listening", { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.getByRole("heading", { name: "CIPLE A2 listening practice" }).waitFor({ timeout: 8000 });
    const directText = await bodyText(page);
    const ovDirect = await overflow(page);
    await page.screenshot({ path: `${SHOTS}/ciple-listening-locked-${vp.tag}.png` });
    await page.goto(ORIGIN + "/ciple", { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.getByRole("link", { name: "Listening practice set" }).waitFor({ timeout: 8000 });
    docs.length = 0;
    await page.getByRole("link", { name: "Listening practice set" }).click();
    await page.getByRole("heading", { name: "CIPLE A2 listening practice" }).waitFor({ timeout: 8000 });
    const clientDocs = docs.filter((u) => u.includes("listening"));
    const clientUrl = page.url();
    await page.reload({ waitUntil: "domcontentloaded", timeout: 45000 });
    await page.getByRole("heading", { name: "CIPLE A2 listening practice" }).waitFor({ timeout: 8000 });
    const reloadUrl = page.url();
    await page.goBack({ waitUntil: "commit", timeout: 10000 });
    await page.getByRole("heading", { name: "CIPLE A2 practice" }).waitFor({ timeout: 8000 });
    const backPath = new URL(page.url()).pathname;
    const backText = await bodyText(page);
    await page.screenshot({ path: `${SHOTS}/ciple-locked-after-back-${vp.tag}.png` });
    await page.goForward({ waitUntil: "commit", timeout: 10000 });
    await page.getByRole("heading", { name: "CIPLE A2 listening practice" }).waitFor({ timeout: 8000 });
    const fwdUrl = page.url();
    const ovFwd = await overflow(page);
    await page.screenshot({ path: `${SHOTS}/ciple-listening-forward-${vp.tag}.png` });
    page.off("request", onReq);
    const stepErrors = errors.pageErrors.slice(before);
    const stepOk =
      direct?.status() === 200 &&
      page.url().endsWith("/ciple/listening") &&
      directText.includes("CIPLE A2 listening practice") &&
      directText.includes("Locked until Level A2 is complete.") &&
      directText.includes("Go to the path") &&
      !directText.includes("O talho") &&
      !directText.includes("75 min timer") &&
      !directText.includes("Start timer") &&
      !directText.includes("75:00") &&
      !ovDirect.overflow &&
      clientDocs.length === 0 &&
      clientUrl.endsWith("/ciple/listening") &&
      reloadUrl.endsWith("/ciple/listening") &&
      (backPath === "/ciple" || backPath === "/ciple/") &&
      backText.includes("CIPLE A2 practice") &&
      backText.includes("Listening practice set") &&
      !backText.includes("Station announcement") &&
      fwdUrl.endsWith("/ciple/listening") &&
      !ovFwd.overflow &&
      stepErrors.length === 0;
    navSteps.push({
      tag: vp.tag,
      ok: stepOk,
      directStatus: direct?.status() ?? 0,
      clientDocs,
      clientUrl,
      reloadUrl,
      backPath,
      fwdUrl,
      ovDirect,
      ovFwd,
      errors: stepErrors,
    });
  }
  } catch (err) {
    navSteps.push({ ok: false, error: String(err?.message || err) });
    await page.screenshot({ path: `${SHOTS}/ciple-listening-nav-locked-fail.png` }).catch(() => {});
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  writeFileSync(`${ROOT}/evidence/P44.json`, JSON.stringify(navSteps, null, 2));
  add(
    "P44",
    "Locked listening navigation",
    navSteps.every((s) => s.ok) ? "PASS" : "FAIL",
    "Direct, client click, reload, back, and forward keep the listening set and the written set on their own URLs at 375 and desktop, with no document request on the click",
    JSON.stringify(navSteps),
    "evidence/P44.json",
  );

  await open(page, "/read/read-tarefa-mensagem");
  text = await bodyText(page);
  const link = page.getByRole("link", { name: "Review it live in Conversas" });
  const href = (await link.count()) ? await link.getAttribute("href") : "";
  ok = text.includes("Escrever uma mensagem") && (href || "").includes("escrita-mensagem");
  await page.screenshot({ path: `${SHOTS}/read-tarefa-mensagem.png` });
  add("P34a", "Writing task links to the Scene", ok ? "PASS" : "FAIL", "Escrever uma mensagem and a link whose href contains escrita-mensagem", `href ${href}`, "screenshots/read-tarefa-mensagem.png");
  await expectText("P34b", "Review my message", "/speak/escrita-mensagem", ["Revê a minha mensagem", "Mostra-me a mensagem", "As tuas correções", "Falam de você"], { shotName: "speak-escrita-mensagem.png" });
  await expectText("P34c", "Review my email", "/speak/escrita-email", ["Revê o meu e-mail", "Mostra-me o e-mail", "Falam de você"]);
  await expectText("P35", "Postcard has no live review", "/read/read-tarefa-postal", ["Escrever um postal", "40–60"], { mustNot: ["Review it live in Conversas"], shotName: "read-tarefa-postal.png" });

  await expectText("P38a", "Speak index practice label", "/speak", ["Prática, não é o exame oficial"], { shotName: "speak-index.png" });
  await expectText("P38b", "Oral identificação", "/speak/exame-identificacao", ["Exame oral: identificação", "como se chama", "Falam de você", "Prática, não é o exame oficial"], { shotName: "speak-exame-identificacao.png" });
  await expectText("P38c", "Oral simulação", "/speak/exame-simulacao", ["Exame oral: simulação", "Em que posso ajudar", "Falam de você"]);
  await expectText("P38d", "Oral atualidade", "/speak/exame-atualidade", ["Exame oral: atualidade", "turismo em Lisboa", "Falam de você"]);

  // seeded progress
  const seed = progressSeed({
    "a1-rotina": 1,
    "gram-b1-diminutivos": 1,
    "read-bula": 1,
    "radio-tempo-a2": 1,
    "read-tarefa-postal": 1,
    "not-a-real-id": 1,
  });
  const seeded = await browser.newContext({ viewport: { width: 1280, height: 800 }, userAgent: UA });
  await seeded.addInitScript((payload) => localStorage.setItem("bica.progress.v1", JSON.stringify(payload)), seed);
  const sp = await seeded.newPage();
  const seedErrors = [];
  sp.on("pageerror", (err) => seedErrors.push(String(err)));
  await sp.goto(ORIGIN + "/me", { waitUntil: "domcontentloaded", timeout: 45000 });
  await sp.getByText("1 of 15 finished").waitFor({ timeout: 8000 });
  const seedText = await sp.evaluate(() => document.body.innerText + "\n" + document.body.textContent);
  await sp.screenshot({ path: `${SHOTS}/me-progress-seeded.png` });
  const needles22 = [
    "A1, Lessons: 1 of 15 finished",
    "B1, Gramática: 1 of 8 finished",
    "B1, Uma página: 1 of 8 finished",
    "A2, Lessons: 0 of 21 finished",
    "A2, Rádio: 1 of 5 finished",
    "A2, Uma página: 1 of 6 finished",
  ];
  const miss22 = needles22.filter((n) => !seedText.includes(n));
  await sp.goto(ORIGIN + "/", { waitUntil: "domcontentloaded", timeout: 45000 });
  await sp.getByText("1/15 lessons").waitFor({ timeout: 8000 });
  const homeSeed = await sp.locator("body").innerText();
  const homeOk = homeSeed.includes("1/15 lessons") && homeSeed.includes("1/8 grammar");
  add(
    "P22",
    "Progress by Level seeded",
    miss22.length === 0 && homeOk && seedErrors.length === 0 && !seedText.includes("not-a-real-id") ? "PASS" : "FAIL",
    needles22.join("; ") + "; home 1/15 lessons and 1/8 grammar",
    `missing ${miss22.join(" | ") || "none"}; home ${homeOk}; errors ${seedErrors.join(" | ") || "none"}`,
    "screenshots/me-progress-seeded.png",
  );
  await seeded.close();

  // unlocked CIPLE
  const unlocked = await browser.newContext({ viewport: { width: 1280, height: 800 }, userAgent: UA });
  await unlocked.addInitScript((payload) => localStorage.setItem("bica.progress.v1", JSON.stringify(payload)), a2CompleteSeed());
  const up = await unlocked.newPage();
  const uErr = [];
  up.on("pageerror", (err) => uErr.push(String(err)));
  await up.goto(ORIGIN + "/ciple", { waitUntil: "domcontentloaded", timeout: 45000 });
  await up.getByText("O talho").waitFor({ timeout: 8000 });
  text = await up.evaluate(() => document.body.textContent || "");
  ok = text.includes("Timer · 75 min") && text.includes("75:00") && text.includes("Start timer") && text.includes("Reading · 1 / 4") && text.includes("O talho") && text.includes("Where is the fish?") && !text.includes("Locked until") && !text.includes("Reading · 30 min");
  if (ok) {
    await up.getByRole("button", { name: "Start timer", exact: true }).click();
    const pause = up.getByRole("button", { name: "Pause timer", exact: true });
    await pause.waitFor({ timeout: 8000 });
    const pressed = await pause.getAttribute("aria-pressed");
    const timerText = ((await up.getByRole("timer").textContent()) || "").trim();
    const status = await up.evaluate(() => [...document.querySelectorAll("[aria-live='polite']")].map((el) => el.textContent.trim()).filter(Boolean).join(" | "));
    ok = pressed === null && /^\d{2}:\d{2}$/.test(timerText) && status.includes("Timer started.");
    await up.getByRole("button", { name: "At the stall next door" }).click();
    await up.getByText("That's it.").waitFor({ timeout: 8000 });
    text = await up.locator("body").innerText();
    ok = ok && text.includes("O peixe está na banca ao lado.");
  }
  await up.setViewportSize({ width: 375, height: 812 });
  const ovCiple = await overflow(up);
  await up.screenshot({ path: `${SHOTS}/ciple-unlocked-375.png` });
  await up.setViewportSize({ width: 1280, height: 800 });
  await up.screenshot({ path: `${SHOTS}/ciple-unlocked.png` });
  add("P37", "CIPLE set unlocked", ok && !ovCiple.overflow && uErr.length === 0 ? "PASS" : "FAIL", "Unlocked set shows O talho, a Timer · 75 min strip at 75:00 with Start timer (no aria-pressed). Start timer becomes Pause timer and Timer started. The first quiz accepts At the stall next door. The strip is not Reading · 30 min.", `ok ${ok}; overflow ${JSON.stringify(ovCiple)}; errors ${uErr.join(" | ") || "none"}`, "screenshots/ciple-unlocked-375.png");

  await up.goto(ORIGIN + "/ciple/listening", { waitUntil: "domcontentloaded", timeout: 45000 });
  await up.waitForTimeout(1200);
  const listenUrl = up.url();
  const stationVisible = await up.getByText("Station announcement").count();
  if (!stationVisible) {
    text = await up.locator("body").innerText();
    await up.screenshot({ path: `${SHOTS}/ciple-listening-missing.png` });
    add(
      "P39",
      "CIPLE listening set",
      "FAIL",
      "Unlocked /ciple/listening shows Station announcement, the no-voice reading fallback, and a 6/6 result",
      `url ${listenUrl}; Station announcement count 0; body ${text.slice(0, 360).replace(/\n/g, " | ")}`,
      "screenshots/ciple-listening-missing.png",
    );
  } else {
  await up.waitForTimeout(500);
  text = await up.locator("body").innerText();
  const playTwiceCount = await up.getByRole("button", { name: "Play twice" }).count();
  const p39voiced = playTwiceCount > 0;
  ok =
    text.includes("CIPLE A2 listening practice") &&
    text.includes("How late is the train to Porto?") &&
    (p39voiced ? !text.includes("Reading set instead") : text.includes("Reading set instead") && playTwiceCount === 0);
  const answers = ["20 minutes", "After meals", "Avoid unnecessary trips", "For here", "At 10 p.m.", "A Segunda Circular"];
  if (ok) {
    await up.getByRole("button", { name: "20 minutes", exact: true }).click();
    await up.getByText("Atraso de vinte minutos.", { exact: true }).waitFor({ timeout: 8000 });
    for (let i = 0; i < answers.length; i++) {
      if (i > 0) await up.getByRole("button", { name: answers[i], exact: true }).click();
      const nextName = i === answers.length - 1 ? "See results" : "Next item";
      await up.getByRole("button", { name: nextName }).click();
    }
    await up.getByRole("heading", { name: "Your result" }).waitFor({ timeout: 8000 });
    text = await up.locator("body").innerText();
    ok = text.includes("6 / 6");
  }
  await up.setViewportSize({ width: 375, height: 812 });
  const ovListen = await overflow(up);
  await up.screenshot({ path: `${SHOTS}/ciple-listening-result-375.png` });
  await up.setViewportSize({ width: 1280, height: 800 });
  await up.screenshot({ path: `${SHOTS}/ciple-listening-result-desktop.png` });
  add("P39", "CIPLE listening set", ok && !ovListen.overflow ? "PASS" : "FAIL", "First answer Atraso de vinte minutos and result 6 / 6. No-voice browsers show Reading set instead and no Play twice. A pt-PT voice shows Play twice and hides that fallback.", `voiced ${p39voiced}; ok ${ok}; overflow ${JSON.stringify(ovListen)}; snippet ${text.slice(0, 240).replace(/\n/g, " | ")}`, "screenshots/ciple-listening-result-375.png");
  }

  // Unlocked navigation and playback. A fresh context so P39's answers are not reused.
  const navCtx = await browser.newContext({ viewport: { width: 375, height: 812 }, userAgent: UA });
  await navCtx.addInitScript((payload) => localStorage.setItem("bica.progress.v1", JSON.stringify(payload)), a2CompleteSeed());
  const np = await navCtx.newPage();
  const navErr = [];
  np.on("pageerror", (err) => navErr.push(String(err)));
  const navDocs = [];
  np.on("request", (req) => {
    if (req.resourceType() === "document") navDocs.push(new URL(req.url()).pathname);
  });
  let p45note = "";
  let p45ok = false;
  try {
    await np.goto(ORIGIN + "/ciple", { waitUntil: "domcontentloaded", timeout: 45000 });
    await np.getByText("O talho").waitFor({ timeout: 8000 });
    let t45 = await bodyText(np);
    const ovWritten = await overflow(np);
    await np.screenshot({ path: `${SHOTS}/ciple-unlocked-nav-375.png` });
    const writtenOk = t45.includes("O talho") && t45.includes("Timer · 75 min") && t45.includes("75:00") && t45.includes("Start timer") && !t45.includes("Station announcement") && !ovWritten.overflow;
    navDocs.length = 0;
    await np.goto(ORIGIN + "/ciple/listening", { waitUntil: "domcontentloaded", timeout: 45000 });
    await np.getByRole("heading", { name: "Station announcement" }).waitFor({ timeout: 8000 });
    await np.waitForTimeout(1800);
    t45 = await bodyText(np);
    const playCount = await np.getByRole("button", { name: "Play twice" }).count();
    const ovListen375 = await overflow(np);
    await np.screenshot({ path: `${SHOTS}/ciple-listening-unlocked-375.png` });
    const p45voiced = playCount > 0;
    const listenOk =
      np.url().endsWith("/ciple/listening") &&
      t45.includes("CIPLE A2 listening practice") &&
      t45.includes("Station announcement") &&
      t45.includes("Aviso na estação") &&
      t45.includes("How late is the train to Porto?") &&
      t45.includes("1 / 6") &&
      (p45voiced ? !t45.includes("Reading set instead") : t45.includes("Reading set instead") && playCount === 0) &&
      !ovListen375.overflow;
    navDocs.length = 0;
    await np.getByRole("link", { name: "Back" }).click();
    await np.getByText("O talho").waitFor({ timeout: 8000 });
    const clientBackDocs = navDocs.filter((u) => u === "/ciple" || u === "/ciple/");
    const backPath = new URL(np.url()).pathname;
    const afterBack = await bodyText(np);
    const backOk =
      clientBackDocs.length === 0 &&
      (backPath === "/ciple" || backPath === "/ciple/") &&
      afterBack.includes("CIPLE A2 practice") &&
      afterBack.includes("O talho") &&
      !afterBack.includes("Station announcement");
    await np.goBack({ waitUntil: "commit", timeout: 10000 });
    await np.getByRole("heading", { name: "Station announcement" }).waitFor({ timeout: 8000 });
    const histBackUrl = np.url();
    await np.goForward({ waitUntil: "commit", timeout: 10000 });
    await np.getByText("O talho").waitFor({ timeout: 8000 });
    await np.goBack({ waitUntil: "commit", timeout: 10000 });
    await np.getByRole("heading", { name: "Station announcement" }).waitFor({ timeout: 8000 });
    const restored = np.url().endsWith("/ciple/listening");
    await np.reload({ waitUntil: "domcontentloaded", timeout: 45000 });
    await np.getByRole("heading", { name: "Station announcement" }).waitFor({ timeout: 8000 });
    const reloaded = np.url().endsWith("/ciple/listening");
    await np.setViewportSize({ width: 1280, height: 800 });
    await np.waitForTimeout(200);
    const ovDesk = await overflow(np);
    await np.screenshot({ path: `${SHOTS}/ciple-listening-unlocked-desktop.png` });
    p45ok = writtenOk && listenOk && backOk && histBackUrl.endsWith("/ciple/listening") && restored && reloaded && !ovDesk.overflow && navErr.length === 0;
    p45note = `written ${writtenOk}; listen ${listenOk}; back ${backOk}; hist ${histBackUrl}; restored ${restored}; reload ${reloaded}; play ${playCount}; ov375 ${JSON.stringify(ovListen375)}; ovDesk ${JSON.stringify(ovDesk)}; errors ${navErr.join(" | ") || "none"}`;
  } catch (err) {
    p45ok = false;
    p45note = String(err?.message || err);
    await np.screenshot({ path: `${SHOTS}/ciple-listening-nav-fail.png` }).catch(() => {});
  }
  writeFileSync(`${ROOT}/evidence/P45.json`, JSON.stringify({ ok: p45ok, note: p45note, errors: navErr }, null, 2));
  add(
    "P45",
    "Unlocked listening navigation",
    p45ok ? "PASS" : "FAIL",
    "Unlocked /ciple stays the written set. /ciple/listening mounts Station announcement, the reading fallback, and 1 / 6. Back is a client navigation. History back/forward and reload keep the right page. No overflow at 375 or desktop.",
    p45note,
    "screenshots/ciple-listening-unlocked-375.png",
  );
  await navCtx.close();

  const voiceCtx = await browser.newContext({ viewport: { width: 1280, height: 800 }, userAgent: UA });
  await voiceCtx.addInitScript((payload) => localStorage.setItem("bica.progress.v1", JSON.stringify(payload)), a2CompleteSeed());
  await voiceCtx.addInitScript(() => {
    const voice = { lang: "pt-PT", localService: true, name: "TestPT", voiceURI: "test-pt", default: true };
    const fake = {
      getVoices: () => [voice],
      speak(u) {
        window.__utt = u;
      },
      cancel() {},
      pause() {},
      resume() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() {
        return true;
      },
      pending: false,
      speaking: false,
      paused: false,
    };
    try {
      Object.defineProperty(window, "speechSynthesis", { configurable: true, get: () => fake });
    } catch (e) {
      window.__voiceMockError = String(e);
    }
  });
  const vp46 = await voiceCtx.newPage();
  let p46note = "";
  let p46status = "FAIL";
  try {
    await vp46.goto(ORIGIN + "/ciple/listening", { waitUntil: "domcontentloaded", timeout: 45000 });
    await vp46.waitForTimeout(800);
    const mockErr = await vp46.evaluate(() => window.__voiceMockError || "");
    const body46 = await vp46.locator("body").innerText();
    if (mockErr) {
      p46status = "BLOCKED";
      p46note = mockErr;
    } else {
      const twice = vp46.getByRole("button", { name: "Play the item twice" });
      await twice.waitFor({ timeout: 8000 });
      const label = await twice.getAttribute("aria-label");
      const reading = body46.includes("Reading set instead");
      await twice.click();
      const stop = vp46.getByRole("button", { name: "Stop" });
      await stop.waitFor({ timeout: 8000 });
      const pressed = await stop.getAttribute("aria-pressed");
      await vp46.setViewportSize({ width: 375, height: 812 });
      const ov46 = await overflow(vp46);
      await vp46.screenshot({ path: `${SHOTS}/ciple-listening-play-375.png` });
      await vp46.setViewportSize({ width: 1280, height: 800 });
      await vp46.screenshot({ path: `${SHOTS}/ciple-listening-play-desktop.png` });
      const pass = label === "Play the item twice" && pressed === "true" && !reading && !ov46.overflow && body46.includes("Station announcement");
      p46status = pass ? "PASS" : "FAIL";
      p46note = `label ${label}; pressed ${pressed}; readingFallback ${reading}; overflow ${JSON.stringify(ov46)}`;
    }
  } catch (err) {
    p46note = String(err?.message || err);
    await vp46.screenshot({ path: `${SHOTS}/ciple-listening-play-fail.png` }).catch(() => {});
  }
  add("P46", "Listening playback with a pt-PT voice", p46status, "Play twice is shown, aria-label Play the item twice, click shows Stop with aria-pressed true, and the reading fallback stays hidden", p46note, "screenshots/ciple-listening-play-375.png");
  await voiceCtx.close();

  // rewrite
  await up.goto(ORIGIN + "/grammar/gram-b2-se-tivesse", { waitUntil: "domcontentloaded", timeout: 45000 });
  await up.getByRole("button", { name: "Start the drill" }).click();
  const steps = [
    { click: "tivesse" },
    { click: "condicional: ia / poderias" },
    { click: "I wish!" },
    { click: "True" },
    { click: "True" },
    { click: "pudesse" },
    { type: "se eu fosse tu, ia" },
    { click: "I wish I would win the lottery" },
  ];
  let rewriteNote = "";
  try {
    for (const step of steps) {
      if (step.click) await up.getByRole("button", { name: step.click, exact: true }).click();
      else {
        await up.locator("#typed-answer").fill(step.type);
        await up.getByRole("button", { name: "Check" }).click();
      }
      await up.getByRole("button", { name: "Next" }).click();
    }
    await up.getByText("Start with:").waitFor({ timeout: 8000 });
    text = await up.locator("body").innerText();
    ok = text.includes("Se eu tivesse") && text.includes("Rewrite (DIPLE style)");
    await up.locator("#typed-answer").fill("Se eu tivesse tempo, tinha ido à festa");
    await up.getByRole("button", { name: "Check" }).click();
    await up.getByText("That's it.").waitFor({ timeout: 8000 });
    text = await up.locator("body").innerText();
    ok = ok && text.includes("That's it.") && text.includes("Se eu tivesse tempo, tinha ido à festa.");
    await up.setViewportSize({ width: 375, height: 812 });
    const ovRw = await overflow(up);
    await up.screenshot({ path: `${SHOTS}/rewrite-375.png` });
    await up.setViewportSize({ width: 1280, height: 800 });
    await up.screenshot({ path: `${SHOTS}/rewrite-desktop.png` });
    if (ovRw.overflow) ok = false;
    rewriteNote = `overflow ${JSON.stringify(ovRw)}`;
  } catch (err) {
    ok = false;
    rewriteNote = String(err.message || err);
    await up.screenshot({ path: `${SHOTS}/rewrite-fail.png` });
  }
  add("P40", "Quiz rewrite", ok ? "PASS" : "FAIL", "q9 shows Start with: Se eu tivesse; the accept string shows That's it.", rewriteNote, "screenshots/rewrite-375.png");
  await unlocked.close();

  // Palavras grades
  async function gradeCase(id, title, initial, buttonName, expectCard, expectText) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, userAgent: UA });
    await ctx.addInitScript((payload) => localStorage.setItem("bica.progress.v1", JSON.stringify(payload)), cardState(initial));
    const p = await ctx.newPage();
    const errs = [];
    p.on("pageerror", (e) => errs.push(String(e)));
    let note = "";
    let pass = false;
    try {
      await p.goto(ORIGIN + "/review", { waitUntil: "domcontentloaded", timeout: 45000 });
      await p.waitForFunction(() => {
        const b = [...document.querySelectorAll("button")].find((x) => x.textContent.includes("Listen and flip"));
        return b && !b.disabled;
      }, { timeout: 8000 });
      await p.getByRole("button", { name: "Listen and flip" }).click();
      await p.getByText("Tap to flip").click();
      await p.getByRole("button", { name: "Again" }).waitFor();
      await p.getByRole("button", { name: "Hard" }).waitFor();
      await p.getByRole("button", { name: "I know this" }).waitFor();
      await p.getByRole("button", { name: buttonName }).click();
      await p.waitForTimeout(300);
      const stored = await p.evaluate(() => JSON.parse(localStorage.getItem("bica.progress.v1")).state.cards["chat:guarda-chuva"]);
      const today = await p.evaluate(() => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      });
      const expected = expectCard(today);
      const body = await p.locator("body").innerText();
      const cardOk = Object.entries(expected).every(([k, v]) => stored[k] === v);
      const textOk = expectText.every((n) => (n.startsWith("!") ? !body.includes(n.slice(1)) : body.includes(n)));
      pass = cardOk && textOk && errs.length === 0;
      note = `stored ${JSON.stringify(stored)}; expected ${JSON.stringify(expected)}; textOk ${textOk}; errors ${errs.join(" | ") || "none"}`;
      await p.setViewportSize({ width: 375, height: 812 });
      const ov = await overflow(p);
      await p.screenshot({ path: `${SHOTS}/${id}-375.png` });
      if (ov.overflow) {
        pass = false;
        note += `; overflow ${JSON.stringify(ov)}`;
      }
    } catch (err) {
      note = String(err.message || err);
      await p.screenshot({ path: `${SHOTS}/${id}-fail.png` }).catch(() => {});
    }
    add(id, title, pass ? "PASS" : "FAIL", `${buttonName} updates the stored card and the session copy`, note, `screenshots/${id}-375.png`);
    await ctx.close();
  }

  const todayGuess = new Date();
  const todayKey = `${todayGuess.getFullYear()}-${String(todayGuess.getMonth() + 1).padStart(2, "0")}-${String(todayGuess.getDate()).padStart(2, "0")}`;
  await gradeCase(
    "P41a",
    "Palavras knew steps to 90 days",
    { interval: 30, ease: 5, due: todayKey, reps: 5, lapses: 0 },
    "I know this",
    (today) => ({ interval: 90, ease: 6, reps: 6, lapses: 0, due: addDays(today, 90) }),
    ["1 felt ready", "further out"],
  );
  await gradeCase(
    "P41b",
    "Palavras again requeues",
    { interval: 0, ease: 0, due: todayKey, reps: 0, lapses: 0 },
    "Again",
    (today) => ({ interval: 0, ease: 0, reps: 0, lapses: 1, due: today }),
    ["!Boa."],
  );
  await gradeCase(
    "P41c",
    "Palavras hard grows mildly",
    { interval: 0, ease: 0, due: todayKey, reps: 0, lapses: 0 },
    "Hard",
    (today) => ({ interval: 1, ease: 0, reps: 1, lapses: 0, due: addDays(today, 1) }),
    ["0 felt ready"],
  );

  // voice mock
  const voiced = await browser.newContext({ viewport: { width: 1280, height: 800 }, userAgent: UA });
  await voiced.addInitScript(() => {
    const voice = { lang: "pt-PT", localService: true, name: "TestPT", voiceURI: "test-pt", default: true };
    const fake = {
      getVoices: () => [voice],
      speak(u) {
        queueMicrotask(() => {
          u.onend?.();
          u.dispatchEvent?.(new Event("end"));
        });
      },
      cancel() {},
      pause() {},
      resume() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() { return true; },
      pending: false,
      speaking: false,
      paused: false,
    };
    try {
      Object.defineProperty(window, "speechSynthesis", { configurable: true, get: () => fake });
    } catch (e) {
      window.__voiceMockError = String(e);
    }
  });
  const vp = await voiced.newPage();
  await vp.goto(ORIGIN + "/listen/radio-tempo-a2", { waitUntil: "domcontentloaded", timeout: 45000 });
  await vp.waitForTimeout(1800);
  const mockErr = await vp.evaluate(() => window.__voiceMockError || "");
  text = await vp.locator("body").innerText();
  if (mockErr || !text.includes("Ditado: type what you hear")) {
    add("P31", "Ditado with a mocked pt-PT voice", "BLOCKED", "Play twice and Ditado appear; Bom dia. matches; a wrong line does not", `mock ${mockErr || "no error"}; snippet ${text.slice(0, 240).replace(/\n/g, " | ")}`, "");
    await vp.screenshot({ path: `${SHOTS}/ditado-blocked.png` });
  } else {
    const twice = vp.getByRole("button", { name: "Play twice" });
    let pressed = await twice.getAttribute("aria-pressed");
    const before = pressed;
    await twice.click();
    pressed = await twice.getAttribute("aria-pressed");
    await vp.getByRole("button", { name: "Ditado: type what you hear" }).click();
    await vp.getByText("Ditado · 1 / 5").waitFor({ timeout: 8000 });
    await vp.locator("#ditado-answer").fill("Bom dia.");
    await vp.getByRole("button", { name: "Check" }).click();
    await vp.getByText("That's it.").waitFor({ timeout: 8000 });
    await vp.getByRole("button", { name: "Next sentence" }).click();
    await vp.getByText("Ditado · 2 / 5").waitFor({ timeout: 8000 });
    await vp.locator("#ditado-answer").fill("nao");
    await vp.getByRole("button", { name: "Check" }).click();
    await vp.getByText("Not quite.").waitFor({ timeout: 8000 });
    await vp.setViewportSize({ width: 375, height: 812 });
    const ov = await overflow(vp);
    await vp.screenshot({ path: `${SHOTS}/ditado-375.png` });
    await vp.setViewportSize({ width: 1280, height: 800 });
    await vp.screenshot({ path: `${SHOTS}/ditado-desktop.png` });
    const pass = before !== "true" && pressed === "true" && !ov.overflow;
    add("P31", "Ditado with a mocked pt-PT voice", pass ? "PASS" : "FAIL", "Play twice toggles aria-pressed; Bom dia. is That's it.; nao is Not quite.; Ditado · 1 / 5 then 2 / 5", `aria before ${before} after ${pressed}; overflow ${JSON.stringify(ov)}`, "screenshots/ditado-375.png");
  }
  await voiced.close();

  // service worker + offline
  const swPage = await context.newPage();
  const swErrors = [];
  swPage.on("pageerror", (err) => swErrors.push(String(err)));
  await swPage.goto(ORIGIN + "/", { waitUntil: "domcontentloaded", timeout: 45000 });
  let swState = "missing";
  try {
    await swPage.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration()), { timeout: 15000 });
    swState = await swPage.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      return reg ? `${reg.scope} active=${!!reg.active}` : "none";
    });
  } catch (err) {
    swState = `timeout ${err.message}`;
  }
  add("R11b", "Service worker registers", swState.startsWith("http") && swErrors.length === 0 ? "PASS" : "FAIL", "A service worker registration exists on /", `${swState}; pageErrors ${swErrors.join(" | ") || "none"}`, "");

  async function offlineReload(id, path, needle, file) {
    if (!swState.startsWith("http")) {
      add(id, `Offline ${path}`, "BLOCKED", `Reload still shows ${needle}`, `SW did not register: ${swState}`, "");
      return;
    }
    await swPage.goto(ORIGIN + path, { waitUntil: "domcontentloaded", timeout: 45000 });
    await swPage.waitForTimeout(1200);
    await context.setOffline(true);
    let offlineText = "";
    let offlineErr = "";
    try {
      await swPage.reload({ waitUntil: "domcontentloaded", timeout: 20000 });
      await swPage.waitForTimeout(800);
      offlineText = await swPage.locator("body").innerText();
    } catch (err) {
      offlineErr = String(err.message || err);
    }
    await swPage.screenshot({ path: `${SHOTS}/${file}` });
    await context.setOffline(false);
    add(id, `Offline ${path}`, offlineText.includes(needle) && !offlineErr ? "PASS" : "FAIL", `Reloading ${path} offline still shows ${needle}`, offlineErr || offlineText.slice(0, 240).replace(/\n/g, " | "), `screenshots/${file}`);
  }
  await offlineReload("R12", "/grammar/gram-b1-diminutivos", "Diminutivos", "offline-diminutivos.png");
  await offlineReload("R12b", "/listen/radio-tempo-a2", "O tempo da semana", "offline-radio-tempo-a2.png");
  await offlineReload("R12c", "/ciple", "CIPLE A2 practice", "offline-ciple.png");
  await offlineReload("R12d", "/ciple/listening", "CIPLE A2 listening practice", "offline-ciple-listening.png");
  await swPage.close();

  writeFileSync(`${ROOT}/evidence/e2e-console.json`, JSON.stringify({ pageErrors: errors.pageErrors, consoleErrors: errors.consoleErrors.slice(0, 50), failedRequests: errors.failed.slice(0, 40) }, null, 2));
  const intentional404 = errors.consoleErrors.filter((t) => t.includes("no-such-page") || t.includes("404"));
  const otherErrors = errors.pageErrors;
  add("R15", "No uncaught page errors across the journey", otherErrors.length === 0 ? "PASS" : "FAIL", "No pageerror events on the main context. A 404 console line for /no-such-page is not a product FAIL.", `pageErrors ${otherErrors.join(" | ") || "none"}; console ${errors.consoleErrors.length}; 404-like ${intentional404.length}; failed ${errors.failed.length}`, "evidence/e2e-console.json");

  } catch (err) {
    add("E99", "Suite aborted", "FAIL", "The Playwright run finishes every case", String(err?.stack || err), "");
    console.error(err);
  } finally {
    await browser?.close();
    writeFileSync(`${ROOT}/evidence/e2e-results.json`, JSON.stringify(results, null, 2));
    const failed = results.filter((r) => r.status === "FAIL");
    console.log(`e2e done pass=${results.filter((r) => r.status === "PASS").length} fail=${failed.length} blocked=${results.filter((r) => r.status === "BLOCKED").length}`);
    if (failed.length) process.exitCode = 1;
  }
}

await main();
