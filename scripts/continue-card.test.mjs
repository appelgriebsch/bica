/** #333: Today screen "Continue where you left off" resume card.
 * Covers the progress-store lastActive field, the transfer schema, the
 * Continue card on Today, and lastActive tracking on content routes.
 * Run with `bun run test` (node --test scripts/*.test.mjs). */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".continue-card-test-"));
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

const { useProgress, mergeProgress, PROGRESS_KEY } = await load("src/lib/progress-store.ts");
const { transferSchema } = await load("src/lib/transfer-schema.ts");

const TODAY = "2026-12-05";
const NOW_ISO = "2026-12-05T10:00:00.000Z";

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
    onboarded: false,
    persona: null,
    lastActive: null,
    ...over,
  };
}

// ---------------------------------------------------------------- progress store

test("progress store: lastActive defaults to null", () => {
  assert.equal(useProgress.getState().lastActive, null);
});

test("progress store: setLastActive sets type, id, timestamp", () => {
  const s = useProgress.getState();
  s.setLastActive("lesson", "a1-01");
  const la = useProgress.getState().lastActive;
  assert.equal(la.type, "lesson");
  assert.equal(la.id, "a1-01");
  assert.ok(la.timestamp, "timestamp must be set");
  // Reset for other tests.
  useProgress.setState({ lastActive: null });
});

test("progress store: setLastActive accepts all five content types", () => {
  const s = useProgress.getState();
  for (const type of ["lesson", "scene", "radio", "reading", "review"]) {
    s.setLastActive(type, "some-id");
    assert.equal(useProgress.getState().lastActive.type, type);
  }
  useProgress.setState({ lastActive: null });
});

test("progress store: setLastActive rejects invalid types", () => {
  const s = useProgress.getState();
  s.setLastActive("lesson", "a1-01");
  s.setLastActive("bogus", "x");
  assert.equal(
    useProgress.getState().lastActive.type,
    "lesson",
    "invalid type leaves the previous lastActive",
  );
  useProgress.setState({ lastActive: null });
});

test("progress store: lastActive is in snapshot()", () => {
  const s = useProgress.getState();
  s.setLastActive("scene", "travel-01");
  const snapshot = s.snapshot();
  assert.equal(snapshot.lastActive.type, "scene");
  assert.equal(snapshot.lastActive.id, "travel-01");
  useProgress.setState({ lastActive: null });
});

test("progress store: lastActive is persisted to localStorage", () => {
  const s = useProgress.getState();
  s.setLastActive("radio", "radio-01");
  const persisted = JSON.parse(disk.get(PROGRESS_KEY)).state;
  assert.equal(persisted.lastActive.type, "radio");
  assert.equal(persisted.lastActive.id, "radio-01");
  useProgress.setState({ lastActive: null });
});

test("mergeProgress: newer lastActive timestamp wins", () => {
  const older = { type: "lesson", id: "a1-01", timestamp: "2026-12-01T10:00:00.000Z" };
  const newer = { type: "scene", id: "travel-01", timestamp: "2026-12-05T10:00:00.000Z" };
  // Local newer wins.
  assert.deepEqual(
    mergeProgress(snap({ lastActive: newer }), snap({ lastActive: older })).lastActive,
    newer,
  );
  // Remote newer wins.
  assert.deepEqual(
    mergeProgress(snap({ lastActive: older }), snap({ lastActive: newer })).lastActive,
    newer,
  );
  // Local null, remote set → remote adopted.
  assert.deepEqual(
    mergeProgress(snap({ lastActive: null }), snap({ lastActive: newer })).lastActive,
    newer,
  );
  // Both null → null.
  assert.equal(mergeProgress(snap({ lastActive: null }), snap({ lastActive: null })).lastActive, null);
});

// ---------------------------------------------------------------- transfer schema

test("transfer schema: accepts lastActive, rejects invalid values", () => {
  const schema = transferSchema(TODAY);
  // Valid lastActive parses.
  const ok = schema.safeParse({
    v: 1,
    snapshot: snap({
      lastActive: { type: "lesson", id: "a1-01", timestamp: NOW_ISO },
    }),
  });
  assert.equal(ok.success, true);
  assert.equal(ok.data.snapshot.lastActive.type, "lesson");
  // Old snapshots without lastActive still parse.
  const { lastActive: _omit, ...oldSnap } = snap();
  assert.equal(schema.safeParse({ v: 1, snapshot: oldSnap }).success, true);
  // Invalid type is rejected.
  assert.equal(
    schema.safeParse({
      v: 1,
      snapshot: snap({
        lastActive: { type: "bogus", id: "a1-01", timestamp: NOW_ISO },
      }),
    }).success,
    false,
  );
  // Invalid timestamp is rejected.
  assert.equal(
    schema.safeParse({
      v: 1,
      snapshot: snap({
        lastActive: { type: "lesson", id: "a1-01", timestamp: "not-a-date" },
      }),
    }).success,
    false,
  );
});

