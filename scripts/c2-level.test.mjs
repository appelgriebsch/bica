/** #364 (ADR 0051): C2 as the sixth CEFR level — CefrLevel includes "C2", cefrRank,
 * levels and units carry C2 entries, and every content area (lessons, grammar drills,
 * rádio bulletins, reading pieces, verb desks) has at least one C2 item. UI strings
 * say "A1 through C2" / "A1 to C2". GLOSSARY.md Level term says A1–C2.
 * Run with `bun run test` (node --test scripts/*.test.mjs). */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".c2-level-test-"));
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

const C = await load("src/data/curriculum.ts");
const { cefrRank, levels, units, lessonsForLevel, grammarForLevel, verbsForLevel, radioBulletins, readingPieces, progressByLevel } = C;

test("cefrRank includes C2 as the highest rank", () => {
  assert.equal(cefrRank.C2, 5, "cefrRank.C2 must be 5");
  assert.equal(Object.keys(cefrRank).length, 6, "cefrRank must have 6 levels");
});

test("levels array includes a C2 entry", () => {
  const c2 = levels.find((l) => l.id === "C2");
  assert.ok(c2, "levels must include a C2 entry");
  assert.ok(c2.title.length > 0, "C2 level must have a title");
  assert.ok(c2.blurb.length > 0, "C2 level must have a blurb");
  assert.equal(levels.length, 6, "levels must have 6 entries");
});

test("units array includes at least one C2 unit", () => {
  const c2Units = units.filter((u) => u.level === "C2");
  assert.ok(c2Units.length >= 1, "units must include at least one C2 unit");
  for (const u of c2Units) {
    assert.ok(u.id.length > 0, "C2 unit must have an id");
    assert.ok(u.title.length > 0, "C2 unit must have a title");
    assert.ok(u.titlePt.length > 0, "C2 unit must have a titlePt");
  }
});

test("there are at least 3 C2 lessons", () => {
  const c2Lessons = lessonsForLevel("C2");
  assert.ok(c2Lessons.length >= 3, `expected >=3 C2 lessons, got ${c2Lessons.length}`);
  for (const l of c2Lessons) {
    assert.equal(l.level, "C2");
    assert.ok(l.sections.length >= 5, `${l.id} must have at least 5 sections`);
    assert.ok(l.quiz.length >= 6, `${l.id} must have at least 6 quiz questions`);
    const vocabSection = l.sections.find((s) => s.type === "vocab");
    assert.ok(vocabSection, `${l.id} must have a vocab section`);
    assert.ok(vocabSection.items.length >= 7, `${l.id} vocab must have >=7 items`);
  }
});

test("there are at least 3 C2 grammar drills", () => {
  const c2Drills = grammarForLevel("C2");
  assert.ok(c2Drills.length >= 3, `expected >=3 C2 grammar drills, got ${c2Drills.length}`);
  for (const d of c2Drills) {
    assert.equal(d.level, "C2");
    assert.ok(d.quiz.length >= 6, `${d.id} must have at least 6 quiz questions`);
    assert.ok(Array.isArray(d.srsItems) && d.srsItems.length > 0, `${d.id} must declare srsItems`);
  }
});

test("there is at least 1 C2 rádio bulletin", () => {
  const c2Radio = radioBulletins.filter((b) => b.level === "C2");
  assert.ok(c2Radio.length >= 1, `expected >=1 C2 rádio bulletin, got ${c2Radio.length}`);
  for (const b of c2Radio) {
    assert.ok(b.script.length > 0, `${b.id} must have a script`);
    assert.ok(b.translation.length > 0, `${b.id} must have a translation`);
    assert.ok(b.quiz.length >= 5, `${b.id} must have at least 5 quiz questions`);
  }
});

test("there is at least 1 C2 reading piece", () => {
  const c2Reading = readingPieces.filter((p) => p.level === "C2");
  assert.ok(c2Reading.length >= 1, `expected >=1 C2 reading piece, got ${c2Reading.length}`);
  for (const p of c2Reading) {
    assert.ok(p.paragraphs.length >= 3, `${p.id} must have at least 3 paragraphs`);
    assert.ok(p.notes.length >= 1, `${p.id} must have at least 1 note`);
    assert.ok(p.quiz.length >= 5, `${p.id} must have at least 5 quiz questions`);
  }
});

test("there is at least 1 C2 verb desk", () => {
  const c2Verbs = verbsForLevel("C2");
  assert.ok(c2Verbs.length >= 1, `expected >=1 C2 verb desk, got ${c2Verbs.length}`);
  for (const v of c2Verbs) {
    assert.ok(v.verbs.length >= 1, `${v.id} must have at least 1 verb entry`);
    assert.ok(v.quiz.length >= 5, `${v.id} must have at least 5 quiz questions`);
  }
});

test("progressByLevel includes C2", () => {
  const progress = progressByLevel(new Set());
  const c2 = progress.find((p) => p.level === "C2");
  assert.ok(c2, "progressByLevel must include C2");
  assert.equal(progress.length, 6, "progressByLevel must return 6 levels");
});

test("UI strings reference C2, not C1 as the top level", () => {
  const pathTsx = readFileSync(join(root, "src/routes/path.tsx"), "utf8");
  assert.ok(pathTsx.includes("A1 through C2"), "path.tsx must say 'A1 through C2'");
  assert.ok(!pathTsx.includes("A1 through C1"), "path.tsx must not say 'A1 through C1'");

  const rootTsx = readFileSync(join(root, "src/routes/__root.tsx"), "utf8");
  assert.ok(rootTsx.includes("A1 to C2"), "__root.tsx must say 'A1 to C2'");
  assert.ok(!rootTsx.includes("A1 to C1"), "__root.tsx must not say 'A1 to C1'");

  const grammarTsx = readFileSync(join(root, "src/routes/grammar/index.tsx"), "utf8");
  assert.ok(grammarTsx.includes("A1 through C2"), "grammar/index.tsx must say 'A1 through C2'");
  assert.ok(!grammarTsx.includes("A1 through C1"), "grammar/index.tsx must not say 'A1 through C1'");
});

test("GLOSSARY.md Level term says A1–C2", () => {
  const glossary = readFileSync(join(root, "GLOSSARY.md"), "utf8");
  assert.ok(glossary.includes("A1–C2"), "GLOSSARY.md must reference A1–C2");
  const levelSection = glossary.match(/## Level\n\n([^\n]+)/);
  assert.ok(levelSection, "GLOSSARY.md must have a Level section");
  assert.ok(levelSection[1].includes("A1–C2"), "Level section must say A1–C2");
});
