/** #235 (Camões theme 3, vida diária): guard pin for the new A1 lesson
 * `a1-rotina` "A minha rotina". The lesson sits at order 13 in unit a1-city
 * (renumbered 12→13 when a1-estacoes was inserted at order 9 in #421 —
 * display-only order, progress is keyed by lesson id, no migration), with a
 * vocab section of reflexive daily verbs, times of day and frequency words
 * (the vocab feeds Palavras via catalogVocab on completion), a grammar section
 * that links the énclise drill gram-a1-enclise, an existing precached image,
 * and a 7-question quiz of only the four existing kinds. Run with
 * `bun run test` (node --test scripts/*.test.mjs). */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".lesson-rotina-test-"));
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

test("#235: a1-rotina — A1, unitId a1-city, order 13, 12 min, skill mix, image exists", () => {
  const lesson = lessons.find((l) => l.id === "a1-rotina");
  assert.ok(lesson, "a1-rotina missing");
  assert.equal(lesson.level, "A1");
  assert.equal(lesson.unitId, "a1-city");
  assert.equal(lesson.unit, "In the city");
  assert.equal(lesson.order, 13, "renumbered 12→13 when a1-estacoes inserted at order 9 (#421) — display-only, progress is id-keyed");
  assert.equal(lesson.minutes, 12);
  assert.equal(lesson.skill, "mix");
  assert.ok(existsSync(join(root, "public", lesson.image)), "lesson image must exist under public/");
});

test("#235: vocab section feeds Palavras — >=8 items and catalogVocab rows carry lessonId a1-rotina", () => {
  const lesson = lessons.find((l) => l.id === "a1-rotina");
  const vocab = lesson.sections.find((s) => s.type === "vocab");
  assert.ok(vocab && vocab.items.length >= 8, "vocab section with >=8 items (Palavras need it)");
  const rows = catalogVocab().filter((v) => v.lessonId === "a1-rotina");
  assert.ok(rows.length >= 8, "catalogVocab must expose the lesson words (Palabras feed)");
  for (const item of vocab.items) {
    assert.ok(item.pt.trim() && item.hint.trim() && item.en.trim(), "vocab item fields");
    assert.ok(item.examplePt.trim() && item.exampleEn.trim(), "vocab example fields");
  }
});

test("#235: the grammar section links the énclise drill gram-a1-enclise", () => {
  const lesson = lessons.find((l) => l.id === "a1-rotina");
  const grammar = lesson.sections.find((s) => s.type === "grammar");
  assert.ok(grammar, "grammar section missing");
  assert.ok(grammar.body.includes("gram-a1-enclise"), "grammar body must reference gram-a1-enclise");
  assert.ok(/levanto-me/i.test(grammar.body) && /deito-me/i.test(grammar.body), "reflexive examples in the grammar body");
});

test("#235: quiz — 7 questions, only the four existing kinds, explain/speak/accept invariants", () => {
  const lesson = lessons.find((l) => l.id === "a1-rotina");
  assert.equal(lesson.quiz.length, 7);
  assert.deepEqual(
    [...new Set(lesson.quiz.map((q) => q.kind))].sort(),
    ["choice", "listen", "truefalse", "type"],
    "quiz uses only the four existing kinds",
  );
  for (const q of lesson.quiz) {
    assert.ok(q.explain.trim(), `${q.id}: explain required`);
    if (q.kind === "listen") assert.ok(q.speak?.trim(), `${q.id}: listen needs a speak line (Play + Slower)`);
    if (q.kind === "type") assert.ok(q.accept?.length, `${q.id}: type needs accept`);
  }
});

test("#235: coverage — daily verbs, times of day and frequency words across the whole lesson", () => {
  const lesson = lessons.find((l) => l.id === "a1-rotina");
  const all = [
    lesson.summary,
    ...lesson.goals,
    ...lesson.sections.flatMap((s) => [
      "title" in s ? s.title : "",
      "body" in s ? s.body : "",
      "kicker" in s ? s.kicker : "",
      ...("setting" in s ? [s.setting] : []),
      ...("items" in s ? s.items.flatMap((i) => [i.pt, i.en, i.examplePt, i.exampleEn]) : []),
      ...("examples" in s ? s.examples.flatMap((e) => [e.pt, e.en]) : []),
      ...("lines" in s ? s.lines.flatMap((l) => [l.pt, l.en]) : []),
      ...("phrase" in s ? [s.phrase.pt, s.phrase.en] : []),
    ]),
    ...lesson.quiz.flatMap((q) => [q.prompt, ...(q.options ?? []), ...(q.accept ?? []), q.explain]),
  ].join(" ");
  for (const re of [/levanto-me/i, /deito-me/i, /visto-me/i, /de manh\u00e3/i, /\u00e0 noite/i, /\u00e0s vezes/i, /sempre/i, /nunca/i, /todos os dias/i]) {
    assert.ok(re.test(all), `coverage: ${re} missing from a1-rotina`);
  }
});

test("#235: the ptNote carries the énclise contrast (deito-me vs eu me deito)", () => {
  const lesson = lessons.find((l) => l.id === "a1-rotina");
  const note = lesson?.sections.flatMap((s) => (s.ptNote ? [s.ptNote] : [])).find((n) => /deito-me/i.test(n.pt));
  assert.ok(note, "ptNote with deito-me missing");
  assert.ok(note.pt.trim() && note.br.trim() && note.en.trim(), "non-empty pt/br/en");
  assert.notEqual(note.pt, note.br, "pt and br must differ");
  assert.ok(/deito-me/i.test(note.pt) && /eu me deito/i.test(note.br), "énclise (PT) vs proclise (BR)");
  assert.ok(/gram-a1-enclise/.test(note.en), "ptNote points at the drill");
});
