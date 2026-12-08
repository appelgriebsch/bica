/** #226: the CIPLE A2 practice set — composed of real Uma página pieces
 * (two notices + two short texts for reading, two `task` items for writing),
 * unlocked after Level A2, labelled as practice, with an optional 75-minute
 * timer, and a result that names the weaker part.
 * Run with `bun run test` (node --test scripts/*.test.mjs). */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".ciple-set-test-"));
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

const { cipleSet } = await load("src/data/ciple.ts");
const { readingPieces, isLevelComplete, lessons } = await load("src/data/curriculum.ts");

test("the set is A2, 75 minutes, and labelled as practice (#226)", () => {
  assert.equal(cipleSet.level, "A2");
  assert.equal(cipleSet.minutes, 75);
  assert.match(cipleSet.practiceLabel, /prática/i);
  assert.match(cipleSet.practiceLabel, /não é o exame oficial/i);
});

test("reading part: two notices + two short texts, all real A2 pieces", () => {
  assert.equal(cipleSet.readingIds.length, 4);
  const pieces = cipleSet.readingIds.map((id) => readingPieces.find((p) => p.id === id));
  for (const p of pieces) {
    assert.ok(p, "reading id does not resolve");
    assert.ok(p.level === "A2" || p.level === "A1", `${p.id} is above A2`);
    assert.notEqual(p.kind, "task", `${p.id} must not be a writing task`);
    assert.ok(p.quiz.length >= 3, `${p.id}: quiz too small`);
  }
  assert.equal(pieces.filter((p) => p.kind === "notice").length, 2, "need two notices");
  assert.equal(
    pieces.filter((p) => p.kind === "message").length,
    2,
    "need two short texts (messages)",
  );
});

test("writing part: exactly two task items, each with model + self-check", () => {
  assert.equal(cipleSet.taskIds.length, 2);
  for (const id of cipleSet.taskIds) {
    const p = readingPieces.find((x) => x.id === id);
    assert.ok(p?.task, `${id} is not a task item`);
    assert.equal(p.level, "A2");
    assert.ok(p.task.model.pt.length > 40, `${id}: model answer missing`);
    assert.ok(p.task.checklist.length >= 3, `${id}: self-check too small`);
    assert.match(p.task.practiceLabel, /not an official/i);
  }
});

test("the set route gates on Level A2 and names the weaker part (#226 AC1/AC3)", () => {
  // #279: the runner moved to the shared component; the A2 route is a thin wrapper.
  const route = readFileSync(join(root, "src/routes/ciple/index.tsx"), "utf8");
  assert.match(route, /<CipleSetPage set=\{cipleSet\} \/>/);
  const src = readFileSync(join(root, "src/components/ciple-set-page.tsx"), "utf8");
  assert.match(src, /isLevelComplete\(completed, set\.level\)/);
  assert.match(src, /Locked until Level \{set\.level\} is complete/);
  assert.match(src, /The weaker part is/);
  // #292: A2 keeps one timer for the whole set, labelled "Timer · 75 min".
  assert.match(src, /Timer · \$\{set\.minutes\} min/);
  assert.equal(cipleSet.partMinutes, undefined, "A2 has no per-part minutes (#292)");
  // gate really works: no A2 lessons completed -> locked
  assert.equal(isLevelComplete({}, "A2"), false);
  assert.equal(isLevelComplete(Object.fromEntries(lessons.filter((l) => l.level === "A2").map((l) => [l.id, 1])), "A2"), true);
});

test("Practice links to the set", () => {
  const src = readFileSync(join(root, "src/routes/practice.tsx"), "utf8");
  assert.match(src, /to="\/ciple"/);
});
