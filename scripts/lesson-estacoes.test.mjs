/** #421: guard pin for the new A1 lesson `a1-estacoes` "As estações do ano"
 * (months and seasons). The lesson is inserted at order 9 in unit a1-city,
 * directly after a1-dias (array position drives Path display and the
 * Next-lesson chain — display-only order, progress is keyed by lesson id, no
 * migration). The twelve months move here from a1-dias; the four seasons and
 * the em (months) vs no/na (seasons) preposition contrast are taught here.
 * No ptNote (season names are identical in pt-PT and pt-BR). Run with
 * `bun run test` (node --test scripts/*.test.mjs). */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".lesson-estacoes-test-"));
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

const { lessons, catalogVocab } = await load("src/data/curriculum.ts");

test("#421: a1-estacoes — A1, unitId a1-city, inserted at order 9 after a1-dias, 12 min, skill mix, image exists", () => {
  const lesson = lessons.find((l) => l.id === "a1-estacoes");
  assert.ok(lesson, "a1-estacoes missing");
  assert.equal(lesson.level, "A1");
  assert.equal(lesson.unitId, "a1-city");
  assert.equal(lesson.unit, "In the city");
  assert.equal(lesson.order, 9, "inserted directly after a1-dias (order 8)");
  assert.equal(lessons.find((l) => l.id === "a1-dias")?.order, 8, "a1-dias stays at 8");
  assert.equal(lesson.minutes, 12);
  assert.equal(lesson.skill, "mix");
  assert.ok(existsSync(join(root, "public", lesson.image)), "lesson image must exist under public/");
});

test("#421: array position — a1-estacoes sits immediately after a1-dias in the a1-city sequence", () => {
  const ids = lessons.map((l) => l.id);
  const iDias = ids.indexOf("a1-dias");
  const iEstacoes = ids.indexOf("a1-estacoes");
  const iMetro = ids.indexOf("a1-metro");
  assert.ok(iDias !== -1 && iEstacoes !== -1 && iMetro !== -1, "all three lessons present");
  assert.equal(iEstacoes, iDias + 1, "a1-estacoes immediately after a1-dias in array order");
  assert.equal(iMetro, iEstacoes + 1, "a1-metro immediately after a1-estacoes in array order");
});

test("#421: vocab section feeds Palavras — >=8 items and catalogVocab rows carry lessonId a1-estacoes", () => {
  const lesson = lessons.find((l) => l.id === "a1-estacoes");
  const vocab = lesson.sections.find((s) => s.type === "vocab");
  assert.ok(vocab && vocab.items.length >= 8, "vocab section with >=8 items (Palabras need it)");
  const rows = catalogVocab().filter((v) => v.lessonId === "a1-estacoes");
  assert.ok(rows.length >= 8, "catalogVocab must expose the lesson words (Palabras feed)");
  for (const item of vocab.items) {
    assert.ok(item.pt.trim() && item.hint.trim() && item.en.trim(), "vocab item fields");
    assert.ok(item.examplePt.trim() && item.exampleEn.trim(), "vocab example fields");
  }
});

test("#421: the twelve months appear as a full list (no ' … ' abbreviation) in the vocab", () => {
  const lesson = lessons.find((l) => l.id === "a1-estacoes");
  const vocab = lesson.sections.find((s) => s.type === "vocab");
  const monthsItem = vocab.items.find((i) => /janeiro/.test(i.pt) && /dezembro/.test(i.pt));
  assert.ok(monthsItem, "months vocab item with janeiro…dezembro missing");
  const ptMonths = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const enMonths = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
  for (const m of ptMonths) {
    assert.ok(monthsItem.pt.includes(m), `months pt missing ${m}`);
  }
  for (const m of enMonths) {
    assert.ok(monthsItem.en.toLowerCase().includes(m), `months en missing ${m}`);
  }
  assert.ok(!/ \u2026 /.test(monthsItem.pt), "months pt must not abbreviate with ' … '");
  assert.ok(!/ \u2026 /.test(monthsItem.en), "months en must not abbreviate with ' … '");
});