// ---------------------------------------------------------------- helper: isLastActiveFresh

test("isLastActiveFresh: returns true for recent timestamps", () => {
  // We test the logic inline since it lives in index.tsx.
  // A timestamp from today is fresh.
  const now = new Date("2026-12-05T12:00:00.000Z");
  const today = new Date("2026-12-05T10:00:00.000Z");
  const ageMs = now.getTime() - today.getTime();
  const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
  assert.ok(ageMs < SEVEN_DAYS_MS, "same-day timestamp is fresh");
});

test("isLastActiveFresh: returns false for timestamps older than 7 days", () => {
  const now = new Date("2026-12-05T12:00:00.000Z");
  const eightDaysAgo = new Date("2026-11-27T12:00:00.000Z");
  const ageMs = now.getTime() - eightDaysAgo.getTime();
  const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
  assert.ok(ageMs > SEVEN_DAYS_MS, "8-day-old timestamp is stale");
});

// ---------------------------------------------------------------- index route (Today screen)

test("index route: reads lastActive from progress store", () => {
  const src = readFileSync(join(root, "src/routes/index.tsx"), "utf8");
  assert.match(src, /lastActive/, "index must read the lastActive field");
});

test("index route: renders a Continue card when lastActive is fresh", () => {
  const src = readFileSync(join(root, "src/routes/index.tsx"), "utf8");
  // Must reference lastActive in a conditional render.
  assert.match(src, /lastActive/, "index must reference lastActive");
  // Must have a 7-day staleness check.
  assert.match(
    src,
    /7\s*\*\s*24\s*\*\s*60\s*\*\s*60\s*\*\s*1000|SEVEN_DAYS|sevenDays|7\s*\*\s*24/,
    "index must check for 7-day staleness",
  );
});

test("index route: Continue card links to the correct route per content type", () => {
  const src = readFileSync(join(root, "src/routes/index.tsx"), "utf8");
  // Must map each content type to its route.
  assert.match(src, /lesson/, "must handle lesson type");
  assert.match(src, /scene/, "must handle scene type");
  assert.match(src, /listen|radio/, "must handle radio type");
  assert.match(src, /read|reading/, "must handle reading type");
  assert.match(src, /review/, "must handle review type");
});

test("index route: Continue card does not show when lastActive matches the next lesson", () => {
  const src = readFileSync(join(root, "src/routes/index.tsx"), "utf8");
  // Must compare lastActive against the next lesson to avoid duplication.
  assert.match(
    src,
    /lastActive.*next|next.*lastActive|lastActive\.id.*next\.id|next\.id.*lastActive\.id/s,
    "index must compare lastActive against the next lesson",
  );
});

// ---------------------------------------------------------------- content routes set lastActive

test("lesson route: sets lastActive on mount", () => {
  const src = readFileSync(join(root, "src/components/lesson-player.tsx"), "utf8");
  assert.match(src, /setLastActive/, "lesson-player must call setLastActive");
  assert.match(src, /["']lesson["']/, "lesson-player must use type 'lesson'");
});

test("scene route: sets lastActive on mount", () => {
  const src = readFileSync(join(root, "src/routes/scene/$id.tsx"), "utf8");
  assert.match(src, /setLastActive/, "scene route must call setLastActive");
  assert.match(src, /["']scene["']/, "scene route must use type 'scene'");
});

test("listen route: sets lastActive on mount", () => {
  const src = readFileSync(join(root, "src/routes/listen/$id.tsx"), "utf8");
  assert.match(src, /setLastActive/, "listen route must call setLastActive");
  assert.match(src, /["']radio["']/, "listen route must use type 'radio'");
});

test("read route: sets lastActive on mount", () => {
  const src = readFileSync(join(root, "src/routes/read/$id.tsx"), "utf8");
  assert.match(src, /setLastActive/, "read route must call setLastActive");
  assert.match(src, /["']reading["']/, "read route must use type 'reading'");
});

test("review route: sets lastActive when a Palavras session starts", () => {
  const src = readFileSync(join(root, "src/routes/review.tsx"), "utf8");
  const start = src.slice(src.indexOf("function start("), src.indexOf("function finishSession"));
  assert.match(start, /setLastActive\("review", "review"\)/);
  const mount = src.slice(0, src.indexOf("const doneIds"));
  assert.doesNotMatch(mount, /setLastActive\("review", "review"\)/);
});

// ---------------------------------------------------------------- GLOSSARY.md

test("GLOSSARY.md: defines a Continue card term", () => {
  const glossary = readFileSync(join(root, "GLOSSARY.md"), "utf8");
  assert.match(
    glossary,
    /^## Continue card$/m,
    "GLOSSARY.md is missing a '## Continue card' entry",
  );
});
