import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const metaFile = "src/data/curriculum-meta.ts";
const metaDataFile = "src/data/curriculum-meta-data.ts";
const tmp = mkdtempSync(join(root, ".epic-440-catalog-test-"));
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
      assert.ok(dep, `Cannot resolve ${p} from ${file}`);
      return `from "${pathToFileURL(compile(dep)).href}"`;
    });
  writeFileSync(dest, out);
  return dest;
}

const load = (file) => import(pathToFileURL(compile(file)).href);
const requireMeta = () => {
  assert.ok(existsSync(join(root, metaFile)), "metadata catalog missing");
  assert.ok(existsSync(join(root, metaDataFile)), "metadata data missing");
};

test("Today, Practice, and StartLevelPicker import only the metadata catalog", () => {
  requireMeta();
  for (const file of ["src/routes/index.tsx", "src/routes/practice.tsx", "src/components/start-level.tsx"]) {
    const source = readFileSync(join(root, file), "utf8");
    assert.match(source, /@\/data\/curriculum-meta/, file);
    assert.doesNotMatch(source, /@\/data\/curriculum"/, file);
  }
});

test("the metadata catalog has no runtime dependency on full course bodies", () => {
  requireMeta();
  for (const file of [metaFile, metaDataFile]) {
    const source = readFileSync(join(root, file), "utf8");
    assert.doesNotMatch(source, /from "\.\/(a1|a2|b1|b2|c1|c2|radio|reading|scenarios|grammar|verbs|phrasebook|travel-scenes|social-scenes|service-scenes)"/);
    assert.doesNotMatch(source, /@\/data\/curriculum"/);
  }
});

test("metadata matches the full catalog and excludes Lesson, Rádio, reading, and Scene bodies", async () => {
  requireMeta();
  const M = await load(metaFile);
  const C = await load("src/data/curriculum.ts");
  const configurations = [
    ["lessons", ["id", "level", "unitId", "unit", "order", "minutes", "title", "titlePt", "skill", "summary", "goals", "image"], ["sections", "quiz"]],
    ["radioBulletins", ["id", "level", "minutes", "station", "title", "titlePt", "kicker", "image"], ["script", "translation", "quiz"]],
    ["readingPieces", ["id", "level", "minutes", "kind", "source", "title", "titlePt", "image"], ["paragraphs", "notes", "quiz", "task", "ptNote"]],
    ["grammarDrills", ["id", "level", "minutes", "title", "titlePt", "focus"], ["body", "examples", "ptNote", "quiz", "srsItems"]],
    ["verbDesks", ["id", "level", "minutes", "title", "titlePt", "focus"], ["body", "verbs", "quiz"]],
    ["speakScenarios", ["id", "level", "minutes", "title", "titlePt", "topic", "register", "image"], ["setting", "partner", "openerPt", "openerEn", "goals", "examPractice"]],
    ["travelScenes", ["id", "situation", "level", "minutes", "title", "titlePt", "image", "lessonId", "scenarioId"], ["setting", "partner", "lines"]],
    ["socialScenes", ["id", "level", "minutes", "title", "titlePt", "image", "lessonId", "scenarioId"], ["setting", "partner", "lines"]],
    ["serviceScenes", ["id", "level", "minutes", "title", "titlePt", "image", "lessonId", "scenarioId"], ["setting", "partner", "lines"]],
    ["travelPhrases", ["id", "level"], ["situation", "pt", "en"]],
  ];
  for (const [key, fields, bodies] of configurations) {
    assert.equal(M[key].length, C[key].length, `${key} length`);
    for (let index = 0; index < C[key].length; index += 1) {
      const expected = Object.fromEntries(fields.filter((field) => C[key][index][field] !== undefined).map((field) => [field, C[key][index][field]]));
      const actual = Object.fromEntries(fields.filter((field) => M[key][index][field] !== undefined).map((field) => [field, M[key][index][field]]));
      assert.deepEqual(actual, expected, `${key}[${index}] metadata`);
      for (const body of bodies) assert.ok(!(body in M[key][index]), `${key}[${index}] leaked ${body}`);
    }
  }
  assert.deepEqual(M.levels, C.levels);
  assert.deepEqual(M.units, C.units);
  const decode = (value) => Buffer.from(value, "base64").toString("utf8");
  const catalog = C.catalogVocab();
  for (const lesson of M.lessons) {
    assert.equal(new Set(lesson.vocabIds).size, lesson.vocabIds.length, `${lesson.id} duplicate vocab ids`);
    assert.deepEqual(
      lesson.vocabIds.map(decode),
      catalog.filter((item) => item.lessonId === lesson.id).map((item) => item.id),
      `${lesson.id} encoded vocab ids`,
    );
  }
  for (const drill of M.grammarDrills) {
    assert.deepEqual(
      drill.srsIds.map(decode),
      C.grammarSrsItems([drill.id]).map((item) => item.id),
      `${drill.id} encoded grammar ids`,
    );
  }
});

test("metadata review counts equal the full review pool at every Level", async () => {
  requireMeta();
  const M = await load(metaFile);
  const C = await load("src/data/curriculum.ts");
  const today = "2027-01-01";
  const completed = [C.lessons[0].id, C.lessons[20].id, C.grammarDrills[0].id];
  const firstVocab = C.vocabFromCompleted(completed)[0];
  const phrase = C.travelPhrases[0];
  const chatId = "chat:ola";
  const cards = {
    [firstVocab.id]: { due: "2999-01-01" },
    [phrase.id]: { due: "2000-01-01" },
    [chatId]: { due: today },
  };
  const savedWords = { [chatId]: { pt: "olá", en: "hello", level: "A1" } };
  for (const completedIds of [[], completed, C.lessons.map((lesson) => lesson.id)]) {
    for (const level of [undefined, ...C.levels.map((item) => item.id)]) {
      assert.equal(
        M.dueVocabCount(completedIds, cards, today, level, savedWords),
        C.dueVocab(completedIds, cards, today, level, savedWords).length,
        `review count for ${completedIds.length} completed items at ${level ?? "all"}`,
      );
    }
  }
});

test("metadata navigation and progress helpers preserve full-catalog behavior", async () => {
  requireMeta();
  const M = await load(metaFile);
  const C = await load("src/data/curriculum.ts");
  for (const floor of C.levels.map((level) => level.id)) {
    const completed = new Set();
    for (const expected of C.lessons.filter((lesson) => C.cefrRank[lesson.level] >= C.cefrRank[floor])) {
      assert.equal(M.firstIncomplete(completed, floor).id, C.firstIncomplete(completed, floor).id);
      assert.equal(M.workingLevel(completed, floor), C.workingLevel(completed, floor));
      completed.add(expected.id);
    }
  }
  const completed = Object.fromEntries(C.lessons.filter((_, index) => index % 3 === 0).map((lesson) => [lesson.id, true]));
  assert.deepEqual(M.progressByLevel(completed), C.progressByLevel(completed));
  assert.equal(M.isLevelComplete(completed, "A1"), C.isLevelComplete(completed, "A1"));
});
