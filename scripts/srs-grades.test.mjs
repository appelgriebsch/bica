/** #254: Palavras grades are again / hard / knew, intervals extend past 30
 * days, pre-existing cards grade without loss, and the Send progress schema
 * still accepts the longer intervals (caps raised, envelope stays v1).
 * Run with `bun run test` (node --test scripts/*.test.mjs). */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".srs-grades-test-"));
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
const { addDays, gradeCard, isDue } = srs;
const { transferSchema, MAX_EASE, MAX_INTERVAL, DUE_DAYS_AHEAD } = await load("src/lib/transfer-schema.ts");

const TODAY = "2026-12-05";

test("knew steps past 30 days: 1, 3, 7, 14, 30, then 90, 180, 365 (#254 AC1)", () => {
  let card;
  const seen = [];
  for (let i = 0; i < 8; i++) {
    card = gradeCard(card, "knew", TODAY);
    seen.push(card.interval);
  }
  assert.deepEqual(seen, [1, 3, 7, 14, 30, 90, 180, 365]);
  assert.ok(seen.some((n) => n > 30), "intervals must extend past 30 days");
  assert.equal(card.due, addDays(TODAY, 365));
  assert.ok(!isDue(card, TODAY));
});

test("again resets and counts a lapse; hard keeps ease and grows ×1.2", () => {
  const base = { interval: 14, ease: 4, due: addDays(TODAY, 14), reps: 3, lapses: 0 };
  const again = gradeCard(base, "again", TODAY);
  assert.equal(again.interval, 0);
  assert.equal(again.ease, 0);
  assert.equal(again.due, TODAY);
  assert.equal(again.lapses, 1);
  assert.equal(again.reps, 3);

  const hard = gradeCard(base, "hard", TODAY);
  assert.equal(hard.ease, 4, "hard keeps the ease");
  assert.equal(hard.interval, 17, "14 × 1.2 rounded");
  assert.equal(hard.reps, 4);
  assert.equal(hard.due, addDays(TODAY, 17));

  const knew = gradeCard(base, "knew", TODAY);
  assert.equal(knew.ease, 5);
  assert.equal(knew.interval, 30);
});

test("#383: hard always grows the interval, even from 0, 1, 2 (monotonic)", () => {
  // A new card (interval 0) graded "hard" must not stay at interval 1 forever.
  let card;
  card = gradeCard(card, "hard", TODAY);
  assert.equal(card.interval, 1, "first hard on a new card gives interval 1");
  const first = card.interval;
  card = gradeCard(card, "hard", TODAY);
  assert.ok(card.interval > first, `hard must grow: ${first} → ${card.interval}`);
  const second = card.interval;
  card = gradeCard(card, "hard", TODAY);
  assert.ok(card.interval > second, `hard must keep growing: ${second} → ${card.interval}`);

  // Explicit low-interval cards must also grow.
  for (const start of [0, 1, 2]) {
    const base = { interval: start, ease: 0, due: TODAY, reps: 0, lapses: 0 };
    const next = gradeCard(base, "hard", TODAY);
    assert.ok(
      next.interval > start,
      `hard on interval ${start} must grow, got ${next.interval}`,
    );
  }
});

test("pre-#254 cards migrate without loss and keep grading", () => {
  // a card written by the old binary grader: ease 5 (the old cap), interval 30
  const old = { interval: 30, ease: 5, due: addDays(TODAY, 30), reps: 9, lapses: 2 };
  const next = gradeCard(old, "knew", TODAY);
  assert.equal(next.ease, 6);
  assert.equal(next.interval, 90);
  assert.equal(next.reps, 10);
  assert.equal(next.lapses, 2, "lapses preserved");
  assert.equal(next.due, addDays(TODAY, 90));
});

test("the Send progress schema still accepts the longer cards (#254 AC2)", () => {
  assert.ok(MAX_INTERVAL >= 365 && MAX_EASE >= 8 && DUE_DAYS_AHEAD >= 365);
  const schema = transferSchema("2026-12-05");
  const base = {
    v: 1,
    snapshot: {
      completed: {},
      xp: 0,
      streak: 0,
      lastStudyDate: null,
      floor: "A1",
    },
  };
  const card = { interval: 365, ease: 8, due: addDays("2026-12-05", 365), reps: 8, lapses: 1 };
  const env = schema.safeParse({
    ...base,
    snapshot: { ...base.snapshot, cards: { "vocab:cafe": card } },
  });
  assert.ok(env.success, JSON.stringify(env.success ? null : env.error.issues));
  // and an old card still validates
  const oldEnv = schema.safeParse({
    ...base,
    snapshot: {
      ...base.snapshot,
      cards: { "vocab:cafe": { interval: 30, ease: 5, due: addDays("2026-12-05", 30), reps: 9, lapses: 2 } },
    },
  });
  assert.ok(oldEnv.success);
});

test("the review UI offers Again / Hard / I know this", () => {
  const src = readFileSync(join(root, "src/routes/review.tsx"), "utf8");
  assert.match(src, /onGrade\("again"\)/);
  assert.match(src, /onGrade\("hard"\)/);
  assert.match(src, /onGrade\("knew"\)/);
  assert.match(src, /grade === "again" && current\.seen < 1/);
});
