import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, beforeEach, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".tts-engine-test-"));
after(() => rmSync(tmp, { recursive: true, force: true }));
const compiled = new Map();

function compile(file) {
  if (compiled.has(file)) return compiled.get(file);
  const dest = join(tmp, file.replace(/\W/g, "_") + ".mjs");
  compiled.set(file, dest);
  const out = ts
    .transpileModule(readFileSync(join(root, file), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    })
    .outputText.replace(/from "(@\/|\.\.?\/)([^"]+)"/g, (_, lead, p) => {
      const base = lead === "@/" ? `src/${p}` : join(dirname(file), lead + p);
      const dep = [".ts", ".tsx"].map((extension) => base + extension).find((candidate) => existsSync(join(root, candidate)));
      return `from "${pathToFileURL(compile(dep)).href}"`;
    });
  writeFileSync(dest, out);
  return dest;
}

const load = (file) => import(pathToFileURL(compile(file)).href);
const disk = new Map();
const storage = {
  getItem: (key) => (disk.has(key) ? disk.get(key) : null),
  setItem: (key, value) => disk.set(key, String(value)),
  removeItem: (key) => disk.delete(key),
};
globalThis.window = { localStorage: storage };
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });

const { useProgress, mergeProgress, PROGRESS_KEY } = await load("src/lib/progress-store.ts");
const { transferSchema } = await load("src/lib/transfer-schema.ts");
const engine = await load("src/lib/tts-engine.ts");

function snap(over = {}) {
  return {
    completed: {},
    xp: 0,
    streak: 0,
    lastStudyDate: null,
    cards: {},
    savedWords: {},
    floor: "A1",
    floorUpdatedAt: null,
    weeklyGoal: null,
    theme: "system",
    ...over,
  };
}

beforeEach(() => {
  useProgress.setState({ ttsEngine: "local", ttsEngineExplicit: false });
});

test("TTS engine: validator accepts only local and cloud", () => {
  assert.equal(engine.isTtsEngine("local"), true);
  assert.equal(engine.isTtsEngine("cloud"), true);
  assert.equal(engine.isTtsEngine("other"), false);
  assert.equal(engine.isTtsEngine(undefined), false);
});

test("TTS engine: preference defaults to local and persists explicit choices", () => {
  assert.equal(useProgress.getState().ttsEngine, "local");
  useProgress.getState().setTtsEngine("cloud");
  assert.equal(useProgress.getState().ttsEngine, "cloud");
  assert.equal(useProgress.getState().snapshot().ttsEngine, "cloud");
  assert.equal(JSON.parse(disk.get(PROGRESS_KEY)).state.ttsEngine, "cloud");
  assert.equal(JSON.parse(disk.get(PROGRESS_KEY)).state.ttsEngineExplicit, true);
  useProgress.getState().setTtsEngine("invalid");
  assert.equal(useProgress.getState().ttsEngine, "cloud");
});

test("TTS engine: merge keeps an explicit choice and adopts a remote choice when local is default", () => {
  assert.equal(mergeProgress(snap({ ttsEngine: "local", ttsEngineExplicit: true }), snap({ ttsEngine: "cloud", ttsEngineExplicit: true })).ttsEngine, "local");
  assert.equal(mergeProgress(snap({ ttsEngine: "cloud" }), snap({ ttsEngine: "local" })).ttsEngine, "cloud");
  assert.equal(mergeProgress(snap(), snap({ ttsEngine: "cloud" })).ttsEngine, "cloud");
  assert.equal(mergeProgress(snap(), snap()).ttsEngine, "local");
});

test("TTS engine: a real default-local snapshot adopts remote cloud but explicit local wins", () => {
  const local = useProgress.getState().snapshot();
  const remote = { ...local, ttsEngine: "cloud", ttsEngineExplicit: true };
  assert.equal(local.ttsEngine, "local");
  assert.equal(mergeProgress(local, remote).ttsEngine, "cloud");
  useProgress.getState().setTtsEngine("local");
  const explicit = useProgress.getState().snapshot();
  assert.equal(mergeProgress(explicit, remote).ttsEngine, "local");
});

test("TTS engine: transfer schema accepts the preference and rejects invalid values", () => {
  const schema = transferSchema("2026-12-29");
  assert.equal(schema.safeParse({ v: 1, snapshot: snap({ ttsEngine: "cloud" }) }).success, true);
  assert.equal(schema.safeParse({ v: 1, snapshot: snap({ ttsEngine: "invalid" }) }).success, false);
  assert.equal(schema.safeParse({ v: 1, snapshot: snap({ ttsEngineExplicit: true }) }).success, true);
  assert.equal(schema.safeParse({ v: 1, snapshot: snap({ ttsEngineExplicit: "yes" }) }).success, false);
  const { ttsEngine: _omit, ...oldSnapshot } = snap({ ttsEngine: "cloud" });
  assert.equal(schema.safeParse({ v: 1, snapshot: oldSnapshot }).success, true);
});
