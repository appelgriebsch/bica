/**
 * #222 AC2 verification (staging/main 767b26e, after #306): on-device pt-PT
 * unavailable must hide the mic before any tap. These tests describe that
 * pre-check. They do not change production code.
 *
 * Today `getSpeechInputSupport()` is "supported" whenever a constructor
 * exists, and `SpeechRecognition.available()` / `install()` are never called.
 * Every test that fails because of that is `{ todo: true }` — remove the flag
 * when the fix for #222 AC2 lands. The `processLocally = false` guard passes
 * today and stays a real test.
 *
 * `startSpeechInput` is awaited through `Promise.resolve` so a fix may make
 * it async (it has to wait for `available()` / `install()`).
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { dirname, join } from "node:path";
import { after, beforeEach, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tmp = mkdtempSync(join(root, ".speech-availability-test-"));
const src = readFileSync(join(root, "src/lib/speech-input.ts"), "utf8");
const out = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
writeFileSync(join(tmp, "speech-input.mjs"), out);
const si = await import(pathToFileURL(join(tmp, "speech-input.mjs")).href);

const NOTE =
  "No on-device European Portuguese speech recognition on this device. Typing still works.";
const GENERIC_TOAST = "Couldn't hear that. Try again, or type your line.";
const AVAILABLE_ARGS = { langs: ["pt-PT"], processLocally: true };
const INSTALL_ARGS = { langs: ["pt-PT"] };

// Remove `{ todo: true }` from a test when the fix for #222 AC2 lands.
const pendingAc2 = { todo: true };

function expectClean(problems) {
  assert.equal(problems.length, 0, problems.join("\n"));
}

// ------------------------------------------------------------- mock browser
// Local copy of scripts/speech-input.test.mjs MockRecognition, plus the static
// Web Speech API surface AC2 needs: available() and install().

class MockRecognition {
  static instances = [];
  static availableCalls = [];
  static installCalls = [];
  static events = [];
  static availableResult = "available";
  static installResult = true;

  static available(options) {
    MockRecognition.availableCalls.push(options);
    MockRecognition.events.push("available");
    return Promise.resolve(MockRecognition.availableResult);
  }

  static install(options) {
    MockRecognition.installCalls.push(options);
    MockRecognition.events.push("install");
    return Promise.resolve(MockRecognition.installResult);
  }

  constructor() {
    this.lang = "";
    this.continuous = true;
    this.interimResults = false;
    this.maxAlternatives = 0;
    this.processLocally = false; // browsers default to false; #222 forces true
    this.onresult = null;
    this.onerror = null;
    this.onend = null;
    this.started = false;
    this.stopped = false;
    this.aborted = false;
    MockRecognition.instances.push(this);
  }

  start() {
    this.started = true;
    MockRecognition.events.push("start");
  }

  stop() {
    if (this.stopped) return;
    this.stopped = true;
    queueMicrotask(() => this.onend?.());
  }

  abort() {
    if (this.aborted) return;
    this.aborted = true;
    queueMicrotask(() => this.onend?.());
  }

  fireError(code) {
    this.onerror?.({ error: code });
  }
}

const callbacks = { onTranscript() {}, onError() {}, onEnd() {} };
const tick = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  MockRecognition.instances = [];
  MockRecognition.availableCalls = [];
  MockRecognition.installCalls = [];
  MockRecognition.events = [];
  MockRecognition.availableResult = "available";
  MockRecognition.installResult = true;
  si.resetSpeechInputForTests();
  globalThis.window = { SpeechRecognition: MockRecognition };
});

let browser = null;
let serverProc = null;

after(async () => {
  rmSync(tmp, { recursive: true, force: true });
  if (browser) await browser.close();
  if (serverProc) {
    try {
      process.kill(-serverProc.pid, "SIGTERM");
    } catch {
      /* already gone */
    }
  }
});

/**
 * A fix may return a promise from startSpeechInput. One more turn after it
 * settles so a start() queued behind install() is visible to the assertions.
 */
async function startSession() {
  const session = await Promise.resolve(si.startSpeechInput(callbacks));
  await tick();
  return session;
}

// ------------------------------------------------------------------ AC2 unit

test(
  "#222 AC2: available() 'unavailable' is checked once for on-device pt-PT, does not start, support becomes unsupported",
  pendingAc2,
  async () => {
    MockRecognition.availableResult = "unavailable";
    await startSession();
    const problems = [];
    if (JSON.stringify(MockRecognition.availableCalls) !== JSON.stringify([AVAILABLE_ARGS])) {
      problems.push(
        `available() calls were ${JSON.stringify(MockRecognition.availableCalls)}, expected one call with langs ['pt-PT'] and processLocally true`,
      );
    }
    if (MockRecognition.events.includes("start")) {
      problems.push("start() ran; on-device pt-PT unavailable must not start recognition");
    }
    const support = si.getSpeechInputSupport();
    if (support !== "unsupported") {
      problems.push(`getSpeechInputSupport() is '${support}', expected 'unsupported'`);
    }
    expectClean(problems);
  },
);

