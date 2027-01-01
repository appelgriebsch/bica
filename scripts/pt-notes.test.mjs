/** #139 + #140 (parent #82, ADR 0018): Portugal notes — shape of every `ptNote`,
 * the required A1/A2 contrasts, the planned set of noted lessons, the
 * "mentions Brazil ⇒ has a note" coverage guard for A1/A2 (#140), and a source
 * assertion that only the European `pt` form is playable.
 * #168 (gap L4, ADR 0031): lesson `a2-saude` joins NOTED_LESSONS with the
 * centro de saúde vs posto de saúde contrast, plus a guard pin for its shape
 * (order 6 in a2-life, 12 min, vocab ≥5 for the S1 lessonId contract, image,
 * quiz kinds, 112/inscrição/utente/marcar-consulta coverage, orders 7/8).
 * #169 (gap L8, plan #197 — no ADR, owner decision): lesson `a2-telefone`
 * joins NOTED_LESSONS with the Está?/Alô phone-opener contrast, appended at
 * max a2-life order + 1, plus a guard pin (shape, vocab ≥5 for the S1/#173
 * lessonId contract, coverage of está?/estou, posso falar com, recado).
 * #170 (gap L2, plan #198 — no ADR, same owner decision): lesson
 * `a2-ctt-banco` joins NOTED_LESSONS with the multibanco/levantar vs caixa
 * eletrônico/sacar contrast, appended at max a2-life order + 1, plus a guard
 * pin (shape, vocab ≥5 for a future S-scene lessonId contract, coverage of
 * carta/encomenda/selos/multibanco/levantar dinheiro).
 * #171 (gap L3, plan #199 — no ADR, owner decision): lesson `a2-casa`
 * joins NOTED_LESSONS with the arrendamento/renda/senhorio vs
 * aluguel/proprietário contrast, appended at max a2-life order + 1,
 * plus a guard pin (shape, vocab ≥5 for the S-pattern lessonId
 * contract, coverage of quarto/caução/renda/arrendamento/senhorio).
 * #174 (gap L6, plan #205 — no ADR, owner decision): lesson `a1-roupa`
 * joins NOTED_LESSONS with the cinzento/camisola/fato vs
 * cinza/suéter/terno contrast, inserted at order 10 in a1-city
 * (a1-mesa renumbered 10→11), plus a guard pin (shape, vocab ≥5, image,
 * quiz kinds, colour/agreement/tamanho coverage).
 * #177 (gap L5, plan #209 — no ADR, owner decision): lesson
 * `a2-tempos-livres` joins NOTED_LESSONS with the basquetebol/voleibol/
 * andebol vs basquete/vôlei/handebol contrast, inserted at order 5 in
 * a2-talk (a2-amigos renumbered 5→6), plus a guard pin (shape, vocab ≥5,
 * image, quiz kinds, futebol/praia/arraial/convite coverage).
 * #225 (movers' week-one paperwork, no ADR, owner decision): lesson
 * `a2-papeis` joins NOTED_LESSONS with the Cartão de Cidadão/NIF/Finanças
 * vs RG/CPF/Receita Federal contrast, appended at max a2-life order + 1,
 * plus a guard pin (shape, vocab ≥5, image, quiz kinds, você-register
 * counter dialogue, NIF/Finanças/Segurança Social/Cartão de Cidadão/
 * Loja do Cidadão/marca coverage).
 * #251 (school of the children, no ADR, owner decision): lesson `a2-escola`
 * joins NOTED_LESSONS with the encarregado de educação vs responsável
 * contrast, appended at max a2-life order + 1.
 * #252 (intercity travel, no ADR, owner decision): lesson
 * `a2-comboio-carro` joins NOTED_LESSONS with the comboio vs trem contrast,
 * appended at max a2-life order + 1.
 * Run with `bun run test` (node --test scripts/*.test.mjs). */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".pt-notes-test-"));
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

const { lessons } = await load("src/data/curriculum.ts");

