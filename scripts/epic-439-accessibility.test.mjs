import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const tmp = mkdtempSync(join(root, ".epic-439-accessibility-test-"));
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

const disk = new Map();
const storage = {
  getItem: (key) => (disk.has(key) ? disk.get(key) : null),
  setItem: (key, value) => disk.set(key, String(value)),
  removeItem: (key) => disk.delete(key),
};
globalThis.window = { localStorage: storage };
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });

test("#439 W31: a placement band keeps its mode until an explicit restart or the next band", () => {
  const source = read("src/routes/placement.tsx");
  assert.match(source, /bandModes\[bandIndex\]/);
  assert.match(source, /key=\{`\$\{band\.level\}:\$\{bandIndex\}:\$\{attempt\}`\}/);
  assert.doesNotMatch(source, /key=\{`\$\{band\.level\}:\$\{useReading\}`\}/);
  assert.match(source, /setBandModes\(\(prev\)\s*=>\s*\(\{[\s\S]*?\[bandIndex\]: next/);
  assert.match(source, /setAttempt\(\(current\)\s*=>\s*current \+ 1\)/);
});

test("#439 W32: the polite announcement region is independent of the offline line", () => {
  const source = read("src/components/offline-status.tsx");
  assert.match(source, /<div\s+aria-live="polite"\s+role="status"\s+className="sr-only">\s*\{said\}\s*<\/div>/);
  assert.match(source, /\{showLine && \(/);
  assert.doesNotMatch(source, /showLine \|\| said/);
});

test("#439 W32: the focus trap wraps in both directions and leaves inside Tab alone", async () => {
  const { trapTabKey } = await load("src/lib/focus-trap.ts");
  const calls = [];
  const element = (name) => ({
    focus: () => calls.push(name),
    hasAttribute: () => false,
    getAttribute: () => null,
  });
  const first = element("first");
  const middle = element("middle");
  const last = element("last");
  const container = {
    querySelectorAll: () => [first, middle, last],
    contains: (candidate) => [first, middle, last].includes(candidate),
    focus: () => calls.push("container"),
  };
  const event = (shiftKey) => ({
    key: "Tab",
    shiftKey,
    prevented: false,
    preventDefault() {
      this.prevented = true;
    },
  });

  const forward = event(false);
  trapTabKey(forward, container, last);
  assert.equal(forward.prevented, true);
  assert.deepEqual(calls, ["first"]);

  calls.length = 0;
  const backward = event(true);
  trapTabKey(backward, container, first);
  assert.equal(backward.prevented, true);
  assert.deepEqual(calls, ["last"]);

  calls.length = 0;
  const inside = event(false);
  trapTabKey(inside, container, first);
  assert.equal(inside.prevented, false);
  assert.deepEqual(calls, []);

  const outside = event(false);
  trapTabKey(outside, container, null);
  assert.equal(outside.prevented, true);
  assert.deepEqual(calls, ["first"]);
});

test("#439 W32: the completion overlay traps Tab and restores prior focus", () => {
  const source = read("src/components/level-complete.tsx");
  assert.match(source, /trapTabKey/);
  assert.match(source, /previousFocus/);
  assert.match(source, /previousFocus\.current\?\.focus\(\)/);
  assert.match(source, /ref=\{dialogRef\}/);
  assert.match(source, /tabIndex=\{-1\}/);
});

test("#439 W32: blocked microphones are announced and stale starts are stopped", () => {
  const source = read("src/components/mic-button.tsx");
  assert.match(source, /if \(code === "not-allowed"\)\s*announce\(errorNote\(code\)\);/);
  assert.match(source, /if \(myGen !== gen\.current\) \{\s*if \(result\.kind === "session"\) result\.session\.stop\(\);\s*return;/);
  assert.match(source, /stopRef/);
});

test("#439 W32: Conversas stops recognition before sending and announces send failures", () => {
  const source = read("src/routes/speak/$id.tsx");
  assert.match(source, /micStop\.current\?\.\(\);[\s\S]{0,120}setDraft\(""\)/);
  assert.match(source, /stopRef=\{micStop\}/);
  assert.match(source, /if \(result\.error\) announce\(result\.error\);/);
  assert.match(source, /catch \{[\s\S]{0,240}announce\(message\);/);
});

test("#439 W33: SpeakButton playback stops when its hook unmounts", () => {
  const source = read("src/components/use-speak-playback.ts");
  assert.match(source, /useEffect\(\s*\(\) => \(\) => \{\s*turn\.current \+= 1;\s*stopSpeaking\(\);\s*\},\s*\[\],?\s*\)/);
});

test("#439 W33: automatic Palavras playback stops on card change and unmount", () => {
  const source = read("src/routes/review.tsx");
  assert.match(source, /return \(\) => \{\s*live = false;\s*stopSpeaking\(\);\s*\};/);
});

test("#439 W34: clearLastActive clears only the matching resume target", async () => {
  const { useProgress } = await load("src/lib/progress-store.ts");
  const state = useProgress.getState();
  state.setLastActive("review", "review");
  state.clearLastActive("review", "review");
  assert.equal(useProgress.getState().lastActive, null);
  state.setLastActive("lesson", "a1-ola");
  state.clearLastActive("review", "review");
  assert.equal(useProgress.getState().lastActive?.id, "a1-ola");
  state.clearLastActive("lesson", "a1-ola");
  assert.equal(useProgress.getState().lastActive, null);
});

test("#439 W34: Palavras marks only an active session and clears it on finish; unmount keeps an unfinished session", () => {
  const source = read("src/routes/review.tsx");
  const start = source.slice(source.indexOf("function start("), source.indexOf("function finishSession"));
  const finish = source.slice(source.indexOf("function finishSession"), source.indexOf("function advance"));
  assert.match(start, /setLastActive\("review", "review"\)/);
  assert.match(finish, /clearLastActive\("review", "review"\)/);
  assert.match(finish, /stopSpeaking\(\)/);
  // The unmount cleanup keeps the Continue marker when a session is unfinished.
  assert.match(source, /phaseRef\.current !== "session"\) clearLastActive\("review", "review"\)/);
  assert.match(source, /stopSpeaking\(\)/);
  const mountTracking = source.slice(0, source.indexOf("const doneIds"));
  assert.doesNotMatch(mountTracking, /setLastActive\("review", "review"\)/);
});
