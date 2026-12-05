/** One rerun of P44 (375 + desktop) and P46, with document snippets and page errors. */
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { ORIGIN, ROOT, UA } from "./lib.mjs";

const { chromium } = createRequire(import.meta.url)("/agent/repos/bica/node_modules/playwright/index.js");

const A2 = [
  "a2-tempo", "a2-ontem", "a2-gosto", "a2-trabalho", "a2-tempos-livres", "a2-amigos",
  "a2-planos", "a2-farmacia", "a2-saude", "a2-compras", "a2-hotel", "a2-telefone",
  "a2-ctt-banco", "a2-casa", "a2-papeis", "a2-escola", "a2-comboio-carro",
];

function seed() {
  const completed = {};
  for (const id of A2) completed[id] = { quizScore: 1, quizTotal: 1, xp: 10, completedAt: "2026-12-05T12:00:00.000Z" };
  return { state: { completed, xp: 10, streak: 1, lastStudyDate: "2026-12-05", floor: "A1", floorUpdatedAt: null, cards: {}, savedWords: {} }, version: 0 };
}

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

const p44 = [];
const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, userAgent: UA });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (err) => errors.push(String(err?.message || err)));
page.on("response", async (res) => {
  const req = res.request();
  if (req.resourceType() !== "document") return;
  let snippet = "";
  try {
    const t = await res.text();
    snippet = t.slice(0, 180).replace(/\s+/g, " ");
  } catch (err) {
    snippet = `unreadable ${err.message}`;
  }
  p44.push({
    url: res.url(),
    status: res.status(),
    ms: null,
    hasListening: snippet.includes("CIPLE A2 listening practice") || (await res.request().url(), snippet.includes("listening practice")),
    hasShellMarker: snippet.includes("Portuguese in sips"),
    snippet,
  });
});

async function step(name, fn) {
  const before = errors.length;
  const t0 = Date.now();
  await fn();
  p44.push({ step: name, ms: Date.now() - t0, url: page.url(), newErrors: errors.slice(before) });
}

await step("direct-375", async () => {
  await page.goto(ORIGIN + "/ciple/listening", { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.getByRole("heading", { name: "CIPLE A2 listening practice" }).waitFor({ timeout: 8000 });
});
await step("written", async () => {
  await page.goto(ORIGIN + "/ciple", { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.getByRole("heading", { name: "CIPLE A2 practice" }).waitFor({ timeout: 8000 });
});
await step("client", async () => {
  await page.getByRole("link", { name: "Listening practice set" }).click();
  await page.getByRole("heading", { name: "CIPLE A2 listening practice" }).waitFor({ timeout: 8000 });
});
await step("reload", async () => {
  await page.reload({ waitUntil: "domcontentloaded", timeout: 45000 });
  await page.getByRole("heading", { name: "CIPLE A2 listening practice" }).waitFor({ timeout: 8000 });
});
await step("back", async () => {
  await page.goBack({ waitUntil: "commit", timeout: 10000 });
  await page.getByRole("heading", { name: "CIPLE A2 practice" }).waitFor({ timeout: 8000 });
});
await step("forward", async () => {
  await page.goForward({ waitUntil: "commit", timeout: 10000 });
  await page.getByRole("heading", { name: "CIPLE A2 listening practice" }).waitFor({ timeout: 8000 });
});
await page.setViewportSize({ width: 1280, height: 800 });
await step("direct-desktop", async () => {
  await page.goto(ORIGIN + "/ciple/listening", { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.getByRole("heading", { name: "CIPLE A2 listening practice" }).waitFor({ timeout: 8000 });
});
await page.screenshot({ path: `${ROOT}/screenshots/p44-rerun-desktop.png` });
writeFileSync(`${ROOT}/evidence/P44-rerun.json`, JSON.stringify({ errors, p44 }, null, 2));
await ctx.close();

const voiceCtx = await browser.newContext({ viewport: { width: 1280, height: 800 }, userAgent: UA });
await voiceCtx.addInitScript((payload) => localStorage.setItem("bica.progress.v1", JSON.stringify(payload)), seed());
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
const vp = await voiceCtx.newPage();
const vErr = [];
vp.on("pageerror", (e) => vErr.push(String(e)));
let p46 = {};
try {
  await vp.goto(ORIGIN + "/ciple/listening", { waitUntil: "domcontentloaded", timeout: 45000 });
  const twice = vp.getByRole("button", { name: "Play the item twice" });
  await twice.waitFor({ timeout: 8000 });
  const label = await twice.getAttribute("aria-label");
  const visible = await twice.innerText();
  const reading = (await vp.locator("body").innerText()).includes("Reading set instead");
  await twice.click();
  const stop = vp.getByRole("button", { name: "Stop" });
  await stop.waitFor({ timeout: 8000 });
  const pressed = await stop.getAttribute("aria-pressed");
  await vp.setViewportSize({ width: 375, height: 812 });
  const ov = await vp.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
  await vp.screenshot({ path: `${ROOT}/screenshots/ciple-listening-play-375.png` });
  await vp.setViewportSize({ width: 1280, height: 800 });
  await vp.screenshot({ path: `${ROOT}/screenshots/ciple-listening-play-desktop.png` });
  p46 = { pass: label === "Play the item twice" && pressed === "true" && !reading && ov.scrollWidth <= ov.clientWidth + 1 && vErr.length === 0, label, visible, pressed, reading, ov, vErr };
} catch (err) {
  p46 = { pass: false, error: String(err?.message || err), vErr };
  await vp.screenshot({ path: `${ROOT}/screenshots/ciple-listening-play-fail.png` }).catch(() => {});
}
writeFileSync(`${ROOT}/evidence/P46-rerun.json`, JSON.stringify(p46, null, 2));
await browser.close();
console.log("P44 errors", errors.length);
console.log("P46", JSON.stringify(p46));