test("#421: the four seasons appear with correct genders (a primavera, o verão, o outono, o inverno)", () => {
  const lesson = lessons.find((l) => l.id === "a1-estacoes");
  const all = [
    ...lesson.sections.flatMap((s) =>
      "items" in s ? s.items.flatMap((i) => [i.pt, i.en, i.examplePt]) : [],
    ),
    ...lesson.sections.flatMap((s) => ("body" in s ? [s.body] : [])),
  ].join(" ");
  assert.ok(/a primavera/i.test(all), "a primavera (feminine) missing");
  assert.ok(/o verão/i.test(all), "o verão (masculine) missing");
  assert.ok(/o outono/i.test(all), "o outono (masculine) missing");
  assert.ok(/o inverno/i.test(all), "o inverno (masculine) missing");
});

test("#421: grammar teaches em (months) vs no/na (seasons) before the quiz tests it", () => {
  const lesson = lessons.find((l) => l.id === "a1-estacoes");
  const grammar = lesson.sections.find((s) => s.type === "grammar");
  assert.ok(grammar, "grammar section missing");
  assert.ok(/em março|em janeiro|em dezembro/i.test(grammar.body), "grammar body must teach em + month");
  assert.ok(/no verão|na primavera|no outono|no inverno/i.test(grammar.body), "grammar body must teach no/na + season");
  const quizText = lesson.quiz.flatMap((q) => [q.prompt, ...(q.options ?? []), ...(q.accept ?? []), q.explain]).join(" ");
  assert.ok(/em março/i.test(quizText), "quiz must test em + month (moved from a1-dias q2)");
  assert.ok(/no verão|na primavera|no outono|no inverno/i.test(quizText), "quiz must test no/na + season");
});

test("#421: quiz — 6–7 questions, only the four existing kinds, explain/speak/accept invariants", () => {
  const lesson = lessons.find((l) => l.id === "a1-estacoes");
  assert.ok(lesson.quiz.length >= 6 && lesson.quiz.length <= 7, `quiz must have 6–7 questions, got ${lesson.quiz.length}`);
  const kinds = [...new Set(lesson.quiz.map((q) => q.kind))].sort();
  for (const k of kinds) {
    assert.ok(["choice", "listen", "truefalse", "type"].includes(k), `unknown quiz kind ${k}`);
  }
  for (const q of lesson.quiz) {
    assert.ok(q.explain.trim(), `${q.id}: explain required`);
    if (q.kind === "listen") assert.ok(q.speak?.trim(), `${q.id}: listen needs a speak line (Play + Slower)`);
    if (q.kind === "type") assert.ok(q.accept?.length, `${q.id}: type needs accept`);
  }
});

test("#421: no ptNote on a1-estacoes (season names are identical in pt-PT and pt-BR)", () => {
  const lesson = lessons.find((l) => l.id === "a1-estacoes");
  const notes = lesson.sections.flatMap((s) => (s.ptNote ? [s.ptNote] : []));
  assert.equal(notes.length, 0, "a1-estacoes must not carry a ptNote");
});

test("#421: a1-dias no longer teaches months productively — months vocab item and month quiz question moved out", () => {
  const dias = lessons.find((l) => l.id === "a1-dias");
  assert.ok(dias, "a1-dias missing");
  const vocab = dias.sections.find((s) => s.type === "vocab");
  const monthsItem = vocab.items.find((i) => /janeiro/.test(i.pt) && /dezembro/.test(i.pt));
  assert.ok(!monthsItem, "a1-dias must no longer carry the twelve-months vocab item");
  const quizText = dias.quiz.flatMap((q) => [q.prompt, ...(q.options ?? []), q.explain]).join(" ");
  assert.ok(!/"In March" is/i.test(quizText), "a1-dias quiz q2 ('In March') must move to a1-estacoes");
  assert.ok(!/Name the seven days and the twelve months/i.test(dias.goals.join(" ")), "a1-dias goals must not mention the twelve months");
});
