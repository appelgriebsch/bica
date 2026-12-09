/**
 * PR #306 (issue #222) against staging, with a stubbed SpeechRecognition.
 * Expectations are in test-run/test-plan.md (S01–S07). Application code is not modified.
 */
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { ORIGIN, ROOT, UA } from "./lib.mjs";

const { chromium } = createRequire(import.meta.url)("/agent/repos/bica/node_modules/playwright/index.js");
const SHOTS = `${ROOT}/screenshots`;
mkdirSync(SHOTS, { recursive: true });
mkdirSync(`${ROOT}/evidence`, { recursive: true });

const NOTE = "No on-device European Portuguese speech recognition on this device. Typing still works.";
const YOU = "Spoken answers are recognised on this device only — no audio is ever uploaded.";
const results = [];
const network = [];

function add(id, title, status, expected, actual, evidence) {
  results.push({ id, title, type: "PR-focused", status, expected, actual, evidence });
  console.log(`${status} ${id} ${title}`);
}

function isSpeechUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  const host = parsed.hostname;
  if (host === "speech.googleapis.com" || host === "speech.google.com" || host.includes("webspeech")) return true;
  if (parsed.pathname.includes("/speech-api")) return true;
  return false;
}

function speechScript({ absent = false, withLocal = true, status = "available" } = {}) {
  return `(() => {
    const recs = [];
    const availableCalls = [];
    const installCalls = [];
    const started = [];
    window.__speechLog = { recs, availableCalls, installCalls, started, defineErrors: [] };
    const define = (name, value) => {
      try {
        Object.defineProperty(window, name, { configurable: true, writable: true, value });
      } catch (err) {
        window.__speechLog.defineErrors.push(name + ": " + err);
      }
    };
    if (${absent ? "true" : "false"}) {
      define("SpeechRecognition", undefined);
      define("webkitSpeechRecognition", undefined);
      return;
    }
    function Fake() {
      if (${withLocal ? "true" : "false"}) this.processLocally = false;
      this.lang = "";
      this.continuous = false;
      this.interimResults = false;
      this.maxAlternatives = 1;
      this.onresult = null;
      this.onerror = null;
      this.onend = null;
      recs.push(this);
    }
    Fake.prototype.start = function () {
      started.push({ processLocally: this.processLocally, lang: this.lang, hasProp: Object.prototype.hasOwnProperty.call(this, "processLocally") });
    };
    Fake.prototype.stop = function () { if (this.onend) this.onend(); };
    Fake.prototype.abort = function () { if (this.onend) this.onend(); };
    Fake.available = async function (opts) { availableCalls.push(opts); return ${JSON.stringify(status)}; };
    Fake.install = async function (opts) { installCalls.push(opts); return "available"; };
    define("SpeechRecognition", Fake);
    define("webkitSpeechRecognition", undefined);
  })();`;
}

