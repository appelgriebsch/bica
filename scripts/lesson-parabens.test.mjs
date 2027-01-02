/** #236 (Camões A1 "felicitar"): guard pin for the new A1 lesson
 * `a1-parabens` "Parabéns!". The lesson sits at order 14 in unit a1-city
 * (renumbered 13→14 when a1-estacoes was inserted at order 9 in #421 —
 * display-only order, progress is keyed by lesson id, no migration), with a
 * vocab section of wishes and invitation words (the vocab feeds Palavras via
 * catalogVocab on completion), a grammar section on the fixed wish/invitation
 * frames, a culture section carrying the Portugal note on customs (consoada,
 * Dia de Reis, bolo-rei), an existing precached image, and a 7-question quiz
 * of only the four existing kinds. Run with `bun run test` (node --test
 * scripts/*.test.mjs). */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".lesson-parabens-test-"));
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

test("#236: a1-parabens — A1, unitId a1-city, order 14, 12 min, skill speak, image exists", () => {
  const lesson = lessons.find((l) => l.id === "a1-parabens");
  assert.ok(lesson, "a1-parabens missing");
  assert.equal(lesson.level, "A1");
  assert.equal(lesson.unitId, "a1-city");
  assert.equal(lesson.unit, "In the city");
  assert.equal(lesson.order, 14, "renumbered 13→14 when a1-estacoes inserted at order 9 (#421) — display-only, progress is id-keyed");
  assert.equal(lesson.minutes, 12);
  assert.equal(lesson.skill, "speak");
  assert.ok(existsSync(join(root, "public", lesson.image)), "lesson image must exist under public/");
});

test("#236: vocab section feeds Palavras — >=8 items and catalogVocab rows carry lessonId a1-parabens", () => {
  const lesson = lessons.find((l) => l.id === "a1-parabens");
  const vocab = lesson.sections.find((s) => s.type === "vocab");
  assert.ok(vocab && vocab.items.length >= 8, "vocab section with >=8 items (Palabras need it)");
  const rows = catalogVocab().filter((v) => v.lessonId === "a1-parabens");
  assert.ok(rows.length >= 8, "catalogVocab must expose the lesson words (Palabras feed)");
  for (const item of vocab.items) {
    assert.ok(item.pt.trim() && item.hint.trim() && item.en.trim(), "vocab item fields");
    assert.ok(item.examplePt.trim() && item.exampleEn.trim(), "vocab example fields");
  }
});

test("#236: quiz — 8 questions, only the four existing kinds, explain/speak/accept invariants", () => {
  const lesson = lessons.find((l) => l.id === "a1-parabens");
  assert.equal(lesson.quiz.length, 8);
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

test("#236: coverage — wishes, invitations and the Portugal customs note across the whole lesson", () => {
  const lesson = lessons.find((l) => l.id === "a1-parabens");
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
  for (const re of [/parab\u00e9ns/i, /feliz anivers\u00e1rio/i, /feliz Natal/i, /bom ano novo/i, /queres vir/i, /n\u00e3o posso/i, /convite/i, /bolo-rei/i, /dia de reis/i]) {
    assert.ok(re.test(all), `coverage: ${re} missing from a1-parabens`);
  }
});

test("#236: the culture section carries the Portugal customs note (bolo-rei on Dia de Reis)", () => {
  const lesson = lessons.find((l) => l.id === "a1-parabens");
  const culture = lesson.sections.find((s) => s.type === "culture");
  assert.ok(culture, "culture (Portugal) section missing");
  assert.ok(/bolo-rei/i.test(culture.body), "culture body must mention o bolo-rei");
  assert.ok(/dia de reis|6 de janeiro/i.test(culture.body), "culture body must mention Dia de Reis");
});

test("#236: the ptNote carries the Bom Ano Novo / Feliz Ano Novo contrast", () => {
  const lesson = lessons.find((l) => l.id === "a1-parabens");
  const note = lesson?.sections.flatMap((s) => (s.ptNote ? [s.ptNote] : [])).find((n) => /ano novo/i.test(n.pt));
  assert.ok(note, "ptNote with Ano Novo missing");
  assert.ok(note.pt.trim() && note.br.trim() && note.en.trim(), "non-empty pt/br/en");
  assert.notEqual(note.pt, note.br, "pt and br must differ");
  assert.ok(/bom ano novo/i.test(note.pt) && /feliz ano novo/i.test(note.br), "Bom Ano Novo (PT) vs Feliz Ano Novo (BR)");
});