test(
  "#222 AC2: available() 'downloadable' calls install() for pt-PT before any start(); install false does not start and support is unsupported",
  pendingAc2,
  async () => {
    MockRecognition.availableResult = "downloadable";
    MockRecognition.installResult = false;
    await startSession();
    const problems = [];
    if (JSON.stringify(MockRecognition.availableCalls) !== JSON.stringify([AVAILABLE_ARGS])) {
      problems.push(
        `available() calls were ${JSON.stringify(MockRecognition.availableCalls)}, expected one call with langs ['pt-PT'] and processLocally true`,
      );
    }
    const installAt = MockRecognition.events.indexOf("install");
    const startAt = MockRecognition.events.indexOf("start");
    if (installAt === -1) {
      problems.push(`install() was not called (events: ${JSON.stringify(MockRecognition.events)})`);
    } else if (JSON.stringify(MockRecognition.installCalls[0]) !== JSON.stringify(INSTALL_ARGS)) {
      problems.push(
        `install() was called with ${JSON.stringify(MockRecognition.installCalls[0])}, expected langs ['pt-PT']`,
      );
    } else if (startAt !== -1 && installAt > startAt) {
      problems.push("install() ran after start()");
    }
    if (startAt !== -1) {
      problems.push("start() ran even though install() resolved false");
    }
    const support = si.getSpeechInputSupport();
    if (support !== "unsupported") {
      problems.push(`getSpeechInputSupport() is '${support}', expected 'unsupported'`);
    }
    expectClean(problems);
  },
);

test(
  "#222 AC2: available() 'available' is consulted, then start() runs with processLocally true and lang pt-PT",
  pendingAc2,
  async () => {
    MockRecognition.availableResult = "available";
    await startSession();
    const problems = [];
    if (MockRecognition.availableCalls.length === 0) {
      problems.push("available() was not called");
    }
    const rec = MockRecognition.instances.find((instance) => instance.started);
    if (!rec) {
      problems.push("start() did not run");
    } else {
      if (rec.processLocally !== true) {
        problems.push(`processLocally is ${JSON.stringify(rec.processLocally)}, expected true`);
      }
      if (rec.lang !== "pt-PT") problems.push(`lang is '${rec.lang}', expected 'pt-PT'`);
    }
    expectClean(problems);
  },
);

test("#222 AC2: speech-input.ts calls .available( and .install(", pendingAc2, () => {
  const problems = [];
  if (!src.includes(".available(")) problems.push("speech-input.ts does not call .available(");
  if (!src.includes(".install(")) problems.push("speech-input.ts does not call .install(");
  expectClean(problems);
});

// Passes today: on-device recognition stays forced on. Not a todo — a future
// `processLocally = false` must still fail the suite.
test("#222: speech-input.ts never assigns processLocally = false", () => {
  assert.doesNotMatch(src, /processLocally\s*=\s*false/);
});

// --------------------------------------------------------------- playwright

const freePort = () =>
  new Promise((resolve) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });

let baseUrl = null;
let starting = null;