const a1a2 = lessons.filter((l) => l.level === "A1" || l.level === "A2");
const notesOf = (lesson) => lesson.sections.flatMap((s) => (s.ptNote ? [s.ptNote] : []));

/** The planned #82 pass: every A1/A2 lesson teaching a form that differs in Brazil. */
const NOTED_LESSONS = [
  "a1-ola",
  "a1-como-esta",
  "a1-de-onde",
  "a1-numeros",
  "a1-ordinais",
  "a1-bica",
  "a1-onde-fica",
  "a1-dias",
  "a1-metro",
  "a1-mesa",
  "a1-roupa",
  "a1-rotina",
  "a1-parabens",
  "a2-tempo",
  "a2-tempos-livres",
  "a2-planos",
  "a2-farmacia",
  "a2-compras",
  "a2-saude",
  "a2-telefone",
  "a2-ctt-banco",
  "a2-casa",
  "a2-papeis",
  "a2-escola",
  "a2-comboio-carro",
  // #281 (ADR 0044): service-scenes wave 2 lessons join with their pt×br notes
  "a2-empadronamento",
  "a2-imt",
  "a2-irs",
  "a2-seguranca-social",
  // #344 (ADR 0049): content expansion — a2-restaurante joins with the sumo/suco contrast
  "a2-restaurante",
];

test("the A1/A2 lessons carrying a note are exactly the planned set", () => {
  const noted = a1a2.filter((l) => notesOf(l).length > 0).map((l) => l.id);
  assert.deepEqual([...noted].sort(), [...NOTED_LESSONS].sort());
});

test("every ptNote has non-empty pt/br/en and pt !== br", () => {
  let count = 0;
  for (const lesson of a1a2) {
    for (const note of notesOf(lesson)) {
      count++;
      assert.ok(
        note.pt.trim() && note.br.trim() && note.en.trim(),
        `${lesson.id}: empty ptNote field`,
      );
      assert.notEqual(note.pt, note.br, `${lesson.id}: pt and br must differ`);
    }
  }
  assert.ok(count >= NOTED_LESSONS.length, `expected at least ${NOTED_LESSONS.length} notes, got ${count}`);
});

test("the three required contrasts are present in A1 and A2", () => {
  const hasNote = (lessonId, ptFrag, brFrag) => {
    const lesson = lessons.find((l) => l.id === lessonId);
    assert.ok(lesson, `lesson ${lessonId} not found`);
    return notesOf(lesson).find(
      (n) => n.pt.toLowerCase().includes(ptFrag) && n.br.toLowerCase().includes(brFrag),
    );
  };
  assert.ok(hasNote("a1-como-esta", "tu estás", "você está"), "tu vs você missing in A1");
  assert.ok(hasNote("a1-de-onde", "a aprender", "aprendendo"), "estar a + infinitive missing in A1");
  assert.ok(hasNote("a2-tempo", "a chover", "chovendo"), "estar a + infinitive missing in A2");
  assert.ok(hasNote("a1-ola", "chamo-me", "meu nome é"), "pronoun after the verb missing in A1");
  assert.ok(hasNote("a2-farmacia", "dói-me", "garganta dói"), "pronoun after the verb missing in A2");
});

