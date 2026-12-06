/**
 * Rerun of cases whose first execution was a locator, voice-timing, or chunk-scan defect.
 * N15 is not rerun: the transcript contained tivermobília.
 */
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { ORIGIN, ROOT, UA, request, textOf } from "./lib.mjs";

const { chromium } = createRequire(import.meta.url)("/agent/repos/bica/node_modules/playwright/index.js");
const SHOTS = `${ROOT}/screenshots`;
const out = [];
function add(id, status, actual, evidence) {
  out.push({ id, status, actual, evidence });
  console.log(status, id, actual.slice(0, 220));
}

const B1 = [
  "b1-historia", "b1-noticias", "b1-radio", "b1-livro", "b1-subjuntivo",
  "b1-trabalho-serio", "b1-bula", "b1-predio", "b1-ambiente",
];
function seed(ids) {
  const completed = {};
  for (const id of ids) completed[id] = { quizScore: 1, quizTotal: 1, xp: 10, completedAt: "2026-12-06T09:00:00.000Z" };
  return { state: { completed, xp: 10, streak: 1, lastStudyDate: "2026-12-06", floor: "A1", floorUpdatedAt: null, cards: {}, savedWords: {}, weeklyGoal: null }, version: 0 };
}
const NO_VOICE = () => {
  const fake = {
    getVoices: () => [],
    speak() {},
    cancel() {},
    pause() {},
    resume() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() { return true; },
    pending: false, speaking: false, paused: false,
  };
  Object.defineProperty(window, "speechSynthesis", { configurable: true, get: () => fake });
};
const HOLD_VOICE = () => {
  const voice = { lang: "pt-PT", localService: true, name: "TestPT", voiceURI: "test-pt", default: true };
  const fake = {
    getVoices: () => [voice],
    speak(u) { window.__heldUtterance = u; },
    cancel() {}, pause() {}, resume() {},
    addEventListener() {}, removeEventListener() {},
    dispatchEvent() { return true; },
    pending: false, speaking: false, paused: false,
  };
  Object.defineProperty(window, "speechSynthesis", { configurable: true, get: () => fake });
};

const written = await request("/ciple");
const listening = await request("/ciple/listening");
const vis = (html) => html.replace(/<!--[\s\S]*?-->/g, "");
const wb = vis(textOf(written));
const lb = vis(textOf(listening));
const p43a = written.status === 200 && wb.includes("CIPLE A2 practice") && wb.includes("Locked until Level A2 is complete.") && !wb.includes("CIPLE A2 listening practice");
const p43b = listening.status === 200 && lb.includes("CIPLE A2 listening practice") && lb.includes("Prática, não é o exame oficial") && lb.includes("Locked until Level A2 is complete.") && !lb.includes("CIPLE A2 practice");
writeFileSync(`${ROOT}/evidence/P43-rerun.json`, JSON.stringify({
  rawLock: textOf(written).includes("Locked until Level A2 is complete."),
  visibleLock: wb.includes("Locked until Level A2 is complete."),
  p43a, p43b,
}, null, 2));
add("P43a", p43a ? "PASS" : "FAIL", `visible lock ${wb.includes("Locked until Level A2 is complete.")}; raw had HTML comments between Level and A2`, "evidence/P43-rerun.json");
add("P43b", p43b ? "PASS" : "FAIL", `visible lock ${lb.includes("Locked until Level A2 is complete.")}`, "evidence/P43-rerun.json");

