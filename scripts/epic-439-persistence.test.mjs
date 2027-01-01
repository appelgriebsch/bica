import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";
import { z } from "zod";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const tmp = mkdtempSync(join(root, ".epic-439-persistence-test-"));
after(() => rmSync(tmp, { recursive: true, force: true }));
const compiled = new Map();
function compile(file) {
  if (compiled.has(file)) return compiled.get(file);
  const dest = join(tmp, file.replace(/\W/g, "_") + ".mjs");
  compiled.set(file, dest);
  const out = ts
    .transpileModule(read(file), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    })
    .outputText.replace(/from "(@\/|\.\.?\/)([^"]+)"/g, (_, lead, path) => {
      const base = lead === "@/" ? `src/${path}` : join(dirname(file), lead + path);
      const dep = [".ts", ".tsx"].map((ext) => base + ext).find((file) => existsSync(join(root, file)));
      return `from "${pathToFileURL(compile(dep)).href}"`;
    });
  writeFileSync(dest, out);
  return dest;
}
const load = (file) => import(pathToFileURL(compile(file)).href);

function storageMock() {
  const disk = new Map();
  return {
    disk,
    getItem: (key) => (disk.has(key) ? disk.get(key) : null),
    setItem: (key, value) => disk.set(key, String(value)),
    removeItem: (key) => disk.delete(key),
  };
}

test("#439 W36: session values round-trip and invalid data is rejected", async () => {
  const sessionStorage = storageMock();
  globalThis.window = { sessionStorage };
  const { loadSessionValue, saveSessionValue, clearSessionValue } = await load(
    "src/lib/session-storage.ts",
  );
  const schema = z.object({ step: z.number().int().min(0).max(2) });
  assert.equal(loadSessionValue("draft", schema), null);
  saveSessionValue("draft", { step: 2 });
  assert.deepEqual(loadSessionValue("draft", schema), { step: 2 });
  sessionStorage.setItem("draft", "not json");
  assert.equal(loadSessionValue("draft", schema), null);
  sessionStorage.setItem("draft", JSON.stringify({ step: 9 }));
  assert.equal(loadSessionValue("draft", schema), null);
  saveSessionValue("draft", { step: 1 });
  clearSessionValue("draft");
  assert.equal(sessionStorage.getItem("draft"), null);
});

test("#439 W36: unavailable session storage fails closed without breaking a route", async () => {
  globalThis.window = {
    sessionStorage: {
      getItem() {
        throw new Error("denied");
      },
      setItem() {
        throw new Error("denied");
      },
      removeItem() {
        throw new Error("denied");
      },
    },
  };
  const { loadSessionValue, saveSessionValue, clearSessionValue } = await load(
    "src/lib/session-storage.ts",
  );
  const schema = z.object({ step: z.number() });
  assert.equal(loadSessionValue("draft", schema), null);
  assert.doesNotThrow(() => saveSessionValue("draft", { step: 1 }));
  assert.doesNotThrow(() => clearSessionValue("draft"));
});