test("the T2 widening contrasts are present (spelling, words, word order)", () => {
  const hasNote = (lessonId, ptFrag, brFrag) => {
    const lesson = lessons.find((l) => l.id === lessonId);
    assert.ok(lesson, `lesson ${lessonId} not found`);
    return notesOf(lesson).find(
      (n) => n.pt.toLowerCase().includes(ptFrag) && n.br.toLowerCase().includes(brFrag),
    );
  };
  assert.ok(hasNote("a1-numeros", "dezasseis", "dezesseis"), "teens contrast missing");
  assert.ok(hasNote("a1-ordinais", "rés-do-chão", "térreo"), "floor contrast missing");
  assert.ok(hasNote("a1-bica", "bica", "cafezinho"), "coffee contrast missing");
  assert.ok(hasNote("a1-onde-fica", "autocarro", "ônibus"), "transport contrast missing (a1-onde-fica)");
  assert.ok(hasNote("a1-metro", "autocarro", "ônibus"), "transport contrast missing (a1-metro)");
  assert.ok(hasNote("a1-mesa", "ementa", "cardápio"), "menu contrast missing");
  assert.ok(hasNote("a1-dias", "à segunda", "na segunda"), "weekday preposition contrast missing (a1-dias)");
  assert.ok(hasNote("a2-planos", "connosco", "conosco"), "spelling contrast missing");
  assert.ok(hasNote("a2-compras", "ficam-lhe bem", "em você"), "word-order contrast missing");
  assert.ok(hasNote("a2-saude", "centro de saúde", "posto de saúde"), "health-centre contrast missing");
  assert.ok(hasNote("a2-telefone", "está?", "alô"), "phone-opener contrast missing");
  assert.ok(hasNote("a2-ctt-banco", "multibanco", "caixa eletrônico"), "ATM contrast missing");
  assert.ok(hasNote("a2-casa", "arrendamento", "aluguel"), "renting contrast missing");
  assert.ok(hasNote("a1-roupa", "cinzento", "cinza"), "grey contrast missing (a1-roupa)");
  assert.ok(hasNote("a1-roupa", "camisola", "suéter"), "sweater contrast missing (a1-roupa)");
  assert.ok(hasNote("a2-tempos-livres", "basquetebol", "basquete"), "basketball contrast missing (a2-tempos-livres)");
  assert.ok(hasNote("a2-papeis", "finanças", "receita federal"), "tax-office contrast missing (a2-papeis)");
  assert.ok(hasNote("a2-papeis", "cartão de cidadão", "rg"), "ID-card contrast missing (a2-papeis)");
  assert.ok(hasNote("a2-tempos-livres", "voleibol", "vôlei"), "volleyball contrast missing (a2-tempos-livres)");
  assert.ok(hasNote("a2-restaurante", "sumo", "suco"), "juice contrast missing (a2-restaurante)");
});

test("every A1/A2 lesson whose section body or quiz explain mentions Brazil has a ptNote (#82 AC1)", () => {
  for (const lesson of a1a2) {
    const prose = [
      ...lesson.sections.map((s) => ("body" in s ? s.body : "")),
      ...lesson.quiz.map((q) => q.explain),
    ].join("\n");
    if (/brazil/i.test(prose)) {
      assert.ok(notesOf(lesson).length > 0, `${lesson.id} mentions Brazil but has no ptNote`);
    }
  }
});

test("a2-saude (#168, ADR 0031): order 6 in a2-life, 12 min, vocab >= 5, image exists, quiz kinds, coverage; compras/hotel renumbered 7/8", () => {
  const lesson = lessons.find((l) => l.id === "a2-saude");
  assert.ok(lesson, "a2-saude missing");
  assert.equal(lesson.level, "A2");
  assert.equal(lesson.unitId, "a2-life");
  assert.equal(lesson.order, 6, "inserted after a2-farmacia");
  assert.equal(lesson.minutes, 12);
  assert.equal(lesson.image, "/scenes/farmacia.jpg");
  assert.ok(existsSync(join(root, "public", lesson.image)), "lesson image must exist under public/");
  const vocab = lesson.sections.find((s) => s.type === "vocab");
  assert.ok(vocab && vocab.items.length >= 5, "vocab section with >=5 items (the S1/#173 lessonId contract needs vocab)");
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
  const all = [
    lesson.summary,
    ...lesson.goals,
    ...lesson.sections.flatMap((s) => [
      "title" in s ? s.title : "",
      "body" in s ? s.body : "",
      "kicker" in s ? s.kicker : "",
      ...("items" in s ? s.items.flatMap((i) => [i.pt, i.en, i.examplePt, i.exampleEn]) : []),
      ...("examples" in s ? s.examples.flatMap((e) => [e.pt, e.en]) : []),
      ...("lines" in s ? s.lines.flatMap((l) => [l.pt, l.en]) : []),
      ...("phrase" in s ? [s.phrase.pt, s.phrase.en] : []),
    ]),
    ...lesson.quiz.flatMap((q) => [q.prompt, ...(q.options ?? []), ...(q.accept ?? []), q.explain]),
  ].join(" ");
  for (const frag of ["112", "inscri", "utente", "marcar uma consulta"]) {
    assert.ok(all.toLowerCase().includes(frag), `coverage: "${frag}" missing from a2-saude`);
  }
  assert.equal(lessons.find((l) => l.id === "a2-compras")?.order, 7, "a2-compras renumbered 6→7");
  assert.equal(lessons.find((l) => l.id === "a2-hotel")?.order, 8, "a2-hotel renumbered 7→8");
});

