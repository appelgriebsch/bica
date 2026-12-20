/** #367 (EPIC): C1+B2 content expansion. Validates the new content added across
 * sub-tickets #368–#375: lesson/unit counts per level, grammar drills with
 * srsItems, rádio bulletins with quiz, reading pieces with quiz, and Conversas
 * scenarios with required fields. Run with `bun run test`. */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".epic-367-test-"));
after(() => rmSync(tmp, { recursive: true, force: true }));
const compiled = new Map();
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
const {
  units,
  lessons,
  grammarDrills,
  radioBulletins,
  readingPieces,
  speakScenarios,
  lessonsForLevel,
  grammarForLevel,
  getLesson,
  getBulletin,
  getReading,
  getGrammar,
} = C;

// ---- #368: C1 walking skeleton ----

test("#368: a second C1 unit exists (c1-depth) alongside c1-speed", () => {
  const c1Units = units.filter((u) => u.level === "C1");
  assert.ok(c1Units.length >= 2, `expected >=2 C1 units, got ${c1Units.length}`);
  assert.ok(c1Units.some((u) => u.id === "c1-depth"), "c1-depth unit missing");
});

test("#368: C1 has at least 4 lessons (3 existing + 1 walking skeleton)", () => {
  const c1 = lessonsForLevel("C1");
  assert.ok(c1.length >= 4, `expected >=4 C1 lessons, got ${c1.length}`);
});

test("#368: the walking-skeleton C1 lesson has full sections and 6-8 quiz questions", () => {
  const lesson = getLesson("c1-literaria");
  assert.ok(lesson, "c1-literaria lesson missing");
  assert.equal(lesson.level, "C1");
  const sectionTypes = lesson.sections.map((s) => s.type);
  for (const required of ["intro", "vocab", "grammar", "dialogue", "culture"]) {
    assert.ok(sectionTypes.includes(required), `missing section type: ${required}`);
  }
  assert.ok(
    lesson.quiz.length >= 6 && lesson.quiz.length <= 8,
    `quiz must have 6-8 questions, got ${lesson.quiz.length}`,
  );
});

// ---- #369: C1 lessons wave ----

test("#369: C1 reaches 8 lessons total", () => {
  const c1 = lessonsForLevel("C1");
  assert.equal(c1.length, 8, `expected 8 C1 lessons, got ${c1.length}`);
});

test("#369: the 4 new C1 lessons exist with full sections and 6-8 quiz questions", () => {
  const ids = ["c1-escrita-formal", "c1-filosofia", "c1-profissional", "c1-media"];
  for (const id of ids) {
    const lesson = getLesson(id);
    assert.ok(lesson, `${id} missing`);
    assert.equal(lesson.level, "C1", `${id} level`);
    const sectionTypes = lesson.sections.map((s) => s.type);
    for (const required of ["intro", "vocab", "grammar", "dialogue", "culture"]) {
      assert.ok(sectionTypes.includes(required), `${id} missing section: ${required}`);
    }
    assert.ok(
      lesson.quiz.length >= 6 && lesson.quiz.length <= 8,
      `${id} quiz must have 6-8 questions, got ${lesson.quiz.length}`,
    );
  }
});

// ---- #370: C1 grammar + rádio ----

test("#370: C1 has at least 6 grammar drills", () => {
  const c1 = grammarForLevel("C1");
  assert.ok(c1.length >= 6, `expected >=6 C1 grammar drills, got ${c1.length}`);
});

test("#370: the 2 new C1 grammar drills exist with srsItems and 6-8 quiz questions", () => {
  const ids = ["gram-c1-mesoclise-formal", "gram-c1-conjuntivas"];
  for (const id of ids) {
    const drill = getGrammar(id);
    assert.ok(drill, `${id} missing`);
    assert.equal(drill.level, "C1", `${id} level`);
    assert.ok(
      Array.isArray(drill.srsItems) && drill.srsItems.length > 0,
      `${id} must declare srsItems`,
    );
    assert.ok(
      drill.quiz.length >= 6 && drill.quiz.length <= 8,
      `${id} quiz must have 6-8 questions, got ${drill.quiz.length}`,
    );
  }
});

test("#370: C1 has at least 3 rádio bulletins", () => {
  const c1 = radioBulletins.filter((b) => b.level === "C1");
  assert.ok(c1.length >= 3, `expected >=3 C1 rádio bulletins, got ${c1.length}`);
});

test("#370: the 2 new C1 rádio bulletins exist with script, translation, and quiz", () => {
  const ids = ["radio-c1-politica", "radio-c1-literatura"];
  for (const id of ids) {
    const bulletin = getBulletin(id);
    assert.ok(bulletin, `${id} missing`);
    assert.equal(bulletin.level, "C1", `${id} level`);
    assert.ok(bulletin.script.length > 50, `${id} script too short`);
    assert.ok(bulletin.translation.length > 50, `${id} translation too short`);
    assert.ok(bulletin.quiz.length >= 3, `${id} quiz must have >=3 questions`);
  }
});