const pages = ["/", "/me", "/practice", "/ciple/b1"];
const blobs = [];
const seen = new Set();
for (const path of pages) {
  const res = await request(path);
  const html = textOf(res);
  blobs.push(html);
  for (const m of html.matchAll(/\/assets\/[^"']+\.js/g)) {
    if (seen.has(m[0])) continue;
    seen.add(m[0]);
    const js = await request(m[0]);
    if (js.status === 200) blobs.push(textOf(js));
  }
}
const joined = blobs.join("\n");
const needles = ["service-empadronamento", "radio-economia-b2", "diple-b1", "This week", "Personal goal"];
const missing = needles.filter((n) => !joined.includes(n));
writeFileSync(`${ROOT}/evidence/N27-rerun.json`, JSON.stringify({ chunks: seen.size, missing }, null, 2));
add("N27", missing.length === 0 ? "PASS" : "FAIL", `chunks ${seen.size}; missing ${missing.join(", ") || "none"}`, "evidence/N27-rerun.json");

const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
try {
  const probe = await browser.newContext({ userAgent: UA });
  const pp = await probe.newPage();
  await pp.goto(ORIGIN + "/listen/radio-tempo-a2", { waitUntil: "domcontentloaded" });
  await pp.waitForTimeout(1800);
  const voices = await pp.evaluate(() => (window.speechSynthesis?.getVoices?.() || []).map((v) => ({ lang: v.lang, local: v.localService, name: v.name })));
  writeFileSync(`${ROOT}/evidence/voices.json`, JSON.stringify(voices, null, 2));
  add("V0", "PASS", `voices ${voices.length}; pt-PT ${voices.filter((v) => v.lang.toLowerCase() === "pt-pt").length}`, "evidence/voices.json");
  await probe.close();

  const quiet = await browser.newContext({ viewport: { width: 375, height: 812 }, userAgent: UA });
  await quiet.addInitScript(NO_VOICE);
  const qp = await quiet.newPage();
  await qp.goto(ORIGIN + "/listen/radio-economia-b2", { waitUntil: "domcontentloaded" });
  await qp.waitForTimeout(1800);
  const qtext = await qp.locator("body").innerText();
  const ov = await qp.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  await qp.screenshot({ path: `${SHOTS}/radio-economia-forced-novoice-375.png` });
  const n13 = qtext.includes("A inflação desce um pouco") && qtext.includes("No European Portuguese voice") && qtext.includes("Show transcript") && qtext.includes("Start the quiz") && !qtext.includes("Ditado: type what you hear") && !qtext.includes("Play twice") && !ov;
  add("N13", n13 ? "PASS" : "FAIL", `note ${qtext.includes("No European Portuguese voice")} ditado ${qtext.includes("Ditado:")} play ${qtext.includes("Play twice")} overflow ${ov}. First unstubbed run showed controls because a pt-PT voice had appeared.`, "screenshots/radio-economia-forced-novoice-375.png");
  await quiet.close();

  const fresh = await browser.newContext({ viewport: { width: 1280, height: 800 }, userAgent: UA });
  const fp = await fresh.newPage();
  await fp.goto(ORIGIN + "/practice", { waitUntil: "domcontentloaded" });
  await fp.getByText("Cenas de serviço").waitFor();
  const practice = (await fp.locator("body").innerText()).toLowerCase();
  const n23 = practice.includes("diple b1 practice") && practice.includes("locked until b1") && practice.includes("100 minutes");
  add("N23", n23 ? "PASS" : "FAIL", `case-insensitive diple ${practice.includes("diple b1 practice")} lock ${practice.includes("locked until b1")}`, "screenshots/practice-diple-locked-desktop.png");

  async function nav(width) {
    await fp.setViewportSize({ width, height: width < 400 ? 812 : 800 });
    const docs = [];
    const onReq = (req) => {
      if (req.resourceType() === "document" && req.url().includes("/ciple/b1-listening")) docs.push(req.url());
    };
    fp.on("request", onReq);
    await fp.goto(ORIGIN + "/ciple/b1-listening", { waitUntil: "domcontentloaded" });
    await fp.getByRole("heading", { name: "DIPLE B1 listening practice" }).waitFor();
    docs.length = 0;
    await fp.goto(ORIGIN + "/ciple/b1", { waitUntil: "domcontentloaded" });
    await fp.getByRole("link", { name: "Listening practice set" }).click();
    await fp.getByRole("heading", { name: "DIPLE B1 listening practice" }).waitFor();
    const clientDocs = docs.slice();
    const clientUrl = fp.url();
    await fp.reload({ waitUntil: "domcontentloaded" });
    await fp.getByRole("heading", { name: "DIPLE B1 listening practice" }).waitFor();
    await fp.goBack({ waitUntil: "domcontentloaded" });
    await fp.getByRole("heading", { name: "DIPLE B1 practice" }).waitFor();
    const backUrl = new URL(fp.url()).pathname;
    const backBody = await fp.locator("body").innerText();
    await fp.goForward({ waitUntil: "domcontentloaded" });
    await fp.getByRole("heading", { name: "DIPLE B1 listening practice" }).waitFor();
    fp.off("request", onReq);
    return {
      width,
      clientDocs: clientDocs.length,
      clientUrl,
      backUrl,
      backOk: backUrl === "/ciple/b1" && backBody.includes("DIPLE B1 practice") && !backBody.includes("Platform change"),
      fwd: fp.url().includes("/ciple/b1-listening"),
    };
  }
  const n375 = await nav(375);
  const n1280 = await nav(1280);
  const n18 = n375.clientDocs === 0 && n375.backOk && n375.fwd && n1280.clientDocs === 0 && n1280.backOk && n1280.fwd;
  writeFileSync(`${ROOT}/evidence/N18-rerun.json`, JSON.stringify({ n375, n1280 }, null, 2));
  await fp.screenshot({ path: `${SHOTS}/diple-nav-rerun-375.png` });
  add("N18", n18 ? "PASS" : "FAIL", JSON.stringify({ n375, n1280 }), "evidence/N18-rerun.json");
  await fresh.close();

  const b1 = await browser.newContext({ viewport: { width: 375, height: 812 }, userAgent: UA });
  await b1.addInitScript((payload) => localStorage.setItem("bica.progress.v1", JSON.stringify(payload)), seed(B1));
  const bp = await b1.newPage();
  const berr = [];
  bp.on("pageerror", (e) => berr.push(String(e.message || e)));
  await bp.goto(ORIGIN + "/ciple/b1", { waitUntil: "domcontentloaded" });
  await bp.getByText("Reunião de moradores").waitFor();
  const before = await bp.locator("body").innerText();
  await bp.getByRole("button", { name: /100 min timer/ }).click();
  const timer = bp.getByRole("button", { name: /^\d{2}:\d{2}$/ });
  const pressed = await timer.getAttribute("aria-pressed");
  const timerText = (await timer.innerText()).trim();
  await bp.getByRole("button", { name: "January 15 at 20:30", exact: true }).click();
  await bp.getByText("That's it.").waitFor();
  const ovU = await bp.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  await bp.screenshot({ path: `${SHOTS}/diple-unlocked-375.png` });
  const n19 = before.includes("Reading · 1 / 4") && pressed === "true" && /^\d{2}:\d{2}$/.test(timerText) && !ovU && berr.length === 0;
  add("N19", n19 ? "PASS" : "FAIL", `pressed ${pressed} timer ${timerText} overflow ${ovU} errors ${berr.length}`, "screenshots/diple-unlocked-375.png");

  await bp.goto(ORIGIN + "/practice", { waitUntil: "domcontentloaded" });
  const pun = (await bp.locator("body").innerText()).toLowerCase();
  add("N24", pun.includes("diple b1 practice") && pun.includes("unlocked") ? "PASS" : "FAIL", `unlocked ${pun.includes("unlocked")}`, "");

  await bp.goto(ORIGIN + "/ciple/b1-listening", { waitUntil: "domcontentloaded" });
  await bp.getByText("Platform change").waitFor();
  let ltext = await bp.locator("body").innerText();
  const startOk = ltext.includes("Reading set instead") && !ltext.includes("Play twice");
  for (const [ans, last] of [
    ["Platform nine", false],
    ["Visitors from abroad", false],
    ["15:00", false],
    ["ID document and proof of address", false],
    ["A front with rain and strong wind", false],
    ["Students and over-65s", true],
  ]) {
    await bp.getByRole("button", { name: ans, exact: true }).click();
    await bp.getByText("That's it.").waitFor();
    await bp.getByRole("button", { name: last ? "See results" : "Next item" }).click();
  }
  await bp.getByText("Your result").waitFor();
  ltext = await bp.locator("body").innerText();
  await bp.screenshot({ path: `${SHOTS}/diple-listening-result-375.png` });
  add("N20", startOk && ltext.includes("6 / 6") ? "PASS" : "FAIL", `start ${startOk} score ${ltext.includes("6 / 6")}`, "screenshots/diple-listening-result-375.png");

  const orals = [
    ["/speak/exame-b1-identificacao", ["Exame oral B1 — identificação", "Falam de você", "Prática, não é o exame oficial"]],
    ["/speak/exame-b1-simulacao", ["Exame oral B1 — simulação", "Em que posso ajudar"]],
    ["/speak/exame-b1-atualidade", ["Exame oral B1 — atualidade", "trabalho remoto"]],
  ];
  let oralOk = true;
  const notes = [];
  for (const [path, bits] of orals) {
    await bp.goto(ORIGIN + path, { waitUntil: "domcontentloaded" });
    const body = await bp.locator("body").innerText();
    const ok = bits.every((b) => body.includes(b));
    notes.push(`${path} ${ok}`);
    if (!ok) oralOk = false;
  }
  await bp.screenshot({ path: `${SHOTS}/speak-exame-b1.png` });
  add("N22", oralOk ? "PASS" : "FAIL", notes.join("; "), "screenshots/speak-exame-b1.png");
  await b1.close();

  const voiced = await browser.newContext({ viewport: { width: 375, height: 812 }, userAgent: UA });
  await voiced.addInitScript(HOLD_VOICE);
  await voiced.addInitScript((payload) => localStorage.setItem("bica.progress.v1", JSON.stringify(payload)), seed(B1));
  const vp = await voiced.newPage();
  await vp.goto(ORIGIN + "/listen/radio-economia-b2", { waitUntil: "domcontentloaded" });
  await vp.waitForTimeout(1200);
  await vp.getByRole("button", { name: "Play twice" }).click();
  const after = await vp.getByRole("button", { name: "Play twice" }).getAttribute("aria-pressed");
  await vp.getByRole("button", { name: "Ditado: type what you hear" }).click();
  await vp.getByText(/Ditado · 1 \//).waitFor();
  await vp.locator("#ditado-answer").fill("Bom dia.");
  await vp.getByRole("button", { name: "Check" }).click();
  await vp.getByText("That's it.").waitFor();
  await vp.getByRole("button", { name: "Next sentence" }).click();
  await vp.locator("#ditado-answer").fill("nao");
  await vp.getByRole("button", { name: "Check" }).click();
  await vp.getByText("Not quite.").waitFor();
  await vp.screenshot({ path: `${SHOTS}/ditado-economia-375.png` });
  add("N14", after === "true" ? "PASS" : "FAIL", `aria-pressed ${after}`, "screenshots/ditado-economia-375.png");

  await vp.goto(ORIGIN + "/ciple/b1-listening", { waitUntil: "domcontentloaded" });
  await vp.getByText("Platform change").waitFor();
  await vp.getByRole("button", { name: "Play the item twice" }).click();
  const stop = vp.getByRole("button", { name: "Stop" });
  await stop.waitFor();
  const pressed2 = await stop.getAttribute("aria-pressed");
  const fallback = (await vp.locator("body").innerText()).includes("Reading set instead");
  await vp.screenshot({ path: `${SHOTS}/diple-listening-play-375.png` });
  add("N21", pressed2 === "true" && !fallback ? "PASS" : "FAIL", `pressed ${pressed2} fallback ${fallback}`, "screenshots/diple-listening-play-375.png");
  await voiced.close();

  const sw = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: UA });
  const swp = await sw.newPage();
  await swp.goto(ORIGIN + "/", { waitUntil: "domcontentloaded" });
  await swp.waitForTimeout(1200);
  for (const [id, path, needle, file] of [
    ["N26a", "/ciple/b1", "DIPLE B1 practice", "offline-diple-b1.png"],
    ["N26b", "/listen/radio-economia-b2", "A inflação desce um pouco", "offline-radio-economia.png"],
    ["N26c", "/scene/service-empadronamento", "O empadronamento", "offline-empadronamento.png"],
  ]) {
    await swp.goto(ORIGIN + path, { waitUntil: "domcontentloaded" });
    await swp.waitForTimeout(700);
    await sw.setOffline(true);
    let body = "";
    let err = "";
    try {
      await swp.reload({ waitUntil: "domcontentloaded", timeout: 20000 });
      body = await swp.locator("body").innerText();
    } catch (e) {
      err = String(e.message || e);
    }
    await swp.screenshot({ path: `${SHOTS}/${file}` });
    await sw.setOffline(false);
    add(id, body.includes(needle) && !err ? "PASS" : "FAIL", err || body.slice(0, 140).replace(/\n/g, " | "), `screenshots/${file}`);
  }
  await sw.close();
} catch (err) {
  add("RERUN", "FAIL", String(err.stack || err), "");
  console.error(err);
} finally {
  await browser.close();
  writeFileSync(`${ROOT}/evidence/rerun-delta.json`, JSON.stringify(out, null, 2));
  const failed = out.filter((r) => r.status === "FAIL");
  console.log(`rerun fail=${failed.length}`);
  if (failed.length) process.exitCode = 1;
}