test("a2-telefone (#169, plan #197): appended at max a2-life order + 1, 12 min, vocab >= 5, image exists, quiz kinds, coverage", () => {
  const lesson = lessons.find((l) => l.id === "a2-telefone");
  assert.ok(lesson, "a2-telefone missing");
  assert.equal(lesson.level, "A2");
  assert.equal(lesson.unitId, "a2-life");
  // Appended at max+1 of the a2-life lessons authored BEFORE it (append-stable:
  // later appends like a2-ctt-banco do not change this set).
  const life = lessons.filter((l) => l.unitId === "a2-life");
  const before = life.slice(0, life.findIndex((l) => l.id === "a2-telefone"));
  assert.equal(
    lesson.order,
    Math.max(...before.map((l) => l.order)) + 1,
    "appended in a2-life: order = max+1 of the lessons before it, never renumber existing lessons",
  );
  assert.equal(lesson.minutes, 12);
  assert.equal(lesson.image, "/scenes/phone.jpg");
  assert.ok(existsSync(join(root, "public", lesson.image)), "lesson image must exist under public/");
  const vocab = lesson.sections.find((s) => s.type === "vocab");
  assert.ok(vocab && vocab.items.length >= 5, "vocab section with >=5 items (the S1/#173 lessonId contract needs vocab)");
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
  for (const re of [/está\?|estou/i, /posso falar com/i, /recado/i, /letra a letra/i]) {
    assert.ok(re.test(all), `coverage: ${re} missing from a2-telefone`);
  }
  assert.ok(/centro de saúde/i.test(all), "the dialogue must tie to L4/#168 (calling the centro de saúde)");
});

test("a2-ctt-banco (#170, plan #198): appended at max a2-life order + 1, 12 min, vocab >= 5, image exists, quiz kinds, coverage", () => {
  const lesson = lessons.find((l) => l.id === "a2-ctt-banco");
  assert.ok(lesson, "a2-ctt-banco missing");
  assert.equal(lesson.level, "A2");
  assert.equal(lesson.unitId, "a2-life");
  // Same append-stable formulation as the a2-telefone pin (#169).
  const life = lessons.filter((l) => l.unitId === "a2-life");
  const before = life.slice(0, life.findIndex((l) => l.id === "a2-ctt-banco"));
  assert.equal(
    lesson.order,
    Math.max(...before.map((l) => l.order)) + 1,
    "appended in a2-life: order = max+1 of the lessons before it, never renumber existing lessons",
  );
  assert.equal(lesson.minutes, 12);
  assert.equal(lesson.image, "/scenes/ticket.jpg");
  assert.ok(existsSync(join(root, "public", lesson.image)), "lesson image must exist under public/");
  const vocab = lesson.sections.find((s) => s.type === "vocab");
  assert.ok(vocab && vocab.items.length >= 5, "vocab section with >=5 items (a future S-scene lessonId contract needs vocab)");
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
  for (const re of [/carta/i, /encomenda/i, /selos/i, /multibanco/i, /levantar dinheiro/i, /prestaçõ?es/i]) {
    assert.ok(re.test(all), `coverage: ${re} missing from a2-ctt-banco`);
  }
});