// ---- #371: C1 reading + scenario ----

test("#371: C1 has at least 3 reading pieces", () => {
  const c1 = readingPieces.filter((p) => p.level === "C1");
  assert.ok(c1.length >= 3, `expected >=3 C1 reading pieces, got ${c1.length}`);
});

test("#371: the 2 new C1 reading pieces exist with paragraphs, notes, and quiz", () => {
  const ids = ["read-c1-ensaio", "read-c1-opiniao"];
  for (const id of ids) {
    const piece = getReading(id);
    assert.ok(piece, `${id} missing`);
    assert.equal(piece.level, "C1", `${id} level`);
    assert.ok(piece.paragraphs.length >= 2, `${id} needs >=2 paragraphs`);
    assert.ok(piece.notes.length >= 1, `${id} needs >=1 note`);
    assert.ok(piece.quiz.length >= 3, `${id} quiz must have >=3 questions`);
  }
});

test("#371: C1 has at least 3 Conversas scenarios", () => {
  const c1 = speakScenarios.filter((s) => s.level === "C1");
  assert.ok(c1.length >= 3, `expected >=3 C1 scenarios, got ${c1.length}`);
});

test("#371: the new C1 scenario has all required fields", () => {
  const scenario = speakScenarios.find((s) => s.id === "c1-debate-formal");
  assert.ok(scenario, "c1-debate-formal scenario missing");
  assert.equal(scenario.level, "C1");
  assert.ok(scenario.topic, "topic required");
  assert.ok(scenario.setting, "setting required");
  assert.ok(scenario.partner, "partner required");
  assert.ok(scenario.goals.length > 0, "goals required");
  assert.ok(scenario.openerPt, "openerPt required");
  assert.ok(scenario.openerEn, "openerEn required");
});

// ---- #372: B2 walking skeleton ----

test("#372: a second B2 unit exists (b2-life) alongside b2-fluent", () => {
  const b2Units = units.filter((u) => u.level === "B2");
  assert.ok(b2Units.length >= 2, `expected >=2 B2 units, got ${b2Units.length}`);
  assert.ok(b2Units.some((u) => u.id === "b2-life"), "b2-life unit missing");
});

test("#372: the walking-skeleton B2 lesson exists with full sections and 6-8 quiz questions", () => {
  const lesson = getLesson("b2-habitacao");
  assert.ok(lesson, "b2-habitacao lesson missing");
  assert.equal(lesson.level, "B2");
  const sectionTypes = lesson.sections.map((s) => s.type);
  for (const required of ["intro", "vocab", "grammar", "dialogue", "culture"]) {
    assert.ok(sectionTypes.includes(required), `missing section type: ${required}`);
  }
  assert.ok(
    lesson.quiz.length >= 6 && lesson.quiz.length <= 8,
    `quiz must have 6-8 questions, got ${lesson.quiz.length}`,
  );
});

// ---- #373: B2 lessons wave ----

test("#373: B2 reaches 10 lessons total", () => {
  const b2 = lessonsForLevel("B2");
  assert.equal(b2.length, 10, `expected 10 B2 lessons, got ${b2.length}`);
});

test("#373: the 4 new B2 lessons exist with full sections and 6-8 quiz questions", () => {
  const ids = ["b2-saude", "b2-educacao", "b2-legal", "b2-tecnologia"];
  for (const id of ids) {
    const lesson = getLesson(id);
    assert.ok(lesson, `${id} missing`);
    assert.equal(lesson.level, "B2", `${id} level`);
    const sectionTypes = lesson.sections.map((s) => s.type);
    for (const required of ["intro", "vocab", "grammar", "dialogue", "culture"]) {
      assert.ok(sectionTypes.includes(required), `${id} missing section: ${required}`);
    }
    assert.ok(
      lesson.quiz.length >= 6 && lesson.quiz.length <= 8,
      `${id} quiz must have 6-8 questions, got ${lesson.quiz.length}`,
    );
  }
});

// ---- #374: B2 grammar + rádio ----

test("#374: B2 has at least 8 grammar drills", () => {
  const b2 = grammarForLevel("B2");
  assert.ok(b2.length >= 8, `expected >=8 B2 grammar drills, got ${b2.length}`);
});

test("#374: the new B2 grammar drill exists with srsItems and 6-8 quiz questions", () => {
  const drill = getGrammar("gram-b2-infinitivo-pessoal");
  assert.ok(drill, "gram-b2-infinitivo-pessoal missing");
  assert.equal(drill.level, "B2");
  assert.ok(
    Array.isArray(drill.srsItems) && drill.srsItems.length > 0,
    "must declare srsItems",
  );
  assert.ok(
    drill.quiz.length >= 6 && drill.quiz.length <= 8,
    `quiz must have 6-8 questions, got ${drill.quiz.length}`,
  );
});

test("#374: B2 has at least 6 rádio bulletins", () => {
  const b2 = radioBulletins.filter((b) => b.level === "B2");
  assert.ok(b2.length >= 6, `expected >=6 B2 rádio bulletins, got ${b2.length}`);
});

