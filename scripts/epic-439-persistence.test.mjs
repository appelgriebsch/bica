import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