test("a2-casa (#171, plan #199): appended at max a2-life order + 1, 12 min, skill mix, vocab >= 5, image exists, quiz kinds, coverage", () => {
  const lesson = lessons.find((l) => l.id === "a2-casa");
  assert.ok(lesson, "a2-casa missing");
  assert.equal(lesson.level, "A2");
  assert.equal(lesson.unitId, "a2-life");
  // Same append-stable formulation as the a2-telefone/a2-ctt-banco pins (#169/#170).
  const life = lessons.filter((l) => l.unitId === "a2-life");
  const before = life.slice(0, life.findIndex((l) => l.id === "a2-casa"));
  assert.equal(
    lesson.order,
    Math.max(...before.map((l) => l.order)) + 1,
    "appended in a2-life: order = max+1 of the lessons before it, never renumber existing lessons",
  );
  assert.equal(lesson.minutes, 12);
  assert.equal(lesson.skill, "mix");
  assert.equal(lesson.image, "/scenes/balcony.jpg");
  assert.ok(existsSync(join(root, "public", lesson.image)), "lesson image must exist under public/");
  const vocab = lesson.sections.find((s) => s.type === "vocab");
  assert.ok(vocab && vocab.items.length >= 5, "vocab section with >=5 items (the S-pattern lessonId contract needs vocab)");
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
  for (const re of [/cauç/i, /renda/i, /arrendamento/i, /senhorio/i, /quarto/i]) {
    assert.ok(re.test(all), `coverage: ${re} missing from a2-casa`);
  }
});

test("a1-roupa (#174, plan #205): order 11 in a1-city after a1-metro, a1-mesa renumbered 12, 12 min, skill mix, vocab >= 5, image exists, quiz kinds, coverage", () => {
  const lesson = lessons.find((l) => l.id === "a1-roupa");
  assert.ok(lesson, "a1-roupa missing");
  assert.equal(lesson.level, "A1");
  assert.equal(lesson.unitId, "a1-city");
  assert.equal(lesson.order, 11, "renumbered 10→11 when a1-estacoes inserted at order 9 (#421)");
  assert.equal(lessons.find((l) => l.id === "a1-metro")?.order, 10, "a1-metro renumbered 9→10 (#421)");
  assert.equal(lessons.find((l) => l.id === "a1-mesa")?.order, 12, "a1-mesa renumbered 11→12 (#421, display-only, progress is id-keyed)");
  assert.equal(lesson.minutes, 12);
  assert.equal(lesson.skill, "mix");
  assert.equal(lesson.image, "/scenes/market.jpg");
  assert.ok(existsSync(join(root, "public", lesson.image)), "lesson image must exist under public/");
  const vocab = lesson.sections.find((s) => s.type === "vocab");
  assert.ok(vocab && vocab.items.length >= 5, "vocab section with >=5 items (feeds Palavras on completion)");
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
  for (const re of [/vermelho/i, /vermelha/i, /azul/i, /cinzento/i, /camisola/i, /tamanho/i, /número/i]) {
    assert.ok(re.test(all), `coverage: ${re} missing from a1-roupa`);
  }
});

