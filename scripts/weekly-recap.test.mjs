/** #280 (ADR 0043): weekly recap derivation, lastGraded on cards, the personal
 * weekly goal in the progress store, and the transfer-schema acceptance of the
 * two new optional fields. Run with `bun run test`. */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".weekly-recap-test-"));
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

const srs = await load("src/lib/srs.ts");
const { addDays, gradeCard } = srs;
const recap = await load("src/lib/weekly-recap.ts");
const { WEEK_DAYS, weekStartKey, weeklyRecap } = recap;
const { transferSchema } = await load("src/lib/transfer-schema.ts");
const store = await load("src/lib/progress-store.ts");
const { useProgress, mergeProgress } = store;

const TODAY = "2026-12-05";

test("gradeCard stamps lastGraded on every grade; pre-#280 cards grade without loss", () => {
  for (const grade of ["again", "hard", "knew"]) {
    const card = gradeCard(undefined, grade, TODAY);
    assert.equal(card.lastGraded, TODAY, grade);
  }
  const old = { interval: 7, ease: 3, due: addDays(TODAY, 7), reps: 2, lapses: 0 };
  const graded = gradeCard(old, "knew", TODAY);
  assert.equal(graded.lastGraded, TODAY);
  assert.equal(graded.reps, 3);
});

test("weekStartKey: the window is the last 7 days including today", () => {
  assert.equal(WEEK_DAYS, 7);
  assert.equal(weekStartKey(TODAY), "2026-11-29");
  assert.equal(weekStartKey(TODAY), addDays(TODAY, -6));
});

test("weeklyRecap counts lessons, reviews and distinct session days inside the window", () => {
  const completed = {
    a: { completedAt: "2026-12-05T10:00:00.000Z" }, // today
    b: { completedAt: "2026-11-29T08:00:00.000Z" }, // window start, included
    c: { completedAt: "2026-11-28T23:00:00.000Z" }, // day 8, excluded
    d: { completedAt: "2026-12-06T00:00:00.000Z" }, // future, excluded
  };
  const cards = {
    "a1:ola": { lastGraded: TODAY },
    "a1:adeus": { lastGraded: "2026-11-30" },
    "a1:sim": { lastGraded: "2026-11-28" }, // outside
    "a1:nao": {}, // never graded
  };
  const r = weeklyRecap(completed, cards, TODAY);
  assert.equal(r.start, "2026-11-29");
  assert.equal(r.end, TODAY);
  assert.equal(r.lessons, 2);
  assert.equal(r.reviews, 2);
  assert.deepEqual([...new Set([TODAY, "2026-11-29", "2026-11-30"])].sort(), [
    "2026-11-29",
    "2026-11-30",
    TODAY,
  ]);
  assert.equal(r.sessionDays, 3, "one session per day, lessons and reviews together");
  assert.deepEqual(weeklyRecap({}, {}, TODAY), {
    start: "2026-11-29",
    end: TODAY,
    lessons: 0,
    reviews: 0,
    sessionDays: 0,
  });
});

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
    ...over,
  };
}

test("setWeeklyGoal clamps to 1..7 and clears on 0/null; snapshot carries it", () => {
  const s = useProgress.getState();
  s.setWeeklyGoal(3);
  assert.equal(useProgress.getState().weeklyGoal, 3);
  s.setWeeklyGoal(99);
  assert.equal(useProgress.getState().weeklyGoal, WEEK_DAYS);
  s.setWeeklyGoal(0);
  assert.equal(useProgress.getState().weeklyGoal, null);
  s.setWeeklyGoal(null);
  assert.equal(useProgress.getState().weeklyGoal, null);
  s.setWeeklyGoal(5);
  assert.equal(useProgress.getState().snapshot().weeklyGoal, 5);
  s.setWeeklyGoal(null);
});

test("mergeProgress: a goal set locally wins, otherwise the remote goal is adopted", () => {
  assert.equal(mergeProgress(snap({ weeklyGoal: 2 }), snap({ weeklyGoal: 4 })).weeklyGoal, 2);
  assert.equal(mergeProgress(snap({ weeklyGoal: null }), snap({ weeklyGoal: 4 })).weeklyGoal, 4);
  assert.equal(mergeProgress(snap(), snap()).weeklyGoal, null);
  // lastGraded rides along with whichever card row wins the merge.
  const card = {
    interval: 1,
    ease: 1,
    due: addDays(TODAY, 1),
    reps: 1,
    lapses: 0,
    lastGraded: TODAY,
  };
  const merged = mergeProgress(snap(), snap({ cards: { "a1:ola": card } }));
  assert.equal(merged.cards["a1:ola"].lastGraded, TODAY);
});

test("transfer schema accepts the new optional fields and still accepts the old shape", () => {
  const schema = transferSchema(TODAY);
  const { weeklyGoal: _omit, ...oldSnap } = snap();
  const oldShape = schema.parse({ v: 1, snapshot: oldSnap });
  assert.equal(oldShape.snapshot.weeklyGoal, undefined);
  const withGoal = schema.parse({
    v: 1,
    snapshot: snap({
      weeklyGoal: 3,
      cards: {
        "a1:ola": {
          interval: 1,
          ease: 1,
          due: addDays(TODAY, 1),
          reps: 1,
          lapses: 0,
          lastGraded: TODAY,
        },
      },
    }),
  });
  assert.equal(withGoal.snapshot.weeklyGoal, 3);
  assert.equal(withGoal.snapshot.cards["a1:ola"].lastGraded, TODAY);
  assert.equal(schema.safeParse({ v: 1, snapshot: snap({ weeklyGoal: 8 }) }).success, false);
  assert.equal(
    schema.safeParse({
      v: 1,
      snapshot: snap({
        cards: {
          "a1:ola": {
            interval: 1,
            ease: 1,
            due: addDays(TODAY, 1),
            reps: 1,
            lapses: 0,
            lastGraded: addDays(TODAY, 2),
          },
        },
      }),
    }).success,
    false,
    "lastGraded in the future is rejected",
  );
});