async function ensureBrowser() {
  if (browser) return browser;
  let chromium;
  try {
    ({ chromium } = await import("playwright"));
  } catch {
    return null;
  }
  const args = ["--no-sandbox", "--disable-dev-shm-usage"];
  try {
    browser = await chromium.launch({ headless: true, args });
    return browser;
  } catch (err) {
    if (!/Executable doesn't exist/.test(String(err))) throw err;
  }
  for (const executablePath of ["/usr/bin/google-chrome", "/usr/local/bin/google-chrome"]) {
    try {
      browser = await chromium.launch({ headless: true, executablePath, args });
      return browser;
    } catch {
      /* this binary is not the one Playwright can drive */
    }
  }
  return null;
}

async function ensureServer() {
  if (baseUrl) return baseUrl;
  if (!starting) starting = bootServer();
  return starting;
}

async function bootServer() {
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  serverProc = spawn(
    process.execPath,
    [
      join(root, "node_modules/vite/bin/vite.js"),
      "dev",
      "--host",
      "127.0.0.1",
      "--port",
      String(port),
      "--strictPort",
    ],
    { cwd: root, stdio: ["ignore", "pipe", "pipe"], detached: true },
  );
  let log = "";
  serverProc.stdout.on("data", (d) => (log += d));
  serverProc.stderr.on("data", (d) => (log += d));
  const deadline = Date.now() + 120_000;
  for (;;) {
    const ok = await fetch(`${base}/`, { signal: AbortSignal.timeout(5000) }).then(
      (r) => r.status === 200,
      () => false,
    );
    if (ok) {
      baseUrl = base;
      return base;
    }
    if (Date.now() > deadline) {
      throw new Error(`dev server did not come up on ${base}\n${log.slice(-2000)}`);
    }
    await new Promise((r) => setTimeout(r, 250));
  }
}

/**
 * Static available()/install() live on the fake constructor. `availability`
 * is the string available() resolves to. start() increments __speechStarts.
 * The function is self-contained: Playwright serializes it into the page.
 */
function installFakeRecognition({ availability, installResult }) {
  window.__speechStarts = 0;
  window.__availableCalls = [];
  window.__installCalls = [];
  window.__sessions = [];
  const availabilityValue = availability;
  const installValue = installResult;
  window.SpeechRecognition = class {
    constructor() {
      this.lang = "";
      this.continuous = true;
      this.interimResults = false;
      this.maxAlternatives = 0;
      this.processLocally = false;
      this.onresult = null;
      this.onerror = null;
      this.onend = null;
      this.started = false;
      window.__sessions.push(this);
    }
    static available(options) {
      window.__availableCalls.push(options);
      return Promise.resolve(availabilityValue);
    }
    static install(options) {
      window.__installCalls.push(options);
      return Promise.resolve(installValue);
    }
    start() {
      this.started = true;
      window.__speechStarts += 1;
    }
    stop() {
      this.onend?.();
    }
    abort() {
      this.onend?.();
    }
  };
  window.__err = (code) => {
    const session = window.__sessions.find((item) => item.started) ?? window.__sessions.at(-1);
    session?.onerror?.({ error: code });
  };
}

const micName = /Speak your line|Stop listening/;

async function openExame(availability, installResult) {
  const base = await ensureServer();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.addInitScript(installFakeRecognition, { availability, installResult });
  await page.goto(`${base}/speak/exame-identificacao`, {
    waitUntil: "domcontentloaded",
    timeout: 60_000,
  });
  await page.locator("#line").waitFor({ timeout: 20_000 });
  // Dev sets this when the client online watch starts, i.e. after hydration.
  // The SSR markup still shows the mic (server snapshot is "supported").
  await page.waitForFunction(() => typeof window.__bicaFakeOffline === "function", undefined, {
    timeout: 20_000,
  });
  return page;
}

test(
  "#222 AC2: /speak/exame-identificacao hides the mic on first paint when available() is 'unavailable'",
  { ...pendingAc2, timeout: 180_000 },
  async (t) => {
    if (!(await ensureBrowser())) {
      t.skip("Chromium is not installed in this environment");
      return;
    }
    const page = await openExame("unavailable", false);
    try {
      // Give an async pre-check time to resolve and re-render. Bail early once
      // the note is up so a fix does not sit out the whole wait.
      const deadline = Date.now() + 3_000;
      while (Date.now() < deadline) {
        if ((await page.getByText(NOTE).count()) > 0) break;
        await page.evaluate(() => new Promise((r) => setTimeout(r, 100)));
      }
      const micCount = await page.getByRole("button", { name: micName }).count();
      const noteCount = await page.getByText(NOTE).count();
      const starts = await page.evaluate(() => window.__speechStarts);
      const problems = [];
      if (micCount !== 0) {
        problems.push(
          `mic button count is ${micCount}, expected 0 without clicking (name /Speak your line|Stop listening/)`,
        );
      }
      if (noteCount === 0) problems.push("no-speech note is not visible");
      if (starts !== 0) problems.push(`start() was recorded ${starts} time(s) without a tap`);
      expectClean(problems);
    } finally {
      await page.close();
    }
  },
);

test(
  "#222 AC2: a service-not-allowed error does not show the 'Couldn't hear that' toast and hides the mic",
  { ...pendingAc2, timeout: 180_000 },
  async (t) => {
    if (!(await ensureBrowser())) {
      t.skip("Chromium is not installed in this environment");
      return;
    }
    // 'available' so a fix that honours available() still opens a session to error.
    const page = await openExame("available", true);
    try {
      const mic = page.getByRole("button", { name: "Speak your line in Portuguese" });
      await mic.waitFor({ timeout: 10_000 });
      await mic.click();
      await page.getByRole("button", { name: "Stop listening" }).waitFor({ timeout: 5_000 });
      await page.evaluate(() => window.__err("service-not-allowed"));
      await page.getByText(NOTE).waitFor({ timeout: 5_000 });
      const toastCount = await page.getByText(GENERIC_TOAST).count();
      const micCount = await page.getByRole("button", { name: micName }).count();
      const problems = [];
      if (toastCount !== 0) {
        problems.push(
          `service-not-allowed showed ${JSON.stringify(GENERIC_TOAST)} ${toastCount} time(s)`,
        );
      }
      if (micCount !== 0) problems.push(`mic button count is ${micCount}, expected 0 (hidden)`);
      expectClean(problems);
    } finally {
      await page.close();
    }
  },
);
