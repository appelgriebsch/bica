/** #229 (ADR 0033): progressByLevel derives You's per-Level counts from `completed`
 * and the catalogue. Pure helper tests plus the transfer/merge invariants that
 * keep the feature additive (no new stored data, union after a merge). */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".progress-by-level-test-"));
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
const load = (file, fresh = "") => import(pathToFileURL(compile(file)).href + fresh);

// A localStorage the tests control (Node's own needs a flag).
const disk = new Map();
const storage = {
  getItem: (k) => (disk.has(k) ? disk.get(k) : null),
  setItem: (k, v) => disk.set(k, String(v)),
  removeItem: (k) => disk.delete(k),
};
globalThis.window = { localStorage: storage };
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });

const C = await load("src/data/curriculum.ts");
const S = await load("src/lib/transfer-schema.ts");
const { useProgress, mergeProgress, PROGRESS_KEY } = await load("src/lib/progress-store.ts");
const { todayKey } = await load("src/lib/utils.ts");

const {
  levels,
  lessons,
  grammarDrills,
  radioBulletins,
  readingPieces,
  verbDesks,
  progressAreas,
  progressByLevel,
} = C;
const today = todayKey();

const row = (quizScore = 3, quizTotal = 5) => ({
  quizScore,
  quizTotal,
  xp: 8,
  completedAt: new Date().toISOString(),
});
const asRecord = (ids, over) =>
  Object.fromEntries(ids.map((id, i) => [id, over ? over(i) : row(i % 5)]));

test("the area list is Lessons, Gramática, Rádio, Uma página over the real arrays", () => {
  assert.deepEqual(
    progressAreas.map((a) => [a.key, a.label]),
    [
      ["lessons", "Lessons"],
      ["grammar", "Gramática"],
      ["radio", "Rádio"],
      ["reading", "Uma página"],
    ],
  );
  assert.equal(progressAreas[0].items, lessons);
  assert.equal(progressAreas[1].items, grammarDrills);
  assert.equal(progressAreas[2].items, radioBulletins);
  assert.equal(progressAreas[3].items, readingPieces);
});

test("empty completed: every cell done = 0, totals from the arrays, sums equal array lengths", () => {
  for (const input of [new Set(), {}]) {
    const out = progressByLevel(input);
    assert.deepEqual(
      out.map((r) => r.level),
      levels.map((l) => l.id),
      "Levels in A1–C1 order",
    );
    let sumDone = 0;
    let sumTotal = 0;
    for (const r of out) {
      for (const area of progressAreas) {
        const cell = r.areas[area.key];
        const inLevel = area.items.filter((i) => i.level === r.level);
        assert.equal(cell.done, 0, `${r.level}/${area.key}`);
        assert.equal(cell.total, inLevel.length, `total from the array, ${r.level}/${area.key}`);
        sumDone += cell.done;
        sumTotal += cell.total;
      }
    }
    assert.equal(sumDone, 0);
    assert.equal(
      sumTotal,
      lessons.length + grammarDrills.length + radioBulletins.length + readingPieces.length,
    );
  }
});

test("one finished item per area and Level moves only its own cell", () => {
  const picks = progressAreas.map((a) => a.items.find((i) => i.level === "B1") ?? a.items[0]);
  const completed = asRecord(picks.map((p) => p.id));
  const out = progressByLevel(completed);
  for (const r of out) {
    for (const area of progressAreas) {
      const expected = picks.some((p) => p.id === area.items.find((i) => i.level === r.level)?.id)
        ? 1
        : 0;
      assert.equal(r.areas[area.key].done, expected, `${r.level}/${area.key}`);
    }
  }
});

test("unknown, Verbos and scene ids are ignored; done <= total in every cell", () => {
  const sceneIds = C.speakScenarios.map((s) => s.id);
  const allVerbIds = verbDesks.map((d) => d.id);
  const completed = asRecord([...allVerbIds, ...sceneIds, "no-such-item", "a1-ola-extra"]);
  const out = progressByLevel(completed);
  for (const r of out) {
    for (const area of progressAreas) {
      const cell = r.areas[area.key];
      assert.equal(cell.done, 0, `verb/scene/unknown ids must not count: ${r.level}/${area.key}`);
      assert.ok(cell.done <= cell.total);
    }
  }
  // And mixed with real ids the real ones still count exactly once.
  const real = asRecord([lessons[0].id, grammarDrills[0].id, radioBulletins[0].id]);
  const mixed = progressByLevel({ ...completed, ...real });
  assert.equal(mixed.find((r) => r.level === lessons[0].level).areas.lessons.done, 1);
  assert.equal(mixed.find((r) => r.level === grammarDrills[0].level).areas.grammar.done, 1);
  assert.equal(mixed.find((r) => r.level === radioBulletins[0].level).areas.radio.done, 1);
});

test("a quiz score of 0 counts; a replay counts once", () => {
  const zero = asRecord([lessons[0].id, readingPieces[0].id], () => row(0, 5));
  const out = progressByLevel(zero);
  assert.equal(out.find((r) => r.level === lessons[0].level).areas.lessons.done, 1);
  assert.equal(out.find((r) => r.level === readingPieces[0].level).areas.reading.done, 1);
  // Replay: the same id stored once (records have unique keys by construction).
  const replay = { [lessons[0].id]: row(0, 5) };
  assert.equal(
    progressByLevel(replay).find((r) => r.level === lessons[0].level).areas.lessons.done,
    1,
  );
});

