/** #279 (ADR 0046): the DEPLE B1 practice set mirrors the CIPLE A2 pattern —
 * written set at B1/100 min unlocked after Nível B1 concluído (timed, offline,
 * weaker-part result), a listening set played twice with reading fallback, three
 * B1 oral examPractice Scenes, and the Practice card. All labelled practice.
 * Run with `bun run test`. */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".ciple-b1-test-"));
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

const { cipleSetB1, cipleSet } = await load("src/data/ciple.ts");
const { cipleListeningSetB1 } = await load("src/data/ciple-listening.ts");
const { readingPieces, speakScenarios, isLevelComplete, lessons } = await load(
  "src/data/curriculum.ts",
);

test("the B1 set is B1, 100 minutes, titled DEPLE B1, labelled as practice (#279 AC1)", () => {
  assert.equal(cipleSetB1.level, "B1");
  assert.equal(cipleSetB1.minutes, 100);
  assert.equal(cipleSetB1.title, "DEPLE B1 practice");
  assert.match(cipleSetB1.practiceLabel, /prática/i);
  assert.match(cipleSetB1.practiceLabel, /não é o exame oficial/i);
  assert.equal(cipleSetB1.listeningRoute, "/ciple/b1-listening");
  assert.notEqual(cipleSetB1.id, cipleSet.id, "sets are distinct");
});

test("reading part: four B1 pieces, quiz >= 3, none a task; new pieces carry a rewrite item (#255)", () => {
  assert.equal(cipleSetB1.readingIds.length, 4);
  for (const id of cipleSetB1.readingIds) {
    const p = readingPieces.find((x) => x.id === id);
    assert.ok(p, `${id} does not resolve`);
    assert.equal(p.level, "B1", `${id} level`);
    assert.notEqual(p.kind, "task", `${id} must not be a writing task`);
    assert.ok(p.quiz.length >= 3, `${id}: quiz too small`);
    assert.ok(p.translation !== undefined || p.paragraphs.length > 0, `${id}: no content`);
  }
  const newPieces = cipleSetB1.readingIds
    .map((id) => readingPieces.find((x) => x.id === id))
    .filter((p) => p.id.endsWith("-b1"));
  assert.equal(newPieces.length, 2, "two new B1 pieces");
  for (const p of newPieces) {
    assert.ok(
      p.quiz.some((q) => q.kind === "rewrite" && q.startWith && q.accept?.length),
      `${p.id}: needs a DIPLE part III style rewrite question`,
    );
  }
});

test("writing part: two B1 task items with model, checklist and practice label (#279 AC1)", () => {
  assert.equal(cipleSetB1.taskIds.length, 2);
  for (const id of cipleSetB1.taskIds) {
    const p = readingPieces.find((x) => x.id === id);
    assert.ok(p?.task, `${id} is not a task item`);
    assert.equal(p.level, "B1", id);
    assert.ok(p.task.model.pt.length > 40, `${id}: model answer missing`);
    assert.ok(p.task.model.en.length > 40, `${id}: model translation missing`);
    assert.ok(p.task.checklist.length >= 3, `${id}: self-check too small`);
    assert.match(p.task.practiceLabel, /not an official/i);
  }
});

test("the B1 routes gate on Level B1 and keep the practice label (#279 AC1/AC3)", () => {
  const setRoute = readFileSync(join(root, "src/routes/ciple/b1.tsx"), "utf8");
  assert.match(setRoute, /<CipleSetPage set=\{cipleSetB1\} \/>/);
  const listenRoute = readFileSync(join(root, "src/routes/ciple/b1-listening.tsx"), "utf8");
  assert.match(listenRoute, /<CipleListeningPage set=\{cipleListeningSetB1\} \/>/);
  const page = readFileSync(join(root, "src/components/ciple-set-page.tsx"), "utf8");
  assert.match(page, /isLevelComplete\(completed, set\.level\)/);
  assert.match(page, /Locked until Level \{set\.level\} is complete/);
  assert.match(page, /The weaker part is/);
  const listenPage = readFileSync(join(root, "src/components/ciple-listening-page.tsx"), "utf8");
  assert.match(listenPage, /Play twice/);
  assert.match(listenPage, /Reading set instead/);
  assert.equal(isLevelComplete({}, "B1"), false);
  assert.equal(
    isLevelComplete(
      Object.fromEntries(lessons.filter((l) => l.level === "B1").map((l) => [l.id, 1])),
      "B1",
    ),
    true,
    "gate really unlocks after B1",
  );
});

test("listening set: six B1 items, each with text, translation and a question (#279 AC2)", () => {
  assert.equal(cipleListeningSetB1.level, "B1");
  assert.equal(cipleListeningSetB1.title, "DEPLE B1 listening practice");
  assert.equal(cipleListeningSetB1.backRoute, "/ciple/b1");
  assert.match(cipleListeningSetB1.practiceLabel, /não é o exame oficial/i);
  assert.ok(cipleListeningSetB1.items.length >= 6, "at least 6 items");
  const ids = cipleListeningSetB1.items.map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate item ids");
  for (const item of cipleListeningSetB1.items) {
    assert.ok(item.text.trim().length > 40, `${item.id}: text too short`);
    assert.ok(item.translation.trim().length > 40, `${item.id}: transcript missing`);
    assert.ok(item.question.options.length >= 4 && item.question.explain, `${item.id}: question`);
  }
});

test("three B1 oral examPractice Scenes with the examiner, você register (#279 AC2)", () => {
  const ids = ["exame-b1-identificacao", "exame-b1-simulacao", "exame-b1-atualidade"];
  for (const id of ids) {
    const s = speakScenarios.find((x) => x.id === id);
    assert.ok(s, `${id} missing`);
    assert.equal(s.level, "B1", id);
    assert.equal(s.register, "você", id);
    assert.equal(s.examPractice, true, id);
    assert.match(s.setting, /DEPLE B1 oral exam/i, id);
    assert.match(s.setting, /Prática, não é o exame oficial/i, id);
    assert.ok(s.goals.length >= 3 && s.openerPt && s.openerEn, id);
  }
});

test("Practice links both sets", () => {
  const src = readFileSync(join(root, "src/routes/practice.tsx"), "utf8");
  assert.match(src, /to="\/ciple"/);
  assert.match(src, /to="\/ciple\/b1"/);
  assert.match(src, /locked until B1/);
});