test("#374: the new B2 rádio bulletin exists with script, translation, and quiz", () => {
  const bulletin = getBulletin("radio-b2-saude");
  assert.ok(bulletin, "radio-b2-saude missing");
  assert.equal(bulletin.level, "B2");
  assert.ok(bulletin.script.length > 50, "script too short");
  assert.ok(bulletin.translation.length > 50, "translation too short");
  assert.ok(bulletin.quiz.length >= 3, "quiz must have >=3 questions");
});

// ---- #375: B2 reading + scenarios ----

test("#375: B2 has at least 5 reading pieces", () => {
  const b2 = readingPieces.filter((p) => p.level === "B2");
  assert.ok(b2.length >= 5, `expected >=5 B2 reading pieces, got ${b2.length}`);
});

test("#375: the 3 new B2 reading pieces exist with paragraphs, notes, and quiz", () => {
  const ids = ["read-b2-contrato", "read-b2-sns", "read-b2-digital"];
  for (const id of ids) {
    const piece = getReading(id);
    assert.ok(piece, `${id} missing`);
    assert.equal(piece.level, "B2", `${id} level`);
    assert.ok(piece.paragraphs.length >= 2, `${id} needs >=2 paragraphs`);
    assert.ok(piece.notes.length >= 1, `${id} needs >=1 note`);
    assert.ok(piece.quiz.length >= 3, `${id} quiz must have >=3 questions`);
  }
});

test("#375: B2 has at least 6 Conversas scenarios", () => {
  const b2 = speakScenarios.filter((s) => s.level === "B2");
  assert.ok(b2.length >= 6, `expected >=6 B2 scenarios, got ${b2.length}`);
});

test("#375: the 2 new B2 scenarios have all required fields", () => {
  const ids = ["b2-consulta-medica", "b2-reuniao-condominio"];
  for (const id of ids) {
    const scenario = speakScenarios.find((s) => s.id === id);
    assert.ok(scenario, `${id} scenario missing`);
    assert.equal(scenario.level, "B2", `${id} level`);
    assert.ok(scenario.topic, `${id} topic required`);
    assert.ok(scenario.setting, `${id} setting required`);
    assert.ok(scenario.partner, `${id} partner required`);
    assert.ok(scenario.goals.length > 0, `${id} goals required`);
    assert.ok(scenario.openerPt, `${id} openerPt required`);
    assert.ok(scenario.openerEn, `${id} openerEn required`);
  }
});

// ---- Cross-cutting invariants ----

test("all new content ids are unique across every catalogue array", () => {
  const allIds = [
    ...units.map((u) => u.id),
    ...lessons.map((l) => l.id),
    ...grammarDrills.map((d) => d.id),
    ...radioBulletins.map((b) => b.id),
    ...readingPieces.map((p) => p.id),
    ...speakScenarios.map((s) => s.id),
  ];
  assert.equal(new Set(allIds).size, allIds.length, "duplicate ids found");
});

test("every new lesson references an existing unitId", () => {
  const unitIds = new Set(units.map((u) => u.id));
  const newLessonIds = [
    "c1-literaria", "c1-escrita-formal", "c1-filosofia", "c1-profissional", "c1-media",
    "b2-habitacao", "b2-saude", "b2-educacao", "b2-legal", "b2-tecnologia",
  ];
  for (const id of newLessonIds) {
    const lesson = getLesson(id);
    assert.ok(lesson, `${id} missing`);
    assert.ok(unitIds.has(lesson.unitId), `${id} references unknown unitId: ${lesson.unitId}`);
  }
});

test("every type question in new content has a non-empty accept list", () => {
  const newContentIds = [
    "c1-literaria", "c1-escrita-formal", "c1-filosofia", "c1-profissional", "c1-media",
    "b2-habitacao", "b2-saude", "b2-educacao", "b2-legal", "b2-tecnologia",
    "gram-c1-mesoclise-formal", "gram-c1-conjuntivas", "gram-b2-infinitivo-pessoal",
    "radio-c1-politica", "radio-c1-literatura", "radio-b2-saude",
    "read-c1-ensaio", "read-c1-opiniao", "read-b2-contrato", "read-b2-sns", "read-b2-digital",
  ];
  const allItems = [
    ...lessons.filter((l) => newContentIds.includes(l.id)),
    ...grammarDrills.filter((d) => newContentIds.includes(d.id)),
    ...radioBulletins.filter((b) => newContentIds.includes(b.id)),
    ...readingPieces.filter((p) => newContentIds.includes(p.id)),
  ];
  for (const item of allItems) {
    for (const q of item.quiz ?? []) {
      if (q.kind !== "type") continue;
      assert.ok(
        Array.isArray(q.accept) && q.accept.length > 0,
        `${item.id}/${q.id}: type question must have a non-empty accept list`,
      );
      for (const a of q.accept) {
        assert.ok(a.trim().length > 0, `${item.id}/${q.id}: accept entry is empty`);
      }
    }
  }
});
