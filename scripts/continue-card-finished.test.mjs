/** Verification tests for the reported bug: after finishing one or more
 * lectures in a session, the Today "Continue where you left off" card links
 * to a lecture that is already finished.
 *
 * Root cause under test: `completeLesson` (src/lib/progress-store.ts) never
 * clears `lastActive`, and the Continue card guard in src/routes/index.tsx
 * only compares `lastActive.id` against the next *incomplete* lesson — it
 * never checks whether the `lastActive` item itself is already in
 * `completed`. So the resume target stays on a finished item.
 *
 * Expected correct behavior (GLOSSARY.md, "Continue card"): the card appears
 * when the learner was MID-item. A finished item is not mid-item, so the
 * store must not keep a finished item as the resume target.
 *
 * Run with `node --test scripts/continue-card-finished.test.mjs`.
 * These tests are expected to FAIL on the current code until the fix lands.
 */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".continue-card-finished-test-"));
after(() => rmSync(tmp, { recursive: true, force: true }));
const compiled = new Map();
/** Transpile a src file and its `@/` and relative imports into tmp (inside the repo, so packages resolve). */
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
      const dep = [".ts", ".tsx"].map((e) => base + e).find((f) => existsSync(join(root, f)));
      return `from "${pathToFileURL(compile(dep)).href}"`;
    });
  writeFileSync(dest, out);
  return dest;
}
const load = (file) => import(pathToFileURL(compile(file)).href);

// A localStorage the tests control.
const disk = new Map();
const storage = {
  getItem: (k) => (disk.has(k) ? disk.get(k) : null),
  setItem: (k, v) => disk.set(k, String(v)),
  removeItem: (k) => disk.delete(k),
};
globalThis.window = { localStorage: storage };
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });

const { useProgress } = await load("src/lib/progress-store.ts");

function reset() {
  useProgress.setState({
    completed: {},
    xp: 0,
    streak: 0,
    lastStudyDate: null,
    lastActive: null,
  });
}

/** The resume target must never be an item the learner already finished. */
function assertResumeTargetNotFinished() {
  const { lastActive, completed } = useProgress.getState();
  assert.ok(
    !lastActive || !completed[lastActive.id],
    `BUG REPRODUCED: resume target ${JSON.stringify(lastActive)} is already in ` +
      `completed — the Today Continue card links to a finished item`,
  );
}

test("repro: finishing two lectures in one session leaves the resume target on a finished lecture", () => {
  reset();
  const s = useProgress.getState();
  // The learner opens today's suggested lecture (a1-ola) and finishes it,
  // then opens the following lecture (a1-como-esta) and finishes that too.
  s.setLastActive("lesson", "a1-ola");
  s.completeLesson("a1-ola", { quizScore: 4, quizTotal: 5, xp: 16 });
  s.setLastActive("lesson", "a1-como-esta");
  s.completeLesson("a1-como-esta", { quizScore: 5, quizTotal: 5, xp: 18 });
  const { completed } = useProgress.getState();
  assert.ok(completed["a1-ola"], "setup: first lecture is finished");
  assert.ok(completed["a1-como-esta"], "setup: second lecture is finished");
  assertResumeTargetNotFinished();
});

test("repro: finishing the single last-opened lecture leaves it as the resume target", () => {
  reset();
  const s = useProgress.getState();
  s.setLastActive("lesson", "a1-ola");
  s.completeLesson("a1-ola", { quizScore: 4, quizTotal: 5, xp: 16 });
  assert.ok(useProgress.getState().completed["a1-ola"], "setup: lecture is finished");
  assertResumeTargetNotFinished();
});

test("repro: finishing the last-opened Rádio bulletin leaves it as the resume target", () => {
  reset();
  const s = useProgress.getState();
  s.setLastActive("radio", "radio-a1-01");
  s.completeLesson("radio-a1-01", { quizScore: 3, quizTotal: 4, xp: 14 });
  assert.ok(useProgress.getState().completed["radio-a1-01"], "setup: bulletin is finished");
  assertResumeTargetNotFinished();
});

test("guard: finishing a different item than the resume target leaves lastActive untouched", () => {
  reset();
  const s = useProgress.getState();
  // The learner is mid-item on a1-de-onde (opened, not finished) and finishes
  // a different, earlier item. The mid-item resume target must survive.
  s.setLastActive("lesson", "a1-de-onde");
  s.completeLesson("a1-ola", { quizScore: 4, quizTotal: 5, xp: 16 });
  const { lastActive } = useProgress.getState();
  assert.equal(lastActive?.id, "a1-de-onde");
  assert.equal(lastActive?.type, "lesson");
});