test("a2-tempos-livres (#177, plan #209): order 5 in a2-talk, a2-amigos renumbered 6, 12 min, skill mix, vocab >= 5, image exists, quiz kinds, coverage", () => {
  const lesson = lessons.find((l) => l.id === "a2-tempos-livres");
  assert.ok(lesson, "a2-tempos-livres missing");
  assert.equal(lesson.level, "A2");
  assert.equal(lesson.unitId, "a2-talk");
  assert.equal(lesson.order, 5, "inserted in a2-talk at order 5 (after a2-trabalho at 4)");
  assert.equal(lessons.find((l) => l.id === "a2-trabalho")?.order, 4, "a2-trabalho stays at 4");
  assert.equal(lessons.find((l) => l.id === "a2-amigos")?.order, 6, "a2-amigos renumbered 5→6 (display-only, progress is id-keyed)");
  assert.equal(lesson.minutes, 12);
  assert.equal(lesson.skill, "mix");
  assert.equal(lesson.image, "/scenes/miradouro.jpg");
  assert.ok(existsSync(join(root, "public", lesson.image)), "lesson image must exist under public/");
  const vocab = lesson.sections.find((s) => s.type === "vocab");
  assert.ok(vocab && vocab.items.length >= 5, "vocab section with >=5 items (feeds Palavras on completion)");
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
  for (const re of [/futebol/i, /praia/i, /arraial/i, /convite/i, /basquetebol/i, /adepto/i]) {
    assert.ok(re.test(all), `coverage: ${re} missing from a2-tempos-livres`);
  }
});

test("portugal-note.tsx renders SpeakButton only for the pt form", () => {
  const src = readFileSync(new URL("../src/components/portugal-note.tsx", import.meta.url), "utf8");
  const speakButtons = [...src.matchAll(/<SpeakButton\b[^>]*>/g)].map((m) => m[0]);
  assert.equal(speakButtons.length, 1, "exactly one SpeakButton, on the Portugal row");
  assert.ok(speakButtons[0].includes("text={note.pt}"), "the SpeakButton plays only note.pt");
  assert.ok(!/<SpeakButton\b[^>]*note\.br/.test(src), "the br form is never playable");
});

test("lesson-player renders the note below the current non-quiz section", () => {
  const src = readFileSync(new URL("../src/components/lesson-player.tsx", import.meta.url), "utf8");
  assert.ok(src.includes("<SectionView section={section} />"), "SectionView render site");
  assert.ok(
    /section\.ptNote && <PortugalNote note=\{section\.ptNote\} \/>/.test(src),
    "ptNote render site below SectionView",
  );
});

test("a2-papeis (#225): appended at max a2-life order + 1, 12 min, skill mix, vocab >= 5, image exists, quiz kinds, coverage, você dialogue", () => {
  const lesson = lessons.find((l) => l.id === "a2-papeis");
  assert.ok(lesson, "a2-papeis missing");
  assert.equal(lesson.level, "A2");
  assert.equal(lesson.unitId, "a2-life");
  assert.equal(lesson.unit, "Out in life");
  // Same append-stable formulation as the a2-telefone/a2-ctt-banco/a2-casa pins.
  const life = lessons.filter((l) => l.unitId === "a2-life");
  const before = life.slice(0, life.findIndex((l) => l.id === "a2-papeis"));
  assert.equal(
    lesson.order,
    Math.max(...before.map((l) => l.order)) + 1,
    "appended in a2-life: order = max+1 of the lessons before it, never renumber existing lessons",
  );
  assert.equal(lesson.minutes, 12);
  assert.equal(lesson.skill, "mix");
  assert.equal(lesson.image, "/scenes/centro-saude.jpg");
  assert.ok(existsSync(join(root, "public", lesson.image)), "lesson image must exist under public/");
  const vocab = lesson.sections.find((s) => s.type === "vocab");
  assert.ok(vocab && vocab.items.length >= 5, "vocab section with >=5 items (feeds Palavras on completion, offline via localStorage)");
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
  for (const re of [/nif/i, /finanças/i, /segurança social/i, /cartão de cidadão/i, /loja do cidadão/i, /marca/i, /você/i]) {
    assert.ok(re.test(all), `coverage: ${re} missing from a2-papeis`);
  }
  const dialogue = lesson.sections.find((s) => s.type === "dialogue");
  assert.ok(dialogue && "lines" in dialogue, "a counter dialogue is required (#225 AC)");
  const clerk = dialogue.lines.filter((l) => l.speaker === "Clerk").map((l) => l.pt).join(" ");
  assert.ok(/consigo|o seu|vá ao guichê/i.test(clerk), "the clerk must use the você register");
  assert.ok(!/\b(tu és|tu tens|tu queres|és de onde)\b/i.test(clerk), "no tu forms from the clerk");
});