test("ids are unique across Lessons, Gramática, Rádio, Uma página and Verbos", () => {
  const ids = [...lessons, ...grammarDrills, ...radioBulletins, ...readingPieces, ...verbDesks].map(
    (i) => i.id,
  );
  assert.equal(new Set(ids).size, ids.length);
});

test("merge: helper on mergeProgress(local, remote).completed is the per-cell union", () => {
  const localIds = [lessons[0].id, lessons[1].id, grammarDrills[0].id, verbDesks[0].id];
  const remoteIds = [lessons[1].id, radioBulletins[0].id, readingPieces[0].id, "unknown-id"];
  const local = {
    completed: asRecord(localIds),
    xp: 10,
    streak: 1,
    lastStudyDate: today,
    cards: {},
    floor: "A1",
  };
  const remote = {
    completed: asRecord(remoteIds),
    xp: 20,
    streak: 2,
    lastStudyDate: today,
    cards: {},
    floor: "A1",
  };
  const merged = mergeProgress(local, remote);
  const mergedIds = new Set(Object.keys(merged.completed));
  assert.ok(mergedIds.has(verbDesks[0].id), "merge keeps the union (verbs row travels too)");
  const fromMerge = progressByLevel(merged.completed);
  const fromLocal = progressByLevel(local.completed);
  const fromRemote = progressByLevel(remote.completed);
  const union = progressByLevel(asRecord([...localIds, ...remoteIds]));
  for (const [i, r] of fromMerge.entries()) {
    for (const area of progressAreas) {
      const cell = r.areas[area.key];
      assert.deepEqual(cell, union[i].areas[area.key], `union cell ${r.level}/${area.key}`);
      assert.ok(
        cell.done >= fromLocal[i].areas[area.key].done &&
          cell.done >= fromRemote[i].areas[area.key].done,
        `never below either side: ${r.level}/${area.key}`,
      );
      assert.ok(cell.done <= cell.total);
    }
  }
  // Finished on both sides counts once: dropping lessons[1] from both inputs lowers
  // its Level's cell by exactly one, not two.
  const l1level = lessons[1].level;
  const withBoth = fromMerge.find((r) => r.level === l1level).areas.lessons.done;
  const withoutShared = progressByLevel(
    asRecord(
      localIds
        .filter((id) => id !== lessons[1].id)
        .concat(remoteIds.filter((id) => id !== lessons[1].id)),
    ),
  ).find((r) => r.level === l1level).areas.lessons.done;
  assert.equal(withBoth - withoutShared, 1, "an item finished on both phones counts once");
});

test("transfer invariants: snapshot and persisted keys match; all area ids pass the schema", () => {
  useProgress.setState({
    completed: asRecord([
      lessons[0].id,
      grammarDrills[0].id,
      radioBulletins[0].id,
      readingPieces[0].id,
    ]),
    xp: 1,
    streak: 1,
    lastStudyDate: today,
    cards: {},
    savedWords: {},
    floor: "A1",
    floorUpdatedAt: null,
    hydrated: true,
    hydrationFailed: false,
  });
  const snap = useProgress.getState().snapshot();
  assert.deepEqual(Object.keys(snap).sort(), [
    "cards",
    "completed",
    "floor",
    "floorUpdatedAt",
    "lastActive", // #333
    "lastStudyDate",
    "onboarded", // #328
    "persona", // #328
    "savedWords",
    "streak",
    "theme", // #329
    "ttsEngine", // #385
    "ttsEngineExplicit", // review: explicit-choice tracking
    "weeklyGoal", // #280 (ADR 0043)
    "xp",
  ]);
  const persisted = JSON.parse(disk.get(PROGRESS_KEY)).state;
  assert.deepEqual(Object.keys(persisted).sort(), Object.keys(snap).sort(), "no new persisted key");
  // A max-profile completed map (every id of the four areas) passes the strict schema.
  const allIds = [...lessons, ...grammarDrills, ...radioBulletins, ...readingPieces].map(
    (i) => i.id,
  );
  const full = { ...snap, completed: asRecord(allIds) };
  assert.ok(
    S.transferSchema(today).safeParse({ v: 1, snapshot: full }).success,
    "every area id matches the schema's id pattern and bounds",
  );
});

test("Today parity: the helper's Lessons and Gramática cells equal the old inline counts", () => {
  const samples = [
    new Set(),
    new Set([lessons[0].id, grammarDrills[0].id, radioBulletins[0].id, readingPieces[0].id]),
    new Set([...lessons, ...grammarDrills].map((i) => i.id)),
  ];
  for (const doneIds of samples) {
    const out = progressByLevel(doneIds);
    for (const lv of levels) {
      const inLevel = lessons.filter((l) => l.level === lv.id);
      const grams = grammarDrills.filter((d) => d.level === lv.id);
      const oldDone = inLevel.filter((l) => doneIds.has(l.id)).length;
      const oldG = grams.filter((d) => doneIds.has(d.id)).length;
      const row = out.find((r) => r.level === lv.id);
      assert.equal(row.areas.lessons.done, oldDone, `lessons ${lv.id}`);
      assert.equal(row.areas.lessons.total, inLevel.length, `lessons total ${lv.id}`);
      assert.equal(row.areas.grammar.done, oldG, `grammar ${lv.id}`);
      assert.equal(row.areas.grammar.total, grams.length, `grammar total ${lv.id}`);
    }
  }
});