async function openScene(browser, script, shotName) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: UA });
  if (script) await context.addInitScript(script);
  const page = await context.newPage();
  const errors = [];
  const urls = [];
  page.on("pageerror", (err) => errors.push(String(err.message || err)));
  page.on("request", (req) => {
    urls.push(req.url());
    network.push({ shot: shotName, url: req.url() });
  });
  await page.goto(ORIGIN + "/speak/exame-identificacao", { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.locator("#line").waitFor({ timeout: 20000 });
  await page.waitForTimeout(400);
  return { context, page, errors, urls };
}

async function main() {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  try {
    async function runAvailable(id, title, status, expected) {
      const { context, page, errors, urls } = await openScene(browser, speechScript({ status, withLocal: true }), id);
      const mic = page.getByRole("button", { name: "Speak your line in Portuguese" });
      const micCount = await mic.count();
      if (micCount) await mic.click();
      await page.waitForTimeout(300);
      const log = await page.evaluate(() => window.__speechLog);
      const text = await page.evaluate(() => document.body.innerText);
      await page.screenshot({ path: `${SHOTS}/${id.toLowerCase()}.png` });
      const speechUrls = urls.filter(isSpeechUrl);
      const started = log?.started || [];
      const ok =
        micCount === 1 &&
        started.length === 1 &&
        started[0].processLocally === true &&
        started[0].lang === "pt-PT" &&
        started.every((s) => s.processLocally === true) &&
        speechUrls.length === 0 &&
        errors.length === 0 &&
        text.includes("Write in Portuguese") || text.includes("A ouvir");
      const pass = micCount === 1 && started.length === 1 && started[0].processLocally === true && started[0].lang === "pt-PT" && speechUrls.length === 0 && errors.length === 0;
      add(id, title, pass ? "PASS" : "FAIL", expected, JSON.stringify({ micCount, started, availableCalls: log?.availableCalls || [], installCalls: log?.installCalls || [], speechUrls, errors, defineErrors: log?.defineErrors || [] }), `screenshots/${id.toLowerCase()}.png`);
      await context.close();
      return { log, speechUrls, errors };
    }

    await runAvailable(
      "S01",
      "On-device available: recognition starts with processLocally true",
      "available",
      "Session starts with processLocally true and lang pt-PT. No network speech service.",
    );
    await runAvailable(
      "S02",
      "On-device install path still starts with processLocally true",
      "downloadable",
      "Session starts with processLocally true. No session with processLocally false. No network speech service.",
    );

    async function unavailable(id, title, script, expected, tap = false) {
      const { context, page, errors, urls } = await openScene(browser, script, id);
      const mic = page.getByRole("button", { name: "Speak your line in Portuguese" });
      const before = await mic.count();
      if (tap && before) await mic.click();
      if (tap) await page.waitForTimeout(400);
      const micCount = await mic.count();
      const note = await page.getByText(NOTE).count();
      await page.locator("#line").fill("Olá, eu escrevo.");
      const value = await page.locator("#line").inputValue();
      const send = await page.getByRole("button", { name: "Send" }).count();
      const log = await page.evaluate(() => window.__speechLog || null);
      const speechUrls = urls.filter(isSpeechUrl);
      await page.screenshot({ path: `${SHOTS}/${id.toLowerCase()}.png` });
      const started = log?.started?.length || 0;
      const pass = micCount === 0 && note === 1 && started === 0 && value === "Olá, eu escrevo." && send >= 1 && speechUrls.length === 0 && errors.length === 0;
      add(id, title, pass ? "PASS" : "FAIL", expected, JSON.stringify({ before, micCount, note, started, value, send, speechUrls, errors, defineErrors: log?.defineErrors || [], availableCalls: log?.availableCalls || [], startedDetail: log?.started || [] }), `screenshots/${id.toLowerCase()}.png`);
      await context.close();
    }

    await unavailable(
      "S03",
      "On-device API missing: no cloud fallback",
      speechScript({ withLocal: false, status: "available" }),
      "Mic hidden, the on-device note is shown, start() is not called, typing works, no speech network.",
      true,
    );
    await unavailable(
      "S04",
      "available() reports unavailable",
      speechScript({ withLocal: true, status: "unavailable" }),
      "Mic hidden, the on-device note is shown, start() is not called, typing works, no speech network.",
      true,
    );
    await unavailable(
      "S05",
      "SpeechRecognition absent, as in Firefox",
      speechScript({ absent: true }),
      "Mic hidden, the on-device note is shown, typing works, no throw, no speech network.",
    );

    const speechHits = network.filter((row) => isSpeechUrl(row.url));
    add(
      "S06",
      "No network speech service across the speech cases",
      speechHits.length === 0 ? "PASS" : "FAIL",
      "No request in S01–S05 is a network speech service.",
      JSON.stringify({ hits: speechHits, requests: network.length }),
      "evidence/S06.json",
    );
    writeFileSync(`${ROOT}/evidence/S06.json`, JSON.stringify({ hits: speechHits, sample: network.slice(0, 40) }, null, 2));

    const you = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: UA });
    const page = await you.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(String(err.message || err)));
    await page.goto(ORIGIN + "/me", { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.getByRole("heading", { name: "You", exact: true }).waitFor({ timeout: 15000 });
    const text = await page.evaluate(() => document.body.innerText);
    await page.screenshot({ path: `${SHOTS}/s07-me.png` });
    const pass = text.includes(YOU) && errors.length === 0;
    add(
      "S07",
      "You page states the on-device rule",
      pass ? "PASS" : "FAIL",
      YOU,
      JSON.stringify({ found: text.includes(YOU), errors, snippet: text.slice(0, 500) }),
      "screenshots/s07-me.png",
    );
    await you.close();
  } finally {
    await browser.close();
  }
}

try {
  await main();
} catch (err) {
  add("S99", "PR #306 harness aborted", "FAIL", "The speech harness finishes", String(err?.stack || err), "");
} finally {
  writeFileSync(`${ROOT}/evidence/pr306-results.json`, JSON.stringify(results, null, 2));
  if (results.some((r) => r.status === "FAIL")) process.exitCode = 1;
}
