/**
 * PR-focused checks for #284–#288 against staging. No application code is modified.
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
const A2_OLD = [
  "a2-tempo", "a2-ontem", "a2-gosto", "a2-trabalho", "a2-tempos-livres", "a2-amigos",
  "a2-planos", "a2-farmacia", "a2-saude", "a2-compras", "a2-hotel", "a2-telefone",
  "a2-ctt-banco", "a2-casa", "a2-papeis", "a2-escola", "a2-comboio-carro",
];

function seed(ids, extra = {}) {
  const completed = {};
  const today = "2026-12-06T09:00:00.000Z";
  for (const id of ids) completed[id] = { quizScore: 1, quizTotal: 1, xp: 10, completedAt: today };
  return {
    state: {
      completed,
      xp: ids.length * 10,
      streak: extra.streak ?? 1,
      lastStudyDate: "2026-12-06",
      floor: "A1",
      floorUpdatedAt: null,
      cards: extra.cards ?? {},
      savedWords: extra.savedWords ?? {},
      weeklyGoal: extra.weeklyGoal ?? null,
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

const VOICE_MOCK = () => {
  const voice = { lang: "pt-PT", localService: true, name: "TestPT", voiceURI: "test-pt", default: true };
  const fake = {
    getVoices: () => [voice],
    speak(u) {
      window.__heldUtterance = u;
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
};

async function apiCases() {
  const paths = ["/api/rum", "/api/analytics", "/api/pageview", "/api/routes"];
  const rows = [];
  let ok = true;
  for (const path of paths) {
    for (const method of ["GET", "POST"]) {
      const res = await request(path, {
        method,
        body: method === "POST" ? JSON.stringify({ email: "learner@example.com", path: "/me" }) : undefined,
        headers: method === "POST" ? { "content-type": "application/json" } : {},
      });
      const body = textOf(res);
      const reflected = body.includes("learner@example.com");
      const healthish = /"ok"\s*:\s*true/.test(body);
      const row = { path, method, status: res.status, reflected, healthish, bytes: res.body.length };
      rows.push(row);
      if (res.status >= 200 && res.status < 300) ok = false;
      if (reflected || healthish) ok = false;
    }
  }
  writeFileSync(`${ROOT}/evidence/N01.json`, JSON.stringify(rows, null, 2));
  add(
    "N01",
    "No RUM ingest API",
    ok ? "PASS" : "FAIL",
    "GET and POST of /api/rum, /api/analytics, /api/pageview, /api/routes are not 2xx, do not echo the email, and are not ok:true",
    rows.map((r) => `${r.method} ${r.path} ${r.status} echo=${r.reflected}`).join("; "),
    "evidence/N01.json",
  );

  const pages = ["/", "/me", "/ciple", "/ciple/b1", "/ciple/b1-listening"];
  const hdrs = [];
  const need = [
    "strict-transport-security",
    "x-frame-options",
    "x-content-type-options",
    "referrer-policy",
    "permissions-policy",
    "cross-origin-opener-policy",
  ];
  let cspOk = true;
  for (const path of pages) {
    const res = await request(path);
    const csp = res.headers["content-security-policy"] || res.headers["content-security-policy-report-only"] || "";
    const missing = need.filter((n) => !res.headers[n]);
    const script = /script-src[^;]*/.exec(csp)?.[0] || "";
    const connect = /connect-src[^;]*/.exec(csp)?.[0] || "";
    const row = {
      path,
      status: res.status,
      missing,
      xfo: res.headers["x-frame-options"],
      nonce: /nonce-/.test(csp),
      frame: csp.includes("frame-src https://challenges.cloudflare.com"),
      beaconScript: script.includes("https://static.cloudflareinsights.com"),
      rumConnect: connect.includes("https://cloudflareinsights.com"),
      report: csp.includes("report-uri /api/csp-report"),
      starScript: script.includes("*"),
      starConnect: connect.includes("*"),
      setCookie: res.headers["set-cookie"] || null,
    };
    hdrs.push(row);
    if (
      res.status !== 200 ||
      missing.length ||
      row.xfo !== "DENY" ||
      !row.nonce ||
      !row.frame ||
      !row.beaconScript ||
      !row.rumConnect ||
      !row.report ||
      row.starScript ||
      row.starConnect ||
      row.setCookie
    ) {
      cspOk = false;
    }
  }
  writeFileSync(`${ROOT}/evidence/N03.json`, JSON.stringify(hdrs, null, 2));
  add(
    "N03",
    "CSP still the ADR 0011 shape",
    cspOk ? "PASS" : "FAIL",
    "Security headers plus nonce CSP, beacon origins, report-uri /api/csp-report, no wildcard, no set-cookie",
    hdrs.map((h) => `${h.path} missing=${h.missing.length} nonce=${h.nonce} beacon=${h.beaconScript} rum=${h.rumConnect} cookie=${Boolean(h.setCookie)}`).join("; "),
    "evidence/N03.json",
  );

  const echo = await request("/api/csp-report", {
    method: "POST",
    body: JSON.stringify({ "csp-report": { "document-uri": ORIGIN + "/", email: "learner@example.com" } }),
    headers: { "content-type": "application/csp-report" },
  });
  const echoBody = textOf(echo);
  const n04 = echo.status === 204 && (echo.headers["cache-control"] || "").includes("no-store") && echoBody.length === 0 && !echoBody.includes("learner@example.com");
  writeFileSync(`${ROOT}/evidence/N04.json`, JSON.stringify({ status: echo.status, cc: echo.headers["cache-control"], bytes: echo.body.length }, null, 2));
  add(
    "N04",
    "CSP report does not echo a payload",
    n04 ? "PASS" : "FAIL",
    "POST /api/csp-report with an email is 204 no-store and an empty body",
    `status ${echo.status} cc ${echo.headers["cache-control"]} bytes ${echo.body.length}`,
    "evidence/N04.json",
  );

  const ssr = {};
  for (const path of ["/ciple/b1", "/ciple/b1-listening", "/ciple", "/ciple/not-a-b1-set"]) {
    const res = await request(path);
    ssr[path] = { status: res.status, body: textOf(res) };
  }
  const visible = (html) => html.replace(/<!--[\s\S]*?-->/g, "");
  const b1 = ssr["/ciple/b1"];
  const lis = ssr["/ciple/b1-listening"];
  const a2 = ssr["/ciple"];
  const unk = ssr["/ciple/not-a-b1-set"];
  const b1v = visible(b1.body);
  const lisv = visible(lis.body);
  const a2v = visible(a2.body);
  const unkv = visible(unk.body);
  const n16 =
    b1.status === 200 &&
    b1v.includes("DEPLE B1 practice") &&
    b1v.includes("Prática, não é o exame oficial") &&
    b1v.includes("Locked until Level B1 is complete.") &&
    !b1v.includes("CIPLE A2 practice") &&
    lis.status === 200 &&
    lisv.includes("DEPLE B1 listening practice") &&
    lisv.includes("Locked until Level B1 is complete.") &&
    !lisv.includes("CIPLE A2 listening practice") &&
    a2.status === 200 &&
    a2v.includes("CIPLE A2 practice") &&
    !a2v.includes("DEPLE B1 practice") &&
    unkv.includes("Page not found");
  writeFileSync(
    `${ROOT}/evidence/N16.json`,
    JSON.stringify(
      Object.fromEntries(Object.entries(ssr).map(([k, v]) => [k, { status: v.status, bytes: v.body.length, diple: v.body.includes("DEPLE B1"), ciple: v.body.includes("CIPLE A2 practice"), notFound: v.body.includes("Page not found") }])),
      null,
      2,
    ),
  );
  add(
    "N16",
    "DIPLE SSR",
    n16 ? "PASS" : "FAIL",
    "B1 written and listening SSR locks; /ciple stays A2; unknown child is Page not found",
    `b1 ${b1.status} lis ${lis.status} a2 ${a2.status} unk ${unk.status}`,
    "evidence/N16.json",
  );

  const home = await request("/");
  const html = textOf(home);
  const urls = [...html.matchAll(/\/assets\/[^"']+\.js/g)].map((m) => m[0]);
  const blob = [html];
  for (const u of urls) {
    const res = await request(u);
    if (res.status === 200) blob.push(textOf(res));
  }
  const routeScripts = {};
  for (const path of ["/ciple/b1", "/me"]) {
    const pageHtml = textOf(await request(path));
    const scripts = [...pageHtml.matchAll(/\/assets\/[^"']+\.js/g)].map((m) => m[0]);
    routeScripts[path] = scripts;
    for (const u of scripts) {
      if (urls.includes(u)) continue;
      const res = await request(u);
      if (res.status === 200) blob.push(textOf(res));
    }
  }
  const seen = new Set(urls);
  for (const path of Object.keys(routeScripts)) for (const u of routeScripts[path]) seen.add(u);
  const lazy = [];
  for (const src of blob.join("\n").match(/\/assets\/[A-Za-z0-9._-]+\.js/g) || []) {
    if (seen.has(src)) continue;
    seen.add(src);
    lazy.push(src);
    const res = await request(src);
    if (res.status === 200) blob.push(textOf(res));
  }
  const joined = blob.join("\n");
  const needles = ["service-empadronamento", "radio-economia-b2", "diple-b1", "This week", "Personal goal"];
  const missing = needles.filter((n) => !joined.includes(n));
  writeFileSync(`${ROOT}/evidence/N27.json`, JSON.stringify({ homeChunks: urls.length, lazy, missing }, null, 2));
  add(
    "N27",
    "Deployed bundle ids for this delta",
    missing.length === 0 ? "PASS" : "FAIL",
    "The strings ship in a JS chunk referenced by /, by /ciple/b1 (diple-b1), or by /me (Personal goal)",
    `home chunks ${urls.length}; missing ${missing.join(", ") || "none"}`,
    "evidence/N27.json",
  );
}

async function uiCases() {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/google-chrome",
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, userAgent: UA });
    const page = await ctx.newPage();
    const beacon = [];
    const posts = [];
    page.on("request", (req) => {
      const u = req.url();
      if (u.includes("cloudflareinsights.com")) beacon.push(u);
      if (req.method() === "POST" && u.startsWith(ORIGIN)) posts.push(u);
    });
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));
    await page.goto(ORIGIN + "/", { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForTimeout(1200);
    await page.goto(ORIGIN + "/me", { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.getByText("This week").waitFor({ timeout: 8000 });
    await page.waitForTimeout(800);
    const beaconEl = await page.locator("script[data-cf-beacon]").count();
    writeFileSync(`${ROOT}/evidence/N02.json`, JSON.stringify({ beacon, beaconEl, posts }, null, 2));
    add(
      "N02",
      "Staging does not beacon",
      beacon.length === 0 && beaconEl === 0 ? "PASS" : "FAIL",
      "No cloudflareinsights request and no data-cf-beacon script on / and /me",
      `requests ${beacon.length}; scripts ${beaconEl}`,
      "evidence/N02.json",
    );

    async function shotBoth(p, name) {
      await p.setViewportSize({ width: 375, height: 812 });
      const ov = await overflow(p);
      await p.screenshot({ path: `${SHOTS}/${name}-375.png` });
      await p.setViewportSize({ width: 1280, height: 800 });
      await p.screenshot({ path: `${SHOTS}/${name}-desktop.png` });
      return ov;
    }

    let text = await page.locator("body").innerText();
    const n05need = ["This week", "The last 7 days on this device", "Just you — no leagues", "Lessons finished", "Palabras reviews", "Streak", "Personal goal", "No goal"];
    const miss5 = n05need.filter((s) => !text.includes(s));
    const ov5 = await shotBoth(page, "weekly-empty");
    const n05 = miss5.length === 0 && !/leaderboard/i.test(text) && !ov5.overflow && pageErrors.length === 0;
    add(
      "N05",
      "Weekly recap empty",
      n05 ? "PASS" : "FAIL",
      "This week, personal goal No goal, no leaderboard, no overflow at 375",
      `missing ${miss5.join(" | ") || "none"}; overflow ${JSON.stringify(ov5)}; errors ${pageErrors.length}`,
      "screenshots/weekly-empty-375.png",
    );

    posts.length = 0;
    for (let i = 0; i < 7; i++) await page.getByRole("button", { name: "More sessions per week" }).click();
    text = await page.locator("body").innerText();
    const moreDisabled = await page.getByRole("button", { name: "More sessions per week" }).isDisabled();
    const at7 = text.includes("7 sessions / week") && moreDisabled;
    for (let i = 0; i < 7; i++) await page.getByRole("button", { name: "Fewer sessions per week" }).click();
    text = await page.locator("body").innerText();
    const back0 = text.includes("No goal");
    for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "More sessions per week" }).click();
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByText("3 sessions / week").waitFor({ timeout: 8000 });
    const storedGoal = await page.evaluate(() => JSON.parse(localStorage.getItem("bica.progress.v1")).state.weeklyGoal);
    const postsDuring = posts.filter((u) => !u.includes("/api/csp-report"));
    await page.screenshot({ path: `${SHOTS}/weekly-goal-375.png` });
    const n06 = at7 && back0 && storedGoal === 3 && postsDuring.length === 0;
    writeFileSync(`${ROOT}/evidence/N06.json`, JSON.stringify({ at7, back0, storedGoal, postsDuring }, null, 2));
    add(
      "N06",
      "Personal goal stepper",
      n06 ? "PASS" : "FAIL",
      "Stepper reaches 7 (disabled), returns to No goal, reload keeps 3, no origin POST",
      `at7 ${at7}; back0 ${back0}; stored ${storedGoal}; posts ${postsDuring.length}`,
      "screenshots/weekly-goal-375.png",
    );
    await ctx.close();

    const counted = await browser.newContext({ viewport: { width: 375, height: 812 }, userAgent: UA });
    await counted.addInitScript(
      (payload) => localStorage.setItem("bica.progress.v1", JSON.stringify(payload)),
      seed(["a1-ola"], {
        streak: 4,
        cards: { "chat:guarda-chuva": { interval: 1, ease: 1, due: "2026-12-06", reps: 1, lapses: 0, lastGraded: "2026-12-06" } },
      }),
    );
    const cp = await counted.newPage();
    await cp.goto(ORIGIN + "/me", { waitUntil: "domcontentloaded", timeout: 45000 });
    await cp.getByText("This week").waitFor();
    await cp.waitForTimeout(600);
    let ctext = await cp.locator("body").innerText();
    const lessons1 = /Lessons finished[\s\S]{0,40}1/.test(ctext) || ctext.includes("1");
    // The stat value sits in the next text node. Read the three numbers via the labels' following elements.
    const stats = await cp.evaluate(() => {
      const blocks = [...document.querySelectorAll("p")].filter((p) =>
        ["Lessons finished", "Palabras reviews", "Streak"].includes(p.textContent.trim()),
      );
      return Object.fromEntries(blocks.map((p) => [p.textContent.trim(), p.nextElementSibling?.textContent?.trim() || ""]));
    });
    await cp.getByRole("button", { name: "More sessions per week" }).click();
    ctext = await cp.locator("body").innerText();
    const n07 =
      stats["Lessons finished"] === "1" &&
      stats["Palabras reviews"] === "1" &&
      stats["Streak"] === "4d" &&
      ctext.includes("1 of 1 session this week.") &&
      !/leaderboard/i.test(ctext);
    await cp.screenshot({ path: `${SHOTS}/weekly-counted-375.png` });
    add(
      "N07",
      "Recap counts this device",
      n07 ? "PASS" : "FAIL",
      "Lessons finished 1, Palabras reviews 1, Streak 4d, 1 of 1 session, no leaderboard",
      JSON.stringify(stats) + `; session ${ctext.includes("1 of 1 session this week.")}`,
      "screenshots/weekly-counted-375.png",
    );
    await counted.close();

    const oldCard = await browser.newContext({ viewport: { width: 1280, height: 800 }, userAgent: UA });
    await oldCard.addInitScript(
      (payload) => localStorage.setItem("bica.progress.v1", JSON.stringify(payload)),
      seed([], { cards: { "chat:guarda-chuva": { interval: 1, ease: 1, due: "2026-12-06", reps: 1, lapses: 0 } }, streak: 0 }),
    );
    const op = await oldCard.newPage();
    await op.goto(ORIGIN + "/me", { waitUntil: "domcontentloaded", timeout: 45000 });
    await op.getByText("This week").waitFor();
    await op.waitForTimeout(500);
    const stats8 = await op.evaluate(() => {
      const blocks = [...document.querySelectorAll("p")].filter((p) => p.textContent.trim() === "Palabras reviews");
      return blocks[0]?.nextElementSibling?.textContent?.trim() || "";
    });
    add(
      "N08",
      "Review without lastGraded",
      stats8 === "0" ? "PASS" : "FAIL",
      "A card with no lastGraded does not count as a Palabras review this week",
      `Palabras reviews ${stats8}`,
      "",
    );
    await oldCard.close();

    const fresh = await browser.newContext({ viewport: { width: 1280, height: 800 }, userAgent: UA });
    const fp = await fresh.newPage();
    const ferr = [];
    fp.on("pageerror", (e) => ferr.push(String(e)));
    await fp.goto(ORIGIN + "/practice", { waitUntil: "domcontentloaded", timeout: 45000 });
    await fp.getByText("Cenas de serviço").waitFor({ timeout: 8000 });
    let ptext = await fp.locator("body").innerText();
    const sceneTitles = ["O atestado de residência", "Trocar a carta de condução", "A declaração de IRS", "Um atendimento na Segurança Social", "Marcar consulta", "Pedir o NIF", "DEPLE B1 practice", "locked until B1", "Reading 30 min, writing 60 min", "Listen · 0/21"];
    const missScenes = sceneTitles.filter((s) => !ptext.includes(s));
    await fp.screenshot({ path: `${SHOTS}/practice-diple-locked-desktop.png` });
    const practiceFold = ptext.toLowerCase();
    add(
      "N23",
      "Practice DEPLE card locked",
      practiceFold.includes("deple b1 practice") && practiceFold.includes("locked until b1") && ptext.includes("Reading 30 min, writing 60 min") && !ptext.includes("100 minutes") ? "PASS" : "FAIL",
      "/practice shows DEPLE B1 practice, locked until B1, and Reading 30 min, writing 60 min. It does not show 100 minutes. The eyebrow is CSS-uppercase.",
      `deple ${practiceFold.includes("deple b1 practice")} lock ${practiceFold.includes("locked until b1")} split ${ptext.includes("Reading 30 min, writing 60 min")} old100 ${ptext.includes("100 minutes")}`,
      "screenshots/practice-diple-locked-desktop.png",
    );

    const scenes = [
      ["/scene/service-empadronamento", "O atestado de residência", "Queria pedir um atestado de residência", "doorway.jpg"],
      ["/scene/service-imt", "Trocar a carta de condução", "carta de condução", "street.jpg"],
      ["/scene/service-irs", "A declaração de IRS", "IRS", "ticket.jpg"],
      ["/scene/service-seguranca-social", "Um atendimento na Segurança Social", "atendimento", "office.jpg"],
    ];
    const sceneRows = [];
    let scenesOk = missScenes.filter((s) => !s.startsWith("DEPLE") && s !== "locked until B1" && s !== "Reading 30 min, writing 60 min" && s !== "Listen · 0/21").length === 0;
    for (const [path, title, line, img] of scenes) {
      await fp.goto(ORIGIN + path, { waitUntil: "domcontentloaded", timeout: 45000 });
      await fp.getByText(title).first().waitFor({ timeout: 8000 });
      const body = await fp.locator("body").innerText();
      const srcs = await fp.evaluate(() => [...document.images].map((i) => i.getAttribute("src")));
      const row = { path, title: body.includes(title), line: body.includes(line), img: srcs.some((s) => (s || "").includes(img)), srcs };
      sceneRows.push(row);
      if (!row.title || !row.line || !row.img) scenesOk = false;
    }
    await fp.setViewportSize({ width: 375, height: 812 });
    await fp.goto(ORIGIN + "/scene/service-empadronamento", { waitUntil: "domcontentloaded" });
    const ovScene = await overflow(fp);
    await fp.screenshot({ path: `${SHOTS}/scene-empadronamento-375.png` });
    await fp.setViewportSize({ width: 1280, height: 800 });
    await fp.screenshot({ path: `${SHOTS}/scene-empadronamento-desktop.png` });
    if (ovScene.overflow) scenesOk = false;
    writeFileSync(`${ROOT}/evidence/N09.json`, JSON.stringify({ missScenes, sceneRows, ovScene, errors: ferr }, null, 2));
    add(
      "N09",
      "Service Scenes wave 2",
      scenesOk && ferr.length === 0 ? "PASS" : "FAIL",
      "Practice lists six service scenes; each new scene shows its title, a line, and its image; no overflow at 375",
      `missing ${missScenes.join(" | ") || "none"}; rows ${sceneRows.map((r) => `${r.path}:${r.title}/${r.line}/${r.img}`).join("; ")}; overflow ${ovScene.overflow}`,
      "screenshots/scene-empadronamento-375.png",
    );

    const speaks = [
      ["/speak/empadronamento", "O atestado de residência"],
      ["/speak/imt-carta", "Trocar a carta de condução"],
      ["/speak/irs-declaracao", "A declaração de IRS"],
      ["/speak/seguranca-social", "Um atendimento na Segurança Social"],
    ];
    let speakOk = true;
    const speakNotes = [];
    for (const [path, title] of speaks) {
      await fp.goto(ORIGIN + path, { waitUntil: "domcontentloaded", timeout: 45000 });
      const body = await fp.locator("body").innerText();
      const ok = body.includes(title) && body.includes("Falam de você") && body.includes("você") && !body.includes("Page not found");
      speakNotes.push(`${path} ${ok}`);
      if (!ok) speakOk = false;
    }
    await fp.screenshot({ path: `${SHOTS}/speak-empadronamento.png` });
    add("N10", "Service speak partners", speakOk ? "PASS" : "FAIL", "Each partner shows titlePt, Falam de você, and você", speakNotes.join("; "), "screenshots/speak-empadronamento.png");

    const lessons = [
      ["/lesson/a2-empadronamento", "O atestado de residência"],
      ["/lesson/a2-imt", "A carta de condução"],
      ["/lesson/a2-irs", "O IRS"],
      ["/lesson/a2-seguranca-social", "A Segurança Social"],
    ];
    let lessonOk = true;
    const lessonNotes = [];
    for (const [path, title] of lessons) {
      await fp.goto(ORIGIN + path, { waitUntil: "domcontentloaded", timeout: 45000 });
      const body = await fp.locator("body").innerText();
      const ok = body.includes(title) && !body.includes("Lesson not found");
      lessonNotes.push(`${path} ${ok}`);
      if (!ok) lessonOk = false;
    }
    await fp.screenshot({ path: `${SHOTS}/lesson-empadronamento.png` });
    add("N11", "Paired A2 lessons", lessonOk ? "PASS" : "FAIL", "Four new A2 lessons show their titlePt and are not Lesson not found", lessonNotes.join("; "), "screenshots/lesson-empadronamento.png");

    const radios = [
      ["/listen/radio-condominio-b1", "Obras no prédio"],
      ["/listen/radio-greve-b1", "Greve nos transportes"],
      ["/listen/radio-saude-b1", "Campanha da gripe"],
      ["/listen/radio-economia-b2", "A inflação desce um pouco"],
      ["/listen/radio-incendios-b2", "Prevenção de incêndios"],
      ["/listen/radio-justica-b2", "Atrasos nos tribunais"],
    ];
    let radioOk = true;
    const radioNotes = [];
    for (const [path, title] of radios) {
      await fp.goto(ORIGIN + path, { waitUntil: "domcontentloaded", timeout: 45000 });
      await fp.waitForTimeout(400);
      const body = await fp.locator("body").innerText();
      const ok = body.includes(title);
      radioNotes.push(`${title} ${ok}`);
      if (!ok) radioOk = false;
    }
    await fp.goto(ORIGIN + "/listen/does-not-exist", { waitUntil: "domcontentloaded" });
    const unknown = (await fp.locator("body").innerText()).includes("Bulletin not found.");
    add("N12", "Six new bulletins", radioOk && unknown ? "PASS" : "FAIL", "Six titles visible; unknown id shows Bulletin not found.", `${radioNotes.join("; ")}; unknown ${unknown}`, "");

    await fp.setViewportSize({ width: 375, height: 812 });
    await fp.goto(ORIGIN + "/listen/radio-economia-b2", { waitUntil: "domcontentloaded" });
    await fp.getByText("No European Portuguese voice on this device").waitFor({ timeout: 3000 }).catch(() => {});
    await fp.waitForTimeout(300);
    let rtext = await fp.locator("body").innerText();
    const ovR = await overflow(fp);
    await fp.screenshot({ path: `${SHOTS}/radio-economia-novoice-375.png` });
    await fp.setViewportSize({ width: 1280, height: 800 });
    const ovRd = await overflow(fp);
    await fp.screenshot({ path: `${SHOTS}/radio-economia-novoice-desktop.png` });
    const ptVoices = await fp.evaluate(async () => {
      const s = window.speechSynthesis;
      if (!s) return [];
      await new Promise((resolve) => {
        const done = () => resolve();
        s.addEventListener("voiceschanged", done, { once: true });
        setTimeout(done, 800);
        s.getVoices();
      });
      return s.getVoices().filter((v) => v.lang.replace(/_/g, "-").toLowerCase() === "pt-pt").map((v) => `${v.name} ${v.lang}`);
    });
    const hasPtVoice = ptVoices.length > 0 || (rtext.includes("Play twice") && !rtext.includes("No European Portuguese voice on this device"));
    const n13 = hasPtVoice
      ? rtext.includes("A inflação desce um pouco") &&
        rtext.includes("Play twice") &&
        rtext.includes("Ditado: type what you hear") &&
        rtext.includes("Show transcript") &&
        rtext.includes("Start the quiz") &&
        !rtext.includes("No European Portuguese voice on this device") &&
        !ovR.overflow &&
        !ovRd.overflow
      : rtext.includes("A inflação desce um pouco") &&
        rtext.includes("No European Portuguese voice on this device") &&
        rtext.includes("Show transcript") &&
        rtext.includes("Start the quiz") &&
        !rtext.includes("Ditado: type what you hear") &&
        !rtext.includes("Play twice") &&
        !ovR.overflow &&
        !ovRd.overflow;
    writeFileSync(`${ROOT}/evidence/N13.json`, JSON.stringify({ hasPtVoice, ptVoices, overflow: [ovR.overflow, ovRd.overflow] }, null, 2));
    add(
      "N13",
      "New bulletin, no pt-PT voice",
      n13 ? "PASS" : "FAIL",
      "With no pt-PT voice: the no-voice note, transcript and quiz, and no Ditado or Play twice. With a pt-PT voice on this browser: Play twice, Ditado, transcript and quiz, and no no-voice note. No overflow either way.",
      `voiced ${hasPtVoice} (${ptVoices.join("; ") || "none"}) overflow375 ${ovR.overflow} desktop ${ovRd.overflow}`,
      "screenshots/radio-economia-novoice-375.png",
    );

    await fp.goto(ORIGIN + "/listen/radio-condominio-b1", { waitUntil: "domcontentloaded" });
    await fp.getByRole("button", { name: "Show transcript" }).click();
    const script = await fp.locator("body").innerText();
    const glued = script.includes("tivermobília");
    const spaced = script.includes("Quem tiver mobília");
    await fp.screenshot({ path: `${SHOTS}/radio-condominio-transcript.png` });
    writeFileSync(`${ROOT}/evidence/N15.txt`, script.slice(0, 2000));
    add(
      "N15",
      "Condominium script is a real word",
      !glued && spaced ? "PASS" : "FAIL",
      "Transcript contains Quem tiver mobília and does not contain tivermobília",
      `glued=${glued} spaced=${spaced}`,
      "screenshots/radio-condominio-transcript.png",
    );

    await fp.goto(ORIGIN + "/ciple/b1", { waitUntil: "domcontentloaded" });
    await fp.getByRole("heading", { name: "DEPLE B1 practice" }).waitFor();
    let dtext = await fp.locator("body").innerText();
    await fp.setViewportSize({ width: 375, height: 812 });
    const ovB = await overflow(fp);
    await fp.screenshot({ path: `${SHOTS}/diple-locked-375.png` });
    await fp.setViewportSize({ width: 1280, height: 800 });
    const ovBd = await overflow(fp);
    await fp.screenshot({ path: `${SHOTS}/diple-locked-desktop.png` });
    const n17 =
      dtext.includes("Locked until Level B1 is complete.") &&
      dtext.includes("Go to the path") &&
      dtext.includes("Listening practice set") &&
      !dtext.includes("Reunião de moradores") &&
      !ovB.overflow &&
      !ovBd.overflow &&
      ferr.length === 0;
    add("N17", "DIPLE locked UI", n17 ? "PASS" : "FAIL", "Locked B1 card, no reading text, no overflow", `overflow ${ovB.overflow}/${ovBd.overflow}`, "screenshots/diple-locked-375.png");

    async function navMatrix(width) {
      await fp.setViewportSize({ width, height: width < 400 ? 812 : 800 });
      const docs = [];
      fp.on("request", (req) => {
        if (req.resourceType() === "document" && req.url().includes("/ciple/b1-listening")) docs.push(req.url());
      });
      const direct = await fp.goto(ORIGIN + "/ciple/b1-listening", { waitUntil: "domcontentloaded" });
      const directUrl = fp.url();
      let body = await fp.locator("body").innerText();
      const directOk = directUrl.endsWith("/ciple/b1-listening") && body.includes("DEPLE B1 listening practice") && body.includes("Locked until Level B1 is complete.");
      docs.length = 0;
      await fp.goto(ORIGIN + "/ciple/b1", { waitUntil: "domcontentloaded" });
      await fp.getByRole("link", { name: "Listening practice set" }).click();
      await fp.getByRole("heading", { name: "DEPLE B1 listening practice" }).waitFor();
      const clientUrl = fp.url();
      const clientDocs = docs.slice();
      await fp.reload({ waitUntil: "domcontentloaded" });
      const reloadUrl = fp.url();
      const reloadBody = await fp.locator("body").innerText();
      await fp.goBack({ waitUntil: "domcontentloaded" });
      await fp.getByRole("heading", { name: "DEPLE B1 practice" }).waitFor({ timeout: 8000 });
      await fp.getByText("Platform change").waitFor({ state: "hidden", timeout: 8000 }).catch(() => {});
      const backUrl = new URL(fp.url()).pathname;
      const backBody = await fp.locator("body").innerText();
      await fp.goForward({ waitUntil: "domcontentloaded" });
      const fwdUrl = fp.url();
      const fwdBody = await fp.locator("body").innerText();
      await fp.goto(ORIGIN + "/ciple", { waitUntil: "domcontentloaded" });
      const a2body = await fp.locator("body").innerText();
      return {
        width,
        directStatus: direct?.status(),
        directOk,
        clientUrl,
        clientDocs,
        reloadUrl,
        reloadOk: reloadUrl.endsWith("/ciple/b1-listening") && reloadBody.includes("DEPLE B1 listening practice"),
        backUrl,
        backOk: backUrl === "/ciple/b1" && backBody.includes("DEPLE B1 practice") && !backBody.includes("Platform change"),
        fwdUrl,
        fwdOk: fwdUrl.endsWith("/ciple/b1-listening") && fwdBody.includes("DEPLE B1 listening practice"),
        a2ok: a2body.includes("CIPLE A2 practice") && !a2body.includes("DEPLE B1 practice"),
      };
    }
    const nav375 = await navMatrix(375);
    await fp.screenshot({ path: `${SHOTS}/diple-nav-375.png` });
    const navDesk = await navMatrix(1280);
    const navOk = [nav375, navDesk].every(
      (n) => n.directOk && n.clientDocs.length === 0 && n.clientUrl.endsWith("/ciple/b1-listening") && n.reloadOk && n.backOk && n.fwdOk && n.a2ok,
    );
    writeFileSync(`${ROOT}/evidence/N18.json`, JSON.stringify([nav375, navDesk], null, 2));
    add(
      "N18",
      "DIPLE locked navigation",
      navOk ? "PASS" : "FAIL",
      "Client navigation, reload, back and forward keep the B1 written and listening URLs apart at 375 and desktop",
      JSON.stringify({ t375: nav375.backOk && nav375.fwdOk && nav375.clientDocs.length, desk: navDesk.backOk && navDesk.a2ok }),
      "screenshots/diple-nav-375.png",
    );

    const oldOnly = await browser.newContext({ viewport: { width: 1280, height: 800 }, userAgent: UA });
    await oldOnly.addInitScript((payload) => localStorage.setItem("bica.progress.v1", JSON.stringify(payload)), seed(A2_OLD));
    const ol = await oldOnly.newPage();
    await ol.goto(ORIGIN + "/ciple", { waitUntil: "domcontentloaded" });
    const olText = await ol.locator("body").innerText();
    const n25 = olText.includes("Locked until Level A2 is complete.") && !olText.includes("O talho");
    await ol.screenshot({ path: `${SHOTS}/ciple-old17-still-locked.png` });
    add(
      "N25",
      "A2 stays locked without the new lessons",
      n25 ? "PASS" : "FAIL",
      "The previous 17 A2 lessons no longer unlock /ciple; the lock stays and O talho stays hidden",
      `lock ${olText.includes("Locked until Level A2 is complete.")} talho ${olText.includes("O talho")}`,
      "screenshots/ciple-old17-still-locked.png",
    );
    await oldOnly.close();
    await fresh.close();

    const b1 = await browser.newContext({ viewport: { width: 375, height: 812 }, userAgent: UA });
    await b1.addInitScript((payload) => localStorage.setItem("bica.progress.v1", JSON.stringify(payload)), seed(B1_LESSONS));
    const bp = await b1.newPage();
    const berr = [];
    bp.on("pageerror", (e) => berr.push(String(e)));
    await bp.goto(ORIGIN + "/ciple/b1", { waitUntil: "domcontentloaded", timeout: 45000 });
    await bp.getByText("Reunião de moradores").waitFor({ timeout: 8000 });
    let btext = await bp.locator("body").innerText();
    const stripLabel = await bp.getByRole("timer").evaluate((el) => el.previousElementSibling?.textContent || "");
    const initial = ((await bp.getByRole("timer").textContent()) || "").trim();
    const idle = await bp.evaluate(() => [...document.querySelectorAll("[aria-live='polite']")].map((el) => el.textContent.trim()).filter(Boolean).join(" | "));
    await bp.getByRole("button", { name: "Start timer", exact: true }).click();
    const pause = bp.getByRole("button", { name: "Pause timer", exact: true });
    await pause.waitFor({ timeout: 8000 });
    const pressed = await pause.getAttribute("aria-pressed");
    const timerText = ((await bp.getByRole("timer").textContent()) || "").trim();
    await bp.getByRole("button", { name: "January 15 at 20:30" }).click();
    await bp.getByText("That's it.").waitFor({ timeout: 8000 });
    const ovU = await overflow(bp);
    await bp.screenshot({ path: `${SHOTS}/diple-unlocked-375.png` });
    const n19 =
      btext.toLowerCase().includes("reading · 1 / 4") &&
      btext.includes("Reunião de moradores") &&
      stripLabel.includes("Reading · 30 min") &&
      initial === "30:00" &&
      idle.includes("Optional. It never cuts you off.") &&
      pressed === null &&
      /^\d\d:\d\d$/.test(timerText.trim()) &&
      !ovU.overflow &&
      berr.length === 0;
    add(
      "N19",
      "DIPLE unlocked written set",
      n19 ? "PASS" : "FAIL",
      "Reunião de moradores, strip Reading · 30 min at 30:00, Start timer becomes Pause timer with no aria-pressed, idle status Optional. It never cuts you off. January 15 at 20:30 is That's it.",
      `label ${stripLabel.trim()} initial ${initial} idle ${idle} pressed ${pressed} timer ${timerText.trim()} overflow ${ovU.overflow}`,
      "screenshots/diple-unlocked-375.png",
    );

    await bp.goto(ORIGIN + "/practice", { waitUntil: "domcontentloaded" });
    let n24err = "";
    try {
      await bp.getByText(/DEPLE B1 practice · unlocked/i).waitFor({ timeout: 8000 });
    } catch (err) {
      n24err = String(err?.message || err);
    }
    const pUnlock = (await bp.evaluate(() => document.body.textContent || "")).toLowerCase();
    const around = pUnlock.slice(Math.max(0, pUnlock.indexOf("deple b1")), pUnlock.indexOf("deple b1") + 80);
    writeFileSync(`${ROOT}/evidence/N24.txt`, around);
    await bp.screenshot({ path: `${SHOTS}/practice-b1-unlocked-375.png` });
    const n24 = pUnlock.includes("deple b1 practice") && /deple b1 practice\s*·\s*unlocked/.test(pUnlock);
    add(
      "N24",
      "Practice DEPLE card unlocked",
      n24 ? "PASS" : "FAIL",
      "/practice shows DEPLE B1 practice · unlocked (eyebrow is CSS-uppercase)",
      `match ${n24}; snippet ${around}; wait ${n24err || "ok"}`,
      "screenshots/practice-b1-unlocked-375.png",
    );

    await bp.goto(ORIGIN + "/ciple/b1-listening", { waitUntil: "domcontentloaded" });
    await bp.getByText("Platform change").waitFor({ timeout: 8000 });
    await bp.getByText("Reading set instead").waitFor({ timeout: 3000 }).catch(() => {});
    let ltext = await bp.locator("body").innerText();
    const answers = [
      "Platform nine",
      "Visitors from abroad",
      "15:00",
      "ID document and proof of address",
      "A front with rain and strong wind",
      "Students and over-65s",
    ];
    const listenVoices = await bp.evaluate(() =>
      (window.speechSynthesis?.getVoices() || [])
        .filter((v) => v.lang.replace(/_/g, "-").toLowerCase() === "pt-pt")
        .map((v) => `${v.name} ${v.lang}`),
    );
    const listenVoiced = ltext.includes("Play twice") && !ltext.includes("Reading set instead");
    let listenOk = listenVoiced
      ? ltext.includes("Which platform does the Faro train leave from now?") &&
        !ltext.includes("No European Portuguese voice on this device")
      : ltext.includes("Reading set instead") &&
        ltext.includes("Which platform does the Faro train leave from now?") &&
        !ltext.includes("Play twice");
    for (const ans of answers) {
      await bp.getByRole("button", { name: ans, exact: true }).click();
      await bp.getByText("That's it.").waitFor({ timeout: 8000 });
      const nextName = ans === answers[answers.length - 1] ? "See results" : "Next item";
      await bp.getByRole("button", { name: nextName }).click();
    }
    await bp.getByText("Your result").waitFor({ timeout: 8000 });
    ltext = await bp.locator("body").innerText();
    const ovL = await overflow(bp);
    await bp.screenshot({ path: `${SHOTS}/diple-listening-result-375.png` });
    listenOk = listenOk && ltext.includes("6 / 6") && !ovL.overflow;
    add(
      "N20",
      "DIPLE listening 6/6",
      listenOk ? "PASS" : "FAIL",
      "Six answers and Your result 6 / 6, no overflow. No-voice browsers also show Reading set instead and no Play twice. A browser with a pt-PT voice shows the player instead of that note.",
      `voiced ${listenVoiced} (${listenVoices.join("; ") || "none"}) score ${ltext.includes("6 / 6")} overflow ${ovL.overflow}`,
      "screenshots/diple-listening-result-375.png",
    );

    const orals = [
      ["/speak/exame-b1-identificacao", ["Exame oral B1 — identificação", "Falam de você", "Prática, não é o exame oficial"]],
      ["/speak/exame-b1-simulacao", ["Exame oral B1 — simulação", "Diga lá", "o chefe", "Prática, não é o exame oficial"]],
      ["/speak/exame-b1-atualidade", ["Exame oral B1 — atualidade", "teletrabalho", "Prática, não é o exame oficial"]],
    ];
    let oralOk = true;
    const oralNotes = [];
    for (const [path, bits] of orals) {
      await bp.goto(ORIGIN + path, { waitUntil: "domcontentloaded" });
      const body = await bp.locator("body").innerText();
      const ok = bits.every((b) => body.includes(b));
      oralNotes.push(`${path} ${ok}`);
      if (!ok) oralOk = false;
    }
    await bp.screenshot({ path: `${SHOTS}/speak-exame-b1.png` });
    add("N22", "DIPLE oral scenes", oralOk ? "PASS" : "FAIL", "Three B1 oral scenes show their titles, você register, and the practice label", oralNotes.join("; "), "screenshots/speak-exame-b1.png");
    await b1.close();

    const voiced = await browser.newContext({ viewport: { width: 375, height: 812 }, userAgent: UA });
    await voiced.addInitScript(VOICE_MOCK);
    await voiced.addInitScript((payload) => localStorage.setItem("bica.progress.v1", JSON.stringify(payload)), seed(B1_LESSONS));
    const vp = await voiced.newPage();
    await vp.goto(ORIGIN + "/listen/radio-economia-b2", { waitUntil: "domcontentloaded" });
    await vp.waitForTimeout(1500);
    const mockErr = await vp.evaluate(() => window.__voiceMockError || "");
    if (mockErr) {
      add("N14", "New bulletin Ditado", "BLOCKED", "Play twice and Ditado; Bom dia. matches", mockErr, "");
      add("N21", "DIPLE playback", "BLOCKED", "Play the item twice toggles to Stop", mockErr, "");
    } else {
      let vtext = await vp.locator("body").innerText();
      const play = vp.getByRole("button", { name: "Play twice" }).first();
      const before = await play.getAttribute("aria-pressed");
      await play.click();
      const after = await play.getAttribute("aria-pressed");
      await vp.getByRole("button", { name: "Ditado: type what you hear" }).click();
      await vp.getByText(/Ditado · 1 \//).waitFor({ timeout: 8000 });
      await vp.locator("textarea, input").first().fill("Bom dia.");
      await vp.getByRole("button", { name: "Check" }).click();
      await vp.getByText("That's it.").waitFor({ timeout: 8000 });
      await vp.getByRole("button", { name: "Next sentence" }).click();
      await vp.locator("textarea, input").first().fill("nao");
      await vp.getByRole("button", { name: "Check" }).click();
      await vp.getByText("Not quite.").waitFor({ timeout: 8000 });
      const ovD = await overflow(vp);
      await vp.screenshot({ path: `${SHOTS}/ditado-economia-375.png` });
      const n14 = vtext.includes("Ditado: type what you hear") && after === "true" && !ovD.overflow;
      add(
        "N14",
        "New bulletin Ditado",
        n14 ? "PASS" : "FAIL",
        "Play twice toggles; Bom dia. is That's it.; nao is Not quite.",
        `aria before ${before} after ${after}; overflow ${ovD.overflow}`,
        "screenshots/ditado-economia-375.png",
      );

      await vp.goto(ORIGIN + "/ciple/b1-listening", { waitUntil: "domcontentloaded" });
      await vp.getByText("Platform change").waitFor();
      const btn = vp.getByRole("button", { name: "Play the item twice" });
      await btn.click();
      const stop = vp.getByRole("button", { name: "Stop" });
      await stop.waitFor({ timeout: 4000 });
      const pressed2 = await stop.getAttribute("aria-pressed");
      const fallback = (await vp.locator("body").innerText()).includes("Reading set instead");
      await vp.screenshot({ path: `${SHOTS}/diple-listening-play-375.png` });
      add(
        "N21",
        "DIPLE playback",
        pressed2 === "true" && !fallback ? "PASS" : "FAIL",
        "Play the item twice becomes Stop with aria-pressed true, and the reading fallback stays hidden",
        `pressed ${pressed2}; readingFallback ${fallback}`,
        "screenshots/diple-listening-play-375.png",
      );
    }
    await voiced.close();

    const sw = await browser.newContext({ viewport: { width: 1280, height: 800 }, userAgent: UA });
    const swp = await sw.newPage();
    await swp.goto(ORIGIN + "/", { waitUntil: "domcontentloaded" });
    await swp.waitForTimeout(1500);
    const offlineTargets = [
      ["N26a", "/ciple/b1", "DEPLE B1 practice", "offline-diple-b1.png"],
      ["N26b", "/listen/radio-economia-b2", "A inflação desce um pouco", "offline-radio-economia.png"],
      ["N26c", "/scene/service-empadronamento", "O atestado de residência", "offline-empadronamento.png"],
    ];
    for (const [id, path, needle, file] of offlineTargets) {
      await swp.goto(ORIGIN + path, { waitUntil: "domcontentloaded" });
      await swp.waitForTimeout(800);
      await sw.setOffline(true);
      let body = "";
      let err = "";
      try {
        await swp.reload({ waitUntil: "domcontentloaded", timeout: 20000 });
        await swp.waitForTimeout(600);
        body = await swp.locator("body").innerText();
      } catch (e) {
        err = String(e.message || e);
      }
      await swp.screenshot({ path: `${SHOTS}/${file}` });
      await sw.setOffline(false);
      add(id, `Offline ${path}`, body.includes(needle) && !err ? "PASS" : "FAIL", `Offline reload shows ${needle}`, err || body.slice(0, 180).replace(/\n/g, " | "), `screenshots/${file}`);
    }
    await sw.close();
  } finally {
    await browser.close();
  }
}

try {
  await apiCases();
  await uiCases();
} catch (err) {
  add("N99", "Delta suite aborted", "FAIL", "The PR-focused run finishes every case", String(err?.stack || err), "");
  console.error(err);
} finally {
  writeFileSync(`${ROOT}/evidence/delta-results.json`, JSON.stringify(results, null, 2));
  const failed = results.filter((r) => r.status === "FAIL");
  console.log(`delta pass=${results.filter((r) => r.status === "PASS").length} fail=${failed.length} blocked=${results.filter((r) => r.status === "BLOCKED").length}`);
  if (failed.length) process.exitCode = 1;
}