test("a2-restaurante (#344, ADR 0049): appended at max a2-life order + 1, vocab >= 5, image exists, quiz kinds, sumo/suco coverage", () => {
  const lesson = lessons.find((l) => l.id === "a2-restaurante");
  assert.ok(lesson, "a2-restaurante missing");
  assert.equal(lesson.level, "A2");
  assert.equal(lesson.unitId, "a2-life");
  const life = lessons.filter((l) => l.unitId === "a2-life");
  const before = life.slice(0, life.findIndex((l) => l.id === "a2-restaurante"));
  assert.equal(
    lesson.order,
    Math.max(...before.map((l) => l.order)) + 1,
    "appended in a2-life: order = max+1 of the lessons before it, never renumber existing lessons",
  );
  assert.equal(lesson.image, "/scenes/tasca.jpg");
  assert.ok(existsSync(join(root, "public", lesson.image)), "lesson image must exist under public/");
  const vocab = lesson.sections.find((s) => s.type === "vocab");
  assert.ok(vocab && vocab.items.length >= 5, "vocab section with >=5 items (feeds Palavras on completion)");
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
  for (const re of [/sumo/i, /suco/i, /restaurante/i, /conta/i, /ementa/i]) {
    assert.ok(re.test(all), `coverage: ${re} missing from a2-restaurante`);
  }
});

test("B1 content expansion (#344, ADR 0049): 7 new B1 lessons with shape, image, vocab >= 5, quiz kinds", () => {
  const expected = [
    { id: "b1-saude-sns", unitId: "b1-life", order: 4, image: "/scenes/centro-saude.jpg" },
    { id: "b1-cultura", unitId: "b1-listen-read", order: 5, image: "/scenes/books.jpg" },
    { id: "b1-viajar", unitId: "b1-life", order: 5, image: "/scenes/street.jpg" },
    { id: "b1-familia", unitId: "b1-nuance", order: 6, image: "/scenes/family-lunch.jpg" },
    { id: "b1-consumo", unitId: "b1-life", order: 6, image: "/scenes/market.jpg" },
    { id: "b1-tecnologia", unitId: "b1-life", order: 7, image: "/scenes/texting.jpg" },
    { id: "b1-planos-sonhos", unitId: "b1-nuance", order: 7, image: "/scenes/miradouro.jpg" },
  ];
  for (const exp of expected) {
    const lesson = lessons.find((l) => l.id === exp.id);
    assert.ok(lesson, `${exp.id} missing`);
    assert.equal(lesson.level, "B1", `${exp.id}: level must be B1`);
    assert.equal(lesson.unitId, exp.unitId, `${exp.id}: unitId mismatch`);
    assert.equal(lesson.order, exp.order, `${exp.id}: order mismatch`);
    assert.equal(lesson.image, exp.image, `${exp.id}: image mismatch`);
    assert.ok(existsSync(join(root, "public", lesson.image)), `${exp.id}: image must exist under public/`);
    const vocab = lesson.sections.find((s) => s.type === "vocab");
    assert.ok(vocab && vocab.items.length >= 5, `${exp.id}: vocab section with >=5 items`);
    const sectionTypes = lesson.sections.map((s) => s.type);
    for (const t of ["intro", "vocab", "grammar", "dialogue", "culture"]) {
      assert.ok(sectionTypes.includes(t), `${exp.id}: missing ${t} section`);
    }
    assert.ok(lesson.quiz.length >= 5, `${exp.id}: quiz needs >=5 questions`);
    for (const q of lesson.quiz) {
      assert.ok(q.explain.trim(), `${exp.id}/${q.id}: explain required`);
      if (q.kind === "listen") assert.ok(q.speak?.trim(), `${exp.id}/${q.id}: listen needs a speak line`);
      if (q.kind === "type") assert.ok(q.accept?.length, `${exp.id}/${q.id}: type needs accept`);
    }
  }
});
