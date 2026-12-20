/** #336 (ADR 0051): the DEPLE C1 practice set mirrors the CIPLE A2 / DEPLE B1
 * pattern — written set at C1 unlocked after Nível C1 concluído (timed, offline,
 * weaker-part result), a listening set played twice with reading fallback, three
 * C1 oral examPractice Scenes, and the Practice card. All labelled practice.
 * Run with `bun run test`. */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".ciple-c1-test-"));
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

const { cipleSetC1, cipleSet, cipleSetB1 } = await load("src/data/ciple.ts");
const { cipleListeningSetC1 } = await load("src/data/ciple-listening.ts");
const { readingPieces, speakScenarios, isLevelComplete, lessons } = await load(
  "src/data/curriculum.ts",
);

test("the C1 set is C1, timed, titled DEPLE C1, labelled as practice (#336 AC1)", () => {
  assert.equal(cipleSetC1.level, "C1");
  assert.ok(cipleSetC1.minutes > 0, "has a total minutes timer");
  assert.equal(cipleSetC1.title, "DEPLE C1 practice");
  assert.match(cipleSetC1.practiceLabel, /prática/i);
  assert.match(cipleSetC1.practiceLabel, /não é o exame oficial/i);
  assert.equal(cipleSetC1.listeningRoute, "/ciple/c1-listening");
  assert.notEqual(cipleSetC1.id, cipleSet.id, "distinct from A2");
  assert.notEqual(cipleSetC1.id, cipleSetB1.id, "distinct from B1");
});

test("reading part: four C1 pieces, quiz >= 3, none a task (#336 AC1)", () => {
  assert.equal(cipleSetC1.readingIds.length, 4);
  for (const id of cipleSetC1.readingIds) {
    const p = readingPieces.find((x) => x.id === id);
    assert.ok(p, `${id} does not resolve`);
    assert.equal(p.level, "C1", `${id} level`);
    assert.notEqual(p.kind, "task", `${id} must not be a writing task`);
    assert.ok(p.quiz.length >= 3, `${id}: quiz too small`);
    assert.ok(p.paragraphs.length > 0, `${id}: no content`);
  }
});

test("writing part: C1 task items with model, checklist and practice label (#336 AC2)", () => {
  assert.ok(cipleSetC1.taskIds.length >= 2, "at least two writing tasks");
  for (const id of cipleSetC1.taskIds) {
    const p = readingPieces.find((x) => x.id === id);
    assert.ok(p?.task, `${id} is not a task item`);
    assert.equal(p.level, "C1", id);
    assert.ok(p.task.model.pt.length > 40, `${id}: model answer missing`);
    assert.ok(p.task.model.en.length > 40, `${id}: model translation missing`);
    assert.ok(p.task.checklist.length >= 3, `${id}: self-check too small`);
    assert.match(p.task.practiceLabel, /not an official/i);
  }
});

test("the C1 routes gate on Level C1 and keep the practice label (#336 AC5)", () => {
  const setRoute = readFileSync(join(root, "src/routes/ciple/c1.tsx"), "utf8");
  assert.match(setRoute, /<CipleSetPage set=\{cipleSetC1\} \/>/);
  const listenRoute = readFileSync(join(root, "src/routes/ciple/c1-listening.tsx"), "utf8");
  assert.match(listenRoute, /<CipleListeningPage set=\{cipleListeningSetC1\} \/>/);
  const page = readFileSync(join(root, "src/components/ciple-set-page.tsx"), "utf8");
  assert.match(page, /isLevelComplete\(completed, set\.level\)/);
  assert.match(page, /Locked until Level \{set\.level\} is complete/);
  assert.equal(isLevelComplete({}, "C1"), false);
  assert.equal(
    isLevelComplete(
      Object.fromEntries(lessons.filter((l) => l.level === "C1").map((l) => [l.id, 1])),
      "C1",
    ),
    true,
    "gate really unlocks after C1",
  );
});

test("listening set: six C1 items, each with text, translation and a question (#336 AC4)", () => {
  assert.equal(cipleListeningSetC1.level, "C1");
  assert.equal(cipleListeningSetC1.title, "DEPLE C1 listening practice");
  assert.equal(cipleListeningSetC1.backRoute, "/ciple/c1");
  assert.match(cipleListeningSetC1.practiceLabel, /não é o exame oficial/i);
  assert.ok(cipleListeningSetC1.items.length >= 6, "at least 6 items");
  const ids = cipleListeningSetC1.items.map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate item ids");
  for (const item of cipleListeningSetC1.items) {
    assert.ok(item.text.trim().length > 40, `${item.id}: text too short`);
    assert.ok(item.translation.trim().length > 40, `${item.id}: transcript missing`);
    assert.ok(item.question.options.length >= 4 && item.question.explain, `${item.id}: question`);
  }
});

test("three C1 oral examPractice Scenes with the examiner, você register (#336 AC3)", () => {
  const ids = ["exame-c1-identificacao", "exame-c1-simulacao", "exame-c1-atualidade"];
  for (const id of ids) {
    const s = speakScenarios.find((x) => x.id === id);
    assert.ok(s, `${id} missing`);
    assert.equal(s.level, "C1", id);
    assert.equal(s.register, "você", id);
    assert.equal(s.examPractice, true, id);
    assert.match(s.setting, /DEPLE C1 oral exam/i, id);
    assert.match(s.setting, /Prática, não é o exame oficial/i, id);
    assert.ok(s.goals.length >= 3 && s.openerPt && s.openerEn, id);
  }
});

test("Practice links the C1 set (#336 AC7)", () => {
  const src = readFileSync(join(root, "src/routes/practice.tsx"), "utf8");
  assert.match(src, /to="\/ciple\/c1"/);
  assert.match(src, /locked until C1/);
  assert.match(src, /DEPLE C1/);
});

test("GLOSSARY.md names the DEPLE C1 set (#336 AC8)", () => {
  const glossary = readFileSync(join(root, "GLOSSARY.md"), "utf8");
  assert.match(glossary, /DEPLE C1/);
  assert.match(glossary, /\/ciple\/c1/);
});

test("ADR 0051 exists and references #336 (#336 AC9)", () => {
  const adr = readFileSync(join(root, "docs/adr/0051-diple-c1-practice-set.md"), "utf8");
  assert.match(adr, /#336/);
  assert.match(adr, /DEPLE C1/);
});
