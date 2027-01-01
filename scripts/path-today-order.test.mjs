/** #423: permanent guard pin — the flat lessons array must stay unit-contiguous
 * per level, so Today's "next" lesson (firstIncomplete, src/data/curriculum.ts:427)
 * and the lesson player's Next chain (nextLesson, src/data/curriculum.ts:389)
 * agree with the Path page (src/routes/path.tsx: levels -> units -> lessons
 * filtered by unitId, all in array order). The Path page groups by unit; Today
 * and Next walk the flat array directly. These sequences disagree wherever the
 * flat array interleaves units. Each test below asserts the sequences agree.
 * Run with: node --test scripts/path-today-order.test.mjs */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".path-today-order-test-"));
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
    .outputText.replace(/from "(@\/|\.?\/)([^"]+)"/g, (_, lead, p) => {
      const base = lead === "@/" ? `src/${p}` : join(dirname(file), lead + p);
      const dep = [".ts", ".tsx"].map((e) => base + e).find((f) => existsSync(join(root, f)));
      return `from "${pathToFileURL(compile(dep)).href}"`;
    });
  writeFileSync(dest, out);
  return dest;
}
const load = (file) => import(pathToFileURL(compile(file)).href);

const { lessons, levels, units, firstIncomplete, nextLesson, cefrRank } = await load("src/data/curriculum.ts");

/** The exact sequence path.tsx renders: levels, then units (array order),
 * then the unit's lessons (array order). */
const pathSequence = levels.flatMap((lv) =>
  units
    .filter((u) => u.level === lv.id)
    .flatMap((u) => lessons.filter((l) => l.unitId === u.id)),
);

test("Today's next-lesson sequence matches the Path sequence, at every start floor", () => {
  for (const floor of ["A1", "A2", "B1", "B2", "C1", "C2"]) {
    const completed = new Set();
    const pool = pathSequence.filter((l) => cefrRank[l.level] >= cefrRank[floor]);
    for (const expected of pool) {
      const offered = firstIncomplete(completed, floor);
      assert.equal(
        offered.id,
        expected.id,
        `floor ${floor}: Path offers "${expected.id}" next, but Today offers "${offered.id}" ` +
          `(completed so far: ${[...completed].join(", ") || "none"})`,
      );
      completed.add(expected.id);
    }
  }
});

test("the lesson player's Next chain matches the Path sequence", () => {
  for (let i = 0; i < pathSequence.length - 1; i++) {
    const current = pathSequence[i];
    const expectedNext = pathSequence[i + 1];
    const actualNext = nextLesson(current.id);
    assert.equal(
      actualNext?.id,
      expectedNext.id,
      `Path shows "${expectedNext.id}" after "${current.id}", but the Next button chain gives "${actualNext?.id}"`,
    );
  }
});

test("the flat lessons array never returns to an earlier unit within a level", () => {
  for (const lv of levels) {
    const unitRank = new Map(
      units.filter((u) => u.level === lv.id).map((u, i) => [u.id, i]),
    );
    const levelLessons = lessons.filter((l) => l.level === lv.id);
    let maxRank = -1;
    for (const lesson of levelLessons) {
      const rank = unitRank.get(lesson.unitId);
      assert.ok(
        rank >= maxRank,
        `${lv.id}: "${lesson.id}" (unit ${lesson.unitId}, block ${rank}) appears after ` +
          `a later unit block ${maxRank} in the flat array — Today/Next jump back`,
      );
      maxRank = Math.max(maxRank, rank);
    }
  }
});