test("#439 W36: onboarding restores its step and persona and clears them on finish or skip", () => {
  const source = read("src/routes/onboarding.tsx");
  assert.match(source, /loadSessionValue\(ONBOARDING_DRAFT_KEY/);
  assert.match(source, /saveSessionValue\(ONBOARDING_DRAFT_KEY, \{ step, persona \}\)/);
  assert.match(source, /restored\?\.step \?\? search\.step/);
  assert.match(source, /restored\?\.persona \?\? null/);
  assert.match(source, /search: \{ step: nextStep \}/);
  assert.equal(source.match(/clearSessionValue\(ONBOARDING_DRAFT_KEY\)/g)?.length, 2);
});

test("#439 W36: placement restores band scores and mode while fresh links start clean", () => {
  const source = read("src/routes/placement.tsx");
  assert.match(source, /search\.fresh \? null : loadSessionValue\(PLACEMENT_DRAFT_KEY/);
  assert.match(source, /restored\?\.bandIndex \?\? 0/);
  assert.match(source, /restored\?\.scores \?\? \{\}/);
  assert.match(source, /restored\?\.bandModes/);
  assert.match(source, /saveSessionValue\(PLACEMENT_DRAFT_KEY, \{/);
  assert.match(source, /bandIndex, scores, showPicker, readingPreferred, attempt, bandModes/);
  assert.match(source, /clearSessionValue\(PLACEMENT_DRAFT_KEY\)/);
  for (const path of ["src/routes/index.tsx", "src/routes/me.tsx", "src/routes/onboarding.tsx"]) {
    assert.match(read(path), /fresh: true/, path);
  }
});

test("#439 W36: a lesson restores only its own step and clears it on completion", () => {
  const source = read("src/components/lesson-player.tsx");
  assert.match(source, /restored\?\.id === lesson\.id/);
  assert.match(source, /Math\.min\(restored\.step, steps\.length - 1\)/);
  assert.match(source, /saveSessionValue\(LESSON_DRAFT_KEY, \{ id: lesson\.id, step \}\)/);
  const finish = source.slice(source.indexOf("function finishQuiz"), source.indexOf("const nxt"));
  assert.match(finish, /clearSessionValue\(LESSON_DRAFT_KEY\)/);
});

test("#439 W36: writing drafts and self-checks restore per reading task", () => {
  const source = read("src/routes/read/$id.tsx");
  assert.match(source, /loadSessionValue\(key, taskDraftSchema\)/);
  assert.match(source, /restored\?\.draft \?\? ""/);
  assert.match(source, /restored\?\.showModel \?\? false/);
  assert.match(source, /restored\?\.checked \?\? \{\}/);
  assert.match(source, /saveSessionValue\(key, \{ draft, showModel, checked \}\)/);
  assert.match(source, /<TaskBlock task=\{piece\.task\} draftKey=\{piece\.id\} \/>/);
  assert.match(read("src/components/ciple-set-page.tsx"), /draftKey=\{taskPiece\.id\}/);
});

test("#439 W36: Onboarding and QR transfer keep work after refresh", { timeout: 180_000 }, async (t) => {
  let browser;
  try {
    const { chromium } = await import("playwright");
    browser = await chromium.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    });
  } catch {
    t.skip("Chromium is not installed in this environment");
    return;
  }
  const port = await new Promise((resolve) => {
    const server = createServer().listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(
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
  try {
    const deadline = Date.now() + 30_000;
    for (;;) {
      const ready = await fetch(base, { signal: AbortSignal.timeout(2000) }).then(
        (response) => response.status === 200,
        () => false,
      );
      if (ready) break;
      if (Date.now() > deadline) throw new Error("Persistence test server did not start");
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    try {
      await page.goto(`${base}/onboarding`, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Continue", exact: true }).click();
      await page.getByRole("button", { name: /Resident/ }).click();
      await page.getByRole("button", { name: "Continue", exact: true }).click();
      await page.waitForURL(/step=2/);
      const before = await page.evaluate(() =>
        JSON.parse(sessionStorage.getItem("bica.onboarding.draft.v1") || "null"),
      );
      assert.equal(before.persona, "resident");
      await page.reload({ waitUntil: "networkidle" });
      const after = await page.evaluate(() =>
        JSON.parse(sessionStorage.getItem("bica.onboarding.draft.v1") || "null"),
      );
      assert.equal(after.step, 2);
      assert.equal(after.persona, "resident");

      await page.evaluate(() => {
        localStorage.setItem(
          "bica.progress.v1",
          JSON.stringify({
            state: {
              completed: {},
              xp: 0,
              streak: 0,
              lastStudyDate: null,
              floor: "A1",
              floorUpdatedAt: null,
              cards: {},
              savedWords: {},
              weeklyGoal: null,
              theme: "system",
              onboarded: true,
              persona: null,
            },
            version: 0,
          }),
        );
        const expiresAt = Date.now() + 60_000;
        sessionStorage.setItem(
          "bica.transfer-send.v1",
          JSON.stringify({
            session: {
              frames: ["frame-one", "frame-two"],
              code: "ABCD2345",
              summary: "0 lessons · 0 cards · streak 0",
              expiresAt,
            },
            part: 1,
            paused: true,
          }),
        );
      });
      await page.goto(`${base}/me/send`, { waitUntil: "networkidle" });
      const sendBefore = await page.evaluate(() =>
        JSON.parse(sessionStorage.getItem("bica.transfer-send.v1") || "null"),
      );
      assert.equal(sendBefore.session.code, "ABCD2345");
      await page.reload({ waitUntil: "networkidle" });
      const sendAfter = await page.evaluate(() =>
        JSON.parse(sessionStorage.getItem("bica.transfer-send.v1") || "null"),
      );
      assert.equal(sendAfter.session.code, "ABCD2345");
      assert.equal(sendAfter.part, 1);
      assert.equal(sendAfter.paused, true);

      await page.evaluate(() => {
        const expiresAt = Date.now() + 60_000;
        sessionStorage.setItem(
          "bica.transfer-receive.v1",
          JSON.stringify({
            view: "scanning",
            paused: true,
            foreign: false,
            expiresAt,
            session: { collection: null, failures: 0, expiresAt },
            remote: null,
            codeDraft: "",
          }),
        );
      });
      await page.goto(`${base}/me/receive`, { waitUntil: "networkidle" });
      const receiveBefore = await page.evaluate(() =>
        JSON.parse(sessionStorage.getItem("bica.transfer-receive.v1") || "null"),
      );
      assert.equal(receiveBefore.paused, true);
      assert.ok(receiveBefore.session);
      await page.reload({ waitUntil: "networkidle" });
      const receiveAfter = await page.evaluate(() =>
        JSON.parse(sessionStorage.getItem("bica.transfer-receive.v1") || "null"),
      );
      assert.equal(receiveAfter.paused, true);
      assert.ok(receiveAfter.session);
      await page.getByRole("link", { name: "Back to You" }).first().click();
      await page.waitForURL(`${base}/me`);
      await page.waitForFunction(
        () => sessionStorage.getItem("bica.transfer-receive.v1") === null,
      );
    } finally {
      await page.close();
    }
  } finally {
    await browser.close();
    try {
      process.kill(-server.pid, "SIGTERM");
    } catch {
      server.kill("SIGTERM");
    }
  }
});
