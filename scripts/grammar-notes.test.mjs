/** #160 (ADR 0024): Portugal notes on grammar drills — the `gram-a1-enclise` drill
 * shape (A1, 4th position, 8 min, 7 questions of all four kinds, `listen` has
 * `speak`, `type` has `accept`), the `ptNote` shape on `gram-a1-enclise` and
 * `gram-b2-cliticos`, the single render site in `grammar/$id.tsx` (below the
 * examples list, above "Start the drill"), exactly one `SpeakButton` on `note.pt`
 * in `portugal-note.tsx`, the per-level >=3 drills guard, and the reworded
 * "at least three" copy sites.
 * #161 (gap G2): the `gram-a2-imperativo` drill shape (A2, 4th position, 8 min,
 * 7 questions of all four kinds), its coverage (affirmative + negative
 * imperativo, tu / você / o senhor, dá-me vs dá-lhe placement) and its ptNote
 * (Brazilian proclise side by side).
 * #165 (gap G4, ADR 0028): the `gram-a2-comparativos` drill shape (A2, 5th
 * position, 8 min, 7 questions of all four kinds), its coverage (mais/menos …
 * do que, o mais / o menos + adjective, the irregulars melhor/pior/maior/menor)
 * and its ptNote (PT keeps "do que", BR drops it).
 * #166 (gap G3, ADR 0029): the `gram-b1-perfeito-composto` drill shape (B1,
 * 4th position, 10 min, 7 questions of all four kinds), its coverage (ter +
 * participle, the irregulars feito/dito/visto/posto, the composto-vs-simples
 * contrast) and its ptNote (PT keeps "tenho …", BR uses the simple pretérito).
 * #175 (gap G6, plan #206 — no ADR, owner decision): the `gram-b1-passiva`
 * drill appended as the 5th B1 drill (10 min, 7 questions of all four kinds),
 * its coverage (ser + participle agreement foi escrita / foram escritas, the
 * por agent, the dizem que contrast) and its ptNote (PT analytic passive vs
 * BR active / se-passive); GLOSSARY B1 count updated in the same PR.
 * #223: the `gram-a2-pronomes` drill appended as the 6th A2 drill (8 min, 8
 * questions of all four kinds — #223 asks for at least 8 including `type`),
 * its coverage (o/a/os/as + lhe, énclise compro-o, -lo/-la after -r/-s/-z,
 * -no/-na after a nasal) and its ptNote (PT compro-o vs BR "eu o compro");
 * GLOSSARY A2 count updated in the same PR.
 * #230: the `gram-a2-mais-que-perfeito` drill appended as the 7th A2 drill (8 min, 8 questions of all four kinds \u2014 #230 asks for at least 8), its coverage (ter imperfeito + partic\u00edpio, j\u00e1 tinha sa\u00eddo set against the pret\u00e9rito perfeito sa\u00ed, irregular participles) and its ptNote (PT "tinha sa\u00eddo" vs BR simple pret\u00e9rito); GLOSSARY A2 count updated in the same PR.
 * #231: the `gram-a2-indefinidos` drill appended as the 8th A2 drill (8 min, 8 questions of all four kinds \u2014 #231 asks for at least 8), its coverage (algu\u00e9m/ningu\u00e9m, algum/nenhum with gender agreement, algo/nada, tudo, the double negative n\u00e3o + negative word); GLOSSARY A2 count updated in the same PR.
 * #232: the `gram-b1-discurso` drill appended as the 6th B1 drill (10 min, 8 questions of all four kinds \u2014 #232 asks for at least 8 including `type`), its coverage (disse que with tense shifts choveria/estava/viesse, perguntou se + indicative, pediu que + conjuntivo); GLOSSARY B1 count updated in the same PR.
 * #233: the `gram-b1-conjuntivo-conjuncoes` drill appended as the 7th B1 drill (10 min, 8 questions of all four kinds), its coverage (para que, embora, antes que, caso + conjuntivo, relatives with an indefinite antecedent such as algu\u00e9m que fale) and the Glossary term Conjuntivo in the titlePt (ADR 0026); GLOSSARY B1 count updated in the same PR.
 * #234: the `gram-a1-demonstrativos` drill appended as the 5th A1 drill (8 min, 8 questions of all four kinds \u2014 #234 asks for at least 8), its coverage (este/esse/aquele three-way distance, isto/isso neutrals, em/de contractions neste/daquele) and its ptNote (PT three-way split vs BR "esse" for near); GLOSSARY A1 count updated in the same PR.
 * #241: the `gram-b1-diminutivos` drill appended as the 8th B1 drill (10 min, 8 questions of all four kinds), its coverage (-inho/-zinho, the rarer -ito/-ita, -\u00edssimo vs muito) and its ptNote (diminutives as everyday politeness in PT, bica vs cafezinho); GLOSSARY B1 count updated in the same PR.
 * #245: the `gram-b2-se-tivesse` drill appended as the 4th B2 drill (10 min, at least 8 questions of all four kinds \u2014 #245 asks for at least 8), its coverage (se + imperfeito do conjuntivo + condicional, quem me dera, the se chover contrast); GLOSSARY B2 count updated in the same PR.
 * #246: the `gram-b2-mesoclase` drill appended as the 5th B2 drill (10 min, 8 questions of all four kinds), its coverage (mes\u00f3clise in the future/conditional, dou-lho \u00e9nclise, the lho/lha/mo/to pairs) with recognition items before the production item; GLOSSARY B2 count updated in the same PR.
 * #247: the `gram-b2-gerundio` drill appended as the 6th B2 drill (10 min, 8 questions of all four kinds), its coverage (the adverbial gerúndio, ir + gerúndio, the estar a contrast) and its ptNote (PT plain gerúndio vs BR estar + gerúndio); GLOSSARY B2 count updated in the same PR.
 * #248: the `gram-b2-condicional-composto` drill appended as the 7th B2 drill (10 min, at least 8 questions of all four kinds — #248 asks for at least 8), its coverage (se + mais-que-perfeito do conjuntivo paired with teria + particípio); GLOSSARY B2 count updated in the same PR.
 * #249: the `gram-c1-tempos-compostos` drill appended as the 4th C1 drill (10 min, at least 8 questions of all four kinds — #249 asks for at least 8), its coverage (perfeito composto do conjuntivo que tenha feito, futuro composto terá saído, conjecture); GLOSSARY C1 count updated in the same PR.
 * #294: the `gram-a1-presente-regular` drill inserted as the 2nd A1 drill, right after
 * gram-a1-ser-estar (8 min, 7 questions of all four kinds), its coverage (the full
 * -ar/-er/-ir paradigms, five persons each; the sample sentences in the quiz; no
 * irregular present form in options or examples; no "falámos"); GLOSSARY A1 count
 * updated in the same PR; énclise/demonstrativos position pins move one down.
 * Run with `bun run test` (node --test scripts/*.test.mjs). */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".grammar-notes-test-"));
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

const { grammarDrills } = await load("src/data/curriculum.ts");
const LEVELS = ["A1", "A2", "B1", "B2", "C1"];

test("gram-a1-presente-regular is the 2nd A1 drill: 8 min, 7 questions of all four kinds (#294)", () => {
  const a1 = grammarDrills.filter((d) => d.level === "A1");
  const drill = a1.find((d) => d.id === "gram-a1-presente-regular");
  assert.ok(drill, "gram-a1-presente-regular missing");
  assert.equal(
    a1.indexOf(drill),
    1,
    "gram-a1-presente-regular must be the 2nd A1 drill, right after gram-a1-ser-estar (the Next-drill chain follows array order)",
  );
  assert.equal(drill.level, "A1");
  assert.equal(drill.minutes, 8);
  assert.equal(drill.titlePt, "Presente regular");
  assert.equal(drill.quiz.length, 7);
  assert.deepEqual(
    [...new Set(drill.quiz.map((q) => q.kind))].sort(),
    ["choice", "listen", "truefalse", "type"],
    "all four existing quiz kinds",
  );
  for (const q of drill.quiz) {
    assert.ok(q.explain.trim(), `${drill.id}/${q.id}: explain required`);
    if (q.kind === "listen") assert.ok(q.speak?.trim(), `${q.id}: listen needs a speak line (Play + Slower)`);
    if (q.kind === "type") assert.ok(q.accept?.length, `${q.id}: type needs accept`);
  }
  assert.ok(drill.quiz.some((q) => q.kind === "listen" && q.speak), "at least one listen with speak");
  assert.ok(drill.quiz.some((q) => q.kind === "type" && q.accept?.length), "at least one type item");
  assert.equal(drill.examples.length, 3, "three examples: the three full paradigms");
  assert.equal(
    grammarDrills.filter((d) => d.id === "gram-a1-presente-regular").length,
    1,
    "the drill id is unique",
  );
});

test("gram-a1-presente-regular covers all three conjugations, five persons each, no irregulars (#294)", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-a1-presente-regular");
  assert.ok(drill, "gram-a1-presente-regular missing");
  const all = [
    drill.body,
    ...drill.examples.map((e) => `${e.pt} ${e.en}`),
    ...drill.quiz.flatMap((q) => [q.prompt, ...(q.options ?? []), q.speak ?? "", q.explain, ...(q.accept ?? [])]),
  ].join("\n");
  for (const paradigm of [
    ["falo", "falas", "fala", "falamos", "falam"],
    ["como", "comes", "come", "comemos", "comem"],
    ["abro", "abres", "abre", "abrimos", "abrem"],
  ]) {
    for (const form of paradigm) {
      assert.ok(new RegExp(`(^|[^a-zà-ÿ])${form}([^a-zà-ÿ]|$)`, "i").test(all), `missing ${form}`);
    }
  }
  const optionsAndExamples = [
    ...drill.examples.map((e) => `${e.pt} ${e.en}`),
    ...drill.quiz.flatMap((q) => q.options ?? []),
  ].join("\n");
  const normalized = optionsAndExamples
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
  const irregularForms = [
    "sou", "es", "e", "somos", "sao", "estou", "estas", "esta", "estamos", "estao",
    "tenho", "tens", "tem", "temos", "vou", "vais", "vai", "vamos", "vao",
    "quero", "queres", "quer", "queremos", "querem", "faco", "fazes", "faz", "fazemos", "fazem",
    "posso", "podes", "pode", "podemos", "podem", "digo", "dizes", "diz", "dizemos", "dizem",
    "vejo", "ves", "ve", "vemos", "veem", "sei", "sabes", "sabe", "sabemos", "sabem",
    "dou", "das", "da", "damos", "dao", "venho", "vens", "vem", "vimos",
    "ponho", "poes", "poe", "pomos", "poem", "leio", "les", "le", "lemos", "leem",
  ];
  for (const form of irregularForms) {
    assert.ok(
      !new RegExp(`(^|[^a-z])${form}([^a-z]|$)`).test(normalized),
      `irregular present form '${form}' in an option or example`,
    );
  }
  assert.ok(!/falámos/i.test(optionsAndExamples), '"falámos" is the pretérito, not the present (falamos is fine)');
});

test("gram-a1-enclise is the 5th A1 drill: 8 min, 7 questions of all four kinds", () => {
  const a1 = grammarDrills.filter((d) => d.level === "A1");
  const drill = a1.find((d) => d.id === "gram-a1-enclise");
  assert.ok(drill, "gram-a1-enclise missing");
  assert.equal(
    a1.indexOf(drill),
    4,
    "gram-a1-enclise must be the 5th A1 drill, after gram-a1-presente-regular (the Next-drill chain follows array order)",
  );
  assert.equal(drill.minutes, 8);
  assert.equal(drill.quiz.length, 7);
  assert.deepEqual(
    [...new Set(drill.quiz.map((q) => q.kind))].sort(),
    ["choice", "listen", "truefalse", "type"],
    "all four existing quiz kinds",
  );
  for (const q of drill.quiz) {
    assert.ok(q.explain.trim(), `${drill.id}/${q.id}: explain required`);
    if (q.kind === "listen") assert.ok(q.speak?.trim(), `${q.id}: listen needs a speak line (Play + Slower)`);
    if (q.kind === "type") assert.ok(q.accept?.length, `${q.id}: type needs accept`);
  }
  assert.ok(drill.quiz.some((q) => q.kind === "listen" && q.speak), "at least one listen with speak");
  assert.equal(drill.examples.length, 3, "three examples, like every drill");
});

test("ptNote shape on the drills that carry one: non-empty pt/br/en, pt !== br", () => {
  for (const id of ["gram-a1-enclise", "gram-a2-imperativo", "gram-a2-comparativos", "gram-a2-pronomes", "gram-b1-perfeito-composto", "gram-b1-passiva", "gram-b2-cliticos"]) {
    const drill = grammarDrills.find((d) => d.id === id);
    assert.ok(drill?.ptNote, `${id} needs a ptNote`);
    const { pt, br, en } = drill.ptNote;
    assert.ok(pt.trim() && br.trim() && en.trim(), `${id}: empty ptNote field`);
    assert.notEqual(pt, br, `${id}: pt and br must differ`);
  }
});

test("the gram-a1-enclise ptNote shows the Brazilian order side by side", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-a1-enclise");
  const { pt, br } = drill.ptNote;
  assert.ok(pt.includes("Chamo-me") && pt.includes("Dói-me"), "pt side keeps énclise");
  assert.ok(!/chamo-me|dói-me/i.test(br), "br side must not use énclise");
  assert.ok(/nome é/i.test(br) && /dói/i.test(br), "br side uses proclise / plain order");
});

test("gram-a2-imperativo is the 4th A2 drill: 8 min, 7 questions of all four kinds", () => {
  const a2 = grammarDrills.filter((d) => d.level === "A2");
  const drill = a2.find((d) => d.id === "gram-a2-imperativo");
  assert.ok(drill, "gram-a2-imperativo missing");
  assert.equal(
    a2.indexOf(drill),
    3,
    "gram-a2-imperativo must be the 4th A2 drill (the Next-drill chain follows array order)",
  );
  assert.equal(drill.minutes, 8);
  assert.equal(drill.quiz.length, 7);
  assert.deepEqual(
    [...new Set(drill.quiz.map((q) => q.kind))].sort(),
    ["choice", "listen", "truefalse", "type"],
    "all four existing quiz kinds",
  );
  for (const q of drill.quiz) {
    assert.ok(q.explain.trim(), `${drill.id}/${q.id}: explain required`);
    if (q.kind === "listen") assert.ok(q.speak?.trim(), `${q.id}: listen needs a speak line (Play + Slower)`);
    if (q.kind === "type") assert.ok(q.accept?.length, `${q.id}: type needs accept`);
  }
  assert.ok(drill.quiz.some((q) => q.kind === "listen" && q.speak), "at least one listen with speak");
  assert.equal(drill.examples.length, 3, "three examples, like every drill");
});

test("gram-a2-imperativo covers affirmative + negative, tu / você / o senhor, dá-me vs dá-lhe", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-a2-imperativo");
  assert.ok(drill, "gram-a2-imperativo missing");
  const all = [
    drill.body,
    ...drill.examples.map((e) => e.pt),
    ...drill.quiz.flatMap((q) => [q.prompt, ...(q.options ?? []), ...(q.accept ?? []), q.explain]),
  ].join(" ");
  assert.ok(/dá-me/i.test(all) && /dá-lhe/i.test(all), "dá-me vs dá-lhe placement must be drilled");
  assert.ok(/não (fales|venhas|dês|me dês|lhe dês|diga|venga)/i.test(all), "a negative imperativo form must appear");
  assert.ok(/\bdiga\b|\bvenha\b|\bvá\b|\bdê\b/i.test(all), "the você / o senhor subjunctive form must appear");
});

test("the gram-a2-imperativo ptNote shows the Brazilian proclise side by side", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-a2-imperativo");
  assert.ok(drill?.ptNote, "gram-a2-imperativo needs a ptNote");
  const { pt, br } = drill.ptNote;
  assert.ok(/dá-me|diga-me/i.test(pt), "pt side keeps the enclitic imperativo (dá-me / diga-me)");
  assert.ok(/me dá|me diz/i.test(br), "br side uses proclise (me dá / me diz)");
});

test("gram-a2-comparativos is the 5th A2 drill: 8 min, 7 questions of all four kinds", () => {
  const a2 = grammarDrills.filter((d) => d.level === "A2");
  const drill = a2.find((d) => d.id === "gram-a2-comparativos");
  assert.ok(drill, "gram-a2-comparativos missing");
  assert.equal(
    a2.indexOf(drill),
    4,
    "gram-a2-comparativos must be the 5th A2 drill (the Next-drill chain follows array order)",
  );
  assert.equal(drill.minutes, 8);
  assert.equal(drill.quiz.length, 7);
  assert.deepEqual(
    [...new Set(drill.quiz.map((q) => q.kind))].sort(),
    ["choice", "listen", "truefalse", "type"],
    "all four existing quiz kinds",
  );
  for (const q of drill.quiz) {
    assert.ok(q.explain.trim(), `${drill.id}/${q.id}: explain required`);
    if (q.kind === "listen") assert.ok(q.speak?.trim(), `${q.id}: listen needs a speak line (Play + Slower)`);
    if (q.kind === "type") assert.ok(q.accept?.length, `${q.id}: type needs accept`);
  }
  assert.ok(drill.quiz.some((q) => q.kind === "listen" && q.speak), "at least one listen with speak");
  assert.equal(drill.examples.length, 3, "three examples, like every drill");
});

test("gram-a2-comparativos covers mais/menos … do que, o mais/o menos + adjective, and the irregulars", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-a2-comparativos");
  assert.ok(drill, "gram-a2-comparativos missing");
  const all = [
    drill.body,
    ...drill.examples.map((e) => e.pt),
    ...drill.quiz.flatMap((q) => [q.prompt, ...(q.options ?? []), ...(q.accept ?? []), q.explain]),
  ].join(" ");
  assert.ok(/mais\b[^.]{0,20}do que/i.test(all), "mais … do que must be drilled");
  assert.ok(/menos\b[^.]{0,20}do que/i.test(all), "menos … do que must be drilled");
  assert.ok(/\b[oa] mais\b|\b[oa] menos\b/i.test(all), "o mais / o menos + adjective (superlative) must appear");
  for (const w of ["melhor", "pior", "maior", "menor"]) {
    assert.ok(new RegExp(`\\b${w}\\b`, "i").test(all), `irregular ${w} missing`);
  }
});

test("the gram-a2-comparativos ptNote contrasts PT 'do que' with BR 'que'", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-a2-comparativos");
  assert.ok(drill?.ptNote, "gram-a2-comparativos needs a ptNote");
  const { pt, br } = drill.ptNote;
  assert.ok(/mais\b[^.]{0,20}do que/i.test(pt), "pt side keeps 'do que' (mais … do que)");
  assert.ok(/mais\b[^.]{0,20}que/i.test(br) && !/do que/i.test(br), "br side drops the 'do' (mais … que)");
});

test("gram-a2-pronomes is the 6th A2 drill: 8 min, at least 8 questions of all four kinds (#223)", () => {
  const a2 = grammarDrills.filter((d) => d.level === "A2");
  const drill = a2.find((d) => d.id === "gram-a2-pronomes");
  assert.ok(drill, "gram-a2-pronomes missing");
  assert.equal(
    a2.indexOf(drill),
    5,
    "gram-a2-pronomes must be the 6th A2 drill, appended after gram-a2-comparativos (the Next-drill chain follows array order)",
  );
  assert.equal(drill.minutes, 8);
  assert.ok(drill.quiz.length >= 8, "#223: the quiz needs at least 8 items");
  assert.deepEqual(
    [...new Set(drill.quiz.map((q) => q.kind))].sort(),
    ["choice", "listen", "truefalse", "type"],
    "all four existing quiz kinds",
  );
  for (const q of drill.quiz) {
    assert.ok(q.explain.trim(), `${drill.id}/${q.id}: explain required`);
    if (q.kind === "listen") assert.ok(q.speak?.trim(), `${q.id}: listen needs a speak line (Play + Slower)`);
    if (q.kind === "type") assert.ok(q.accept?.length, `${q.id}: type needs accept`);
  }
  assert.ok(drill.quiz.some((q) => q.kind === "type" && q.accept?.length), "#223: at least one type item");
  assert.ok(drill.quiz.some((q) => q.kind === "listen" && q.speak), "at least one listen with speak");
  assert.equal(drill.examples.length, 3, "three examples, like every drill");
});

test("gram-a2-pronomes covers o/a/os/as + lhe, énclise, -lo/-la after -r/-s/-z, -no/-na after a nasal (#223)", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-a2-pronomes");
  assert.ok(drill, "gram-a2-pronomes missing");
  const all = [
    drill.focus,
    drill.body,
    ...drill.examples.flatMap((e) => [e.pt, e.en]),
    ...drill.quiz.flatMap((q) => [q.prompt, ...(q.options ?? []), ...(q.accept ?? []), q.explain]),
  ].join(" ");
  assert.ok(/\bcompro-o\b/i.test(all), "énclise compro-o must be drilled");
  assert.ok(/\blhe\b/i.test(all), "lhe must be drilled");
  assert.ok(/\bos\b/i.test(all) && /\bas\b/i.test(all), "the plural forms os/as must appear");
  assert.ok(/comprá-lo/i.test(all), "-lo after -r (comprá-lo) must be drilled");
  assert.ok(/lê-lo|fá-lo/i.test(all), "-lo after -s/-z (lê-lo / fá-lo) must be drilled");
  assert.ok(/compram-no/i.test(all) && /dão-na/i.test(all), "-no/-na after a nasal must be drilled");
});

test("the gram-a2-pronomes ptNote contrasts PT compro-o with BR 'eu o compro' (#223)", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-a2-pronomes");
  assert.ok(drill?.ptNote, "gram-a2-pronomes needs a ptNote");
  const { pt, br } = drill.ptNote;
  assert.ok(/compro-o/i.test(pt), "pt side keeps the enclitic compro-o");
  assert.ok(/eu o compro/i.test(br) && !/compro-o/i.test(br), "br side uses proclise (eu o compro)");
});

test("gram-b1-perfeito-composto is the 4th B1 drill: 10 min, 7 questions of all four kinds", () => {
  const b1 = grammarDrills.filter((d) => d.level === "B1");
  const drill = b1.find((d) => d.id === "gram-b1-perfeito-composto");
  assert.ok(drill, "gram-b1-perfeito-composto missing");
  assert.equal(
    b1.indexOf(drill),
    3,
    "gram-b1-perfeito-composto must be the 4th B1 drill (the Next-drill chain follows array order)",
  );
  assert.equal(drill.minutes, 10);
  assert.equal(drill.quiz.length, 7);
  assert.deepEqual(
    [...new Set(drill.quiz.map((q) => q.kind))].sort(),
    ["choice", "listen", "truefalse", "type"],
    "all four existing quiz kinds",
  );
  for (const q of drill.quiz) {
    assert.ok(q.explain.trim(), `${drill.id}/${q.id}: explain required`);
    if (q.kind === "listen") assert.ok(q.speak?.trim(), `${q.id}: listen needs a speak line (Play + Slower)`);
    if (q.kind === "type") assert.ok(q.accept?.length, `${q.id}: type needs accept`);
  }
  assert.ok(drill.quiz.some((q) => q.kind === "listen" && q.speak), "at least one listen with speak");
  assert.equal(drill.examples.length, 3, "three examples, like every drill");
});

test("gram-b1-perfeito-composto covers ter + participle, the irregulars, and the composto-vs-simples contrast", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-b1-perfeito-composto");
  assert.ok(drill, "gram-b1-perfeito-composto missing");
  const all = [
    drill.body,
    ...drill.examples.map((e) => e.pt),
    ...drill.quiz.flatMap((q) => [q.prompt, ...(q.options ?? []), ...(q.accept ?? []), q.explain]),
  ].join(" ");
  assert.ok(/\b(tenho|tens|tem)\s+[a-zà-ú]+/i.test(all), "ter (presente) + participle must be drilled");
  for (const w of ["feito", "dito", "visto", "posto"]) {
    assert.ok(new RegExp(`\\b${w}\\b`, "i").test(all), `irregular participle ${w} missing`);
  }
  assert.ok(/composto/i.test(all) && /simples/i.test(all), "the composto-vs-simples contrast must be drilled");
});

test("the gram-b1-perfeito-composto ptNote contrasts PT 'tenho …' with BR simple pretérito", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-b1-perfeito-composto");
  assert.ok(drill?.ptNote, "gram-b1-perfeito-composto needs a ptNote");
  const { pt, br } = drill.ptNote;
  assert.ok(/\btenho\b/i.test(pt), "pt side keeps ter + participle (tenho andado)");
  assert.ok(/\bandei\b|\bcomi\b|\bfiz\b/i.test(br) && !/\btenho\b/i.test(br), "br side uses the simple pretérito (andei)");
});

test("gram-b1-passiva is the 5th B1 drill: 10 min, 7 questions of all four kinds", () => {
  const b1 = grammarDrills.filter((d) => d.level === "B1");
  const drill = b1.find((d) => d.id === "gram-b1-passiva");
  assert.ok(drill, "gram-b1-passiva missing");
  assert.equal(
    b1.indexOf(drill),
    4,
    "gram-b1-passiva must be the 5th B1 drill, appended after gram-b1-perfeito-composto (the Next-drill chain follows array order)",
  );
  assert.equal(drill.minutes, 10);
  assert.equal(drill.quiz.length, 7);
  assert.deepEqual(
    [...new Set(drill.quiz.map((q) => q.kind))].sort(),
    ["choice", "listen", "truefalse", "type"],
    "all four existing quiz kinds",
  );
  for (const q of drill.quiz) {
    assert.ok(q.explain.trim(), `${drill.id}/${q.id}: explain required`);
    if (q.kind === "listen") assert.ok(q.speak?.trim(), `${q.id}: listen needs a speak line (Play + Slower)`);
    if (q.kind === "type") assert.ok(q.accept?.length, `${q.id}: type needs accept`);
  }
  assert.ok(drill.quiz.some((q) => q.kind === "listen" && q.speak), "at least one listen with speak");
  assert.equal(drill.examples.length, 3, "three examples, like every drill");
});

test("gram-b1-passiva covers ser + participle agreement, the por agent, and the dizem que contrast", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-b1-passiva");
  assert.ok(drill, "gram-b1-passiva missing");
  const all = [
    drill.focus,
    drill.body,
    ...drill.examples.flatMap((e) => [e.pt, e.en]),
    ...drill.quiz.flatMap((q) => [q.prompt, ...(q.options ?? []), ...(q.accept ?? []), q.explain]),
  ].join(" ");
  assert.ok(/foi escrita/i.test(all), "feminine singular agreement (foi escrita) must be drilled");
  assert.ok(/foram escritas/i.test(all), "plural agreement (foram escritas) must be drilled");
  assert.ok(/\bpor\b|pelo|pela/i.test(all), "the por agent must be drilled");
  assert.ok(/dizem que/i.test(all), "the impersonal dizem que contrast must be drilled");
});

test("the gram-b1-passiva ptNote contrasts the PT analytic passive with BR active / se-passive", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-b1-passiva");
  assert.ok(drill?.ptNote, "gram-b1-passiva needs a ptNote");
  const { pt, br } = drill.ptNote;
  assert.ok(/foi aprovada|é controlada/i.test(pt), "pt side keeps the analytic passive (foi aprovada)");
  assert.ok(/aprovaram|aprovou-se/i.test(br) && !/foi aprovada/i.test(br), "br side uses active (aprovaram) or se-passive (aprovou-se)");
});

test("grammar/$id.tsx renders <PortugalNote> only under drill.ptNote, after the examples list", () => {
  const src = readFileSync(new URL("../src/routes/grammar/$id.tsx", import.meta.url), "utf8");
  const m = /drill\.ptNote && <PortugalNote note=\{drill\.ptNote\} \/>/.exec(src);
  assert.ok(m, "render site `drill.ptNote && <PortugalNote note={drill.ptNote} />` missing");
  const examplesEnd = src.indexOf("</ul>");
  const startBtn = src.indexOf("Start the drill");
  assert.ok(
    examplesEnd !== -1 && startBtn !== -1 && examplesEnd < m.index && m.index < startBtn,
    "the note must sit between the examples list and Start the drill",
  );
});

test("portugal-note.tsx keeps exactly one SpeakButton, on note.pt", () => {
  const src = readFileSync(new URL("../src/components/portugal-note.tsx", import.meta.url), "utf8");
  const speakButtons = [...src.matchAll(/<SpeakButton\b[^>]*>/g)].map((x) => x[0]);
  assert.equal(speakButtons.length, 1, "exactly one SpeakButton, on the Portugal row");
  assert.ok(speakButtons[0].includes("text={note.pt}"), "the SpeakButton plays only note.pt");
  assert.ok(!/<SpeakButton\b[^>]*note\.br/.test(src), "the br form is never playable");
});

test("every level keeps at least three drills", () => {
  for (const lv of LEVELS) {
    const n = grammarDrills.filter((d) => d.level === lv).length;
    assert.ok(n >= 3, `${lv} has only ${n} drills`);
  }
});

test("the old 'three on every level' phrasing is gone from the three copy sites", () => {
  const files = ["GLOSSARY.md", "src/routes/grammar/index.tsx", "src/routes/practice.tsx"];
  for (const f of files) {
    const src = readFileSync(join(root, f), "utf8");
    assert.ok(
      !/(?<!at least )three (drills )?on every\s+level/i.test(src),
      `${f}: old phrasing still present`,
    );
    assert.ok(/at least three/i.test(src), `${f}: missing the reworded 'at least three'`);
  }
});

test("gram-a2-mais-que-perfeito is the 7th A2 drill: 8 min, at least 8 questions of all four kinds (#230)", () => {
  const a2 = grammarDrills.filter((d) => d.level === "A2");
  const drill = a2.find((d) => d.id === "gram-a2-mais-que-perfeito");
  assert.ok(drill, "gram-a2-mais-que-perfeito missing");
  assert.equal(
    a2.indexOf(drill),
    6,
    "gram-a2-mais-que-perfeito must be the 7th A2 drill, appended after gram-a2-pronomes (the Next-drill chain follows array order)",
  );
  assert.equal(drill.minutes, 8);
  assert.ok(drill.quiz.length >= 8, "#230: the quiz needs at least 8 items");
  assert.deepEqual(
    [...new Set(drill.quiz.map((q) => q.kind))].sort(),
    ["choice", "listen", "truefalse", "type"],
    "all four existing quiz kinds",
  );
  for (const q of drill.quiz) {
    assert.ok(q.explain.trim(), `${drill.id}/${q.id}: explain required`);
    if (q.kind === "listen") assert.ok(q.speak?.trim(), `${q.id}: listen needs a speak line (Play + Slower)`);
    if (q.kind === "type") assert.ok(q.accept?.length, `${q.id}: type needs accept`);
  }
  assert.ok(drill.quiz.some((q) => q.kind === "type" && q.accept?.length), "#230: at least one type item");
  assert.ok(drill.quiz.some((q) => q.kind === "listen" && q.speak), "at least one listen with speak");
  assert.equal(drill.examples.length, 3, "three examples, like every drill");
});

test("gram-a2-mais-que-perfeito covers ter (imperfeito) + participle set against the pret\u00e9rito perfeito (#230)", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-a2-mais-que-perfeito");
  assert.ok(drill, "gram-a2-mais-que-perfeito missing");
  const all = [
    drill.focus,
    drill.body,
    ...drill.examples.flatMap((e) => [e.pt, e.en]),
    ...drill.quiz.flatMap((q) => [q.prompt, ...(q.options ?? []), ...(q.accept ?? []), q.explain]),
  ].join(" ");
  assert.ok(/tinha sa\u00eddo/i.test(all), "tinha sa\u00eddo must be drilled");
  assert.ok(/imperfeito/i.test(all), "the imperfeito auxiliary must be named");
  assert.ok(/pret\u00e9rito perfeito/i.test(all) && /(sa\u00ed|comi|fui)/i.test(all), "the contrast with the pret\u00e9rito perfeito must be drilled");
  assert.ok(/\bfeito\b|\bdito\b|\bvisto\b|\bposto\b/i.test(all), "an irregular participle must appear");
});

test("the gram-a2-mais-que-perfeito ptNote contrasts PT 'tinha sa\u00eddo' with the BR simple pret\u00e9rito (#230)", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-a2-mais-que-perfeito");
  assert.ok(drill?.ptNote, "gram-a2-mais-que-perfeito needs a ptNote");
  const { pt, br } = drill.ptNote;
  assert.ok(/\btinha\b/i.test(pt), "pt side keeps ter (imperfeito) + participle (tinha sa\u00eddo)");
  assert.ok(/(sa\u00ed|comi|fui)/i.test(br) && !/\btinha\b/i.test(br), "br side uses the simple pret\u00e9rito (j\u00e1 sa\u00ed)");
});

test("gram-a2-indefinidos is the 8th A2 drill: 8 min, at least 8 questions of all four kinds (#231)", () => {
  const a2 = grammarDrills.filter((d) => d.level === "A2");
  const drill = a2.find((d) => d.id === "gram-a2-indefinidos");
  assert.ok(drill, "gram-a2-indefinidos missing");
  assert.equal(
    a2.indexOf(drill),
    7,
    "gram-a2-indefinidos must be the 8th A2 drill, appended after gram-a2-mais-que-perfeito (the Next-drill chain follows array order)",
  );
  assert.equal(drill.minutes, 8);
  assert.ok(drill.quiz.length >= 8, "#231: the quiz needs at least 8 items");
  assert.deepEqual(
    [...new Set(drill.quiz.map((q) => q.kind))].sort(),
    ["choice", "listen", "truefalse", "type"],
    "all four existing quiz kinds",
  );
  for (const q of drill.quiz) {
    assert.ok(q.explain.trim(), `${drill.id}/${q.id}: explain required`);
    if (q.kind === "listen") assert.ok(q.speak?.trim(), `${q.id}: listen needs a speak line (Play + Slower)`);
    if (q.kind === "type") assert.ok(q.accept?.length, `${q.id}: type needs accept`);
  }
  assert.ok(drill.quiz.some((q) => q.kind === "type" && q.accept?.length), "#231: at least one type item");
  assert.ok(drill.quiz.some((q) => q.kind === "listen" && q.speak), "at least one listen with speak");
  assert.equal(drill.examples.length, 3, "three examples, like every drill");
});

test("gram-a2-indefinidos covers algu\u00e9m/ningu\u00e9m, algum/nenhum, tudo/nada and the double negative (#231)", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-a2-indefinidos");
  assert.ok(drill, "gram-a2-indefinidos missing");
  const all = [
    drill.focus,
    drill.body,
    ...drill.examples.flatMap((e) => [e.pt, e.en]),
    ...drill.quiz.flatMap((q) => [q.prompt, ...(q.options ?? []), ...(q.accept ?? []), q.explain]),
  ].join(" ");
  for (const w of ["algu\u00e9m", "ningu\u00e9m", "algum", "nenhum", "tudo", "nada"]) {
    assert.ok(new RegExp(w, "i").test(all), `indefinite ${w} missing`);
  }
  assert.ok(/n\u00e3o vi ningu\u00e9m/i.test(all), "the double negative (n\u00e3o + ningu\u00e9m) must be drilled");
  assert.ok(/nenhuma/i.test(all), "feminine agreement (nenhuma) must be drilled");
});

test("gram-b1-discurso is the 6th B1 drill: 10 min, at least 8 questions of all four kinds incl. type (#232)", () => {
  const b1 = grammarDrills.filter((d) => d.level === "B1");
  const drill = b1.find((d) => d.id === "gram-b1-discurso");
  assert.ok(drill, "gram-b1-discurso missing");
  assert.equal(
    b1.indexOf(drill),
    5,
    "gram-b1-discurso must be the 6th B1 drill, appended after gram-b1-passiva (the Next-drill chain follows array order)",
  );
  assert.equal(drill.minutes, 10);
  assert.ok(drill.quiz.length >= 8, "#232: the quiz needs at least 8 items");
  assert.deepEqual(
    [...new Set(drill.quiz.map((q) => q.kind))].sort(),
    ["choice", "listen", "truefalse", "type"],
    "all four existing quiz kinds",
  );
  for (const q of drill.quiz) {
    assert.ok(q.explain.trim(), `${drill.id}/${q.id}: explain required`);
    if (q.kind === "listen") assert.ok(q.speak?.trim(), `${q.id}: listen needs a speak line (Play + Slower)`);
    if (q.kind === "type") assert.ok(q.accept?.length, `${q.id}: type needs accept`);
  }
  assert.ok(drill.quiz.some((q) => q.kind === "type" && q.accept?.length), "#232: at least one type item");
  assert.ok(drill.quiz.some((q) => q.kind === "listen" && q.speak), "at least one listen with speak");
  assert.equal(drill.examples.length, 3, "three examples, like every drill");
});

test("gram-b1-discurso covers tense/person shifts after disse que, perguntou se and pediu que (#232)", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-b1-discurso");
  assert.ok(drill, "gram-b1-discurso missing");
  const all = [
    drill.focus,
    drill.body,
    ...drill.examples.flatMap((e) => [e.pt, e.en]),
    ...drill.quiz.flatMap((q) => [q.prompt, ...(q.options ?? []), ...(q.accept ?? []), q.explain]),
  ].join(" ");
  assert.ok(/disse que/i.test(all), "disse que must be drilled");
  assert.ok(/perguntou se/i.test(all), "perguntou se must be drilled");
  assert.ok(/pediu (que|me que)/i.test(all), "pediu que must be drilled");
  assert.ok(/choveria|estava|viesse/i.test(all), "a tense/person shift (choveria / estava / viesse) must be drilled");
  assert.ok(/fechasse/i.test(all), "the conjuntivo after pediu que must be drilled");
});

test("gram-b1-conjuntivo-conjuncoes is the 7th B1 drill: 10 min, 8 questions of all four kinds (#233)", () => {
  const b1 = grammarDrills.filter((d) => d.level === "B1");
  const drill = b1.find((d) => d.id === "gram-b1-conjuntivo-conjuncoes");
  assert.ok(drill, "gram-b1-conjuntivo-conjuncoes missing");
  assert.equal(
    b1.indexOf(drill),
    6,
    "gram-b1-conjuntivo-conjuncoes must be the 7th B1 drill, appended after gram-b1-discurso (the Next-drill chain follows array order)",
  );
  assert.equal(drill.minutes, 10);
  assert.ok(drill.quiz.length >= 8, "8 questions, like the other new B1 drill");
  assert.deepEqual(
    [...new Set(drill.quiz.map((q) => q.kind))].sort(),
    ["choice", "listen", "truefalse", "type"],
    "all four existing quiz kinds",
  );
  for (const q of drill.quiz) {
    assert.ok(q.explain.trim(), `${drill.id}/${q.id}: explain required`);
    if (q.kind === "listen") assert.ok(q.speak?.trim(), `${q.id}: listen needs a speak line (Play + Slower)`);
    if (q.kind === "type") assert.ok(q.accept?.length, `${q.id}: type needs accept`);
  }
  assert.ok(drill.quiz.some((q) => q.kind === "type" && q.accept?.length), "at least one type item");
  assert.ok(drill.quiz.some((q) => q.kind === "listen" && q.speak), "at least one listen with speak");
  assert.equal(drill.examples.length, 3, "three examples, like every drill");
});

test("gram-b1-conjuntivo-conjuncoes covers para que, embora, antes que, caso and indefinite relatives, and says conjuntivo (ADR 0026, #233)", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-b1-conjuntivo-conjuncoes");
  assert.ok(drill, "gram-b1-conjuntivo-conjuncoes missing");
  assert.ok(/conjuntivo/i.test(drill.titlePt), "#233: the titlePt must use the Glossary term Conjuntivo");
  assert.ok(!/subjuntivo/i.test(`${drill.title}\n${drill.titlePt}`), "ADR 0026: no 'subjuntivo' in the titles");
  const all = [
    drill.focus,
    drill.body,
    ...drill.examples.flatMap((e) => [e.pt, e.en]),
    ...drill.quiz.flatMap((q) => [q.prompt, ...(q.options ?? []), ...(q.accept ?? []), q.explain]),
  ].join(" ");
  for (const w of ["para que", "embora", "antes que", "caso"]) {
    assert.ok(new RegExp(w, "i").test(all), `conjunction '${w}' missing`);
  }
  assert.ok(/algu\u00e9m que/i.test(all), "a relative with an indefinite antecedent (algu\u00e9m que\u2026) must be drilled");
  assert.ok(/fale|saiba|passe|esteja|chova|haja/i.test(all), "conjuntivo verb forms must be drilled");
});

test("gram-a1-demonstrativos is the 6th A1 drill: 8 min, at least 8 questions of all four kinds (#234)", () => {
  const a1 = grammarDrills.filter((d) => d.level === "A1");
  const drill = a1.find((d) => d.id === "gram-a1-demonstrativos");
  assert.ok(drill, "gram-a1-demonstrativos missing");
  assert.equal(
    a1.indexOf(drill),
    5,
    "gram-a1-demonstrativos must be the 6th A1 drill, appended after gram-a1-enclise (the Next-drill chain follows array order)",
  );
  assert.equal(drill.minutes, 8);
  assert.ok(drill.quiz.length >= 8, "#234: the quiz needs at least 8 items");
  assert.deepEqual(
    [...new Set(drill.quiz.map((q) => q.kind))].sort(),
    ["choice", "listen", "truefalse", "type"],
    "all four existing quiz kinds",
  );
  for (const q of drill.quiz) {
    assert.ok(q.explain.trim(), `${drill.id}/${q.id}: explain required`);
    if (q.kind === "listen") assert.ok(q.speak?.trim(), `${q.id}: listen needs a speak line (Play + Slower)`);
    if (q.kind === "type") assert.ok(q.accept?.length, `${q.id}: type needs accept`);
  }
  assert.ok(drill.quiz.some((q) => q.kind === "type" && q.accept?.length), "#234: at least one type item");
  assert.ok(drill.quiz.some((q) => q.kind === "listen" && q.speak), "at least one listen with speak");
  assert.equal(drill.examples.length, 3, "three examples, like every drill");
});

test("gram-a1-demonstrativos covers the three-way distance, the neutrals and the em/de contractions (#234)", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-a1-demonstrativos");
  assert.ok(drill, "gram-a1-demonstrativos missing");
  const all = [
    drill.focus,
    drill.body,
    ...drill.examples.flatMap((e) => [e.pt, e.en]),
    ...drill.quiz.flatMap((q) => [q.prompt, ...(q.options ?? []), ...(q.accept ?? []), q.explain]),
  ].join(" ");
  for (const w of ["este", "esse", "aquele"]) {
    assert.ok(new RegExp(`\\b${w}\\b`, "i").test(all), `demonstrative ${w} missing`);
  }
  assert.ok(/\bisto\b/i.test(all), "the neutral isto must be drilled");
  assert.ok(/\bneste\b/i.test(all), "em + este = neste must be drilled");
  assert.ok(/\bdaquele\b/i.test(all), "de + aquele = daquele must be drilled");
});

test("the gram-a1-demonstrativos ptNote contrasts the PT three-way split with BR 'esse' for near (#234)", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-a1-demonstrativos");
  assert.ok(drill?.ptNote, "gram-a1-demonstrativos needs a ptNote");
  const { pt, br } = drill.ptNote;
  assert.ok(/\beste\b/i.test(pt) && /\besse\b/i.test(pt), "pt side keeps este (near speaker) and esse (near listener)");
  assert.ok(/\besse\b/i.test(br) && !/\beste\b/i.test(br), "br side uses esse for the near object");
});

test("gram-b1-diminutivos is the 8th B1 drill: 10 min, at least 8 questions of all four kinds (#241)", () => {
  const b1 = grammarDrills.filter((d) => d.level === "B1");
  const drill = b1.find((d) => d.id === "gram-b1-diminutivos");
  assert.ok(drill, "gram-b1-diminutivos missing");
  assert.equal(
    b1.indexOf(drill),
    7,
    "gram-b1-diminutivos must be the 8th B1 drill, appended after gram-b1-conjuntivo-conjuncoes (the Next-drill chain follows array order)",
  );
  assert.equal(drill.minutes, 10);
  assert.ok(drill.quiz.length >= 8, "#241: the quiz needs at least 8 items");
  assert.deepEqual(
    [...new Set(drill.quiz.map((q) => q.kind))].sort(),
    ["choice", "listen", "truefalse", "type"],
    "all four existing quiz kinds",
  );
  for (const q of drill.quiz) {
    assert.ok(q.explain.trim(), `${drill.id}/${q.id}: explain required`);
    if (q.kind === "listen") assert.ok(q.speak?.trim(), `${q.id}: listen needs a speak line (Play + Slower)`);
    if (q.kind === "type") assert.ok(q.accept?.length, `${q.id}: type needs accept`);
  }
  assert.ok(drill.quiz.some((q) => q.kind === "type" && q.accept?.length), "#241: at least one type item");
  assert.ok(drill.quiz.some((q) => q.kind === "listen" && q.speak), "at least one listen with speak");
  assert.equal(drill.examples.length, 3, "three examples, like every drill");
});

test("gram-b1-diminutivos covers -inho/-zinho, -ito, -\u00edssimo and muito (#241)", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-b1-diminutivos");
  assert.ok(drill, "gram-b1-diminutivos missing");
  const all = [
    drill.focus,
    drill.body,
    ...drill.examples.flatMap((e) => [e.pt, e.en]),
    ...drill.quiz.flatMap((q) => [q.prompt, ...(q.options ?? []), ...(q.accept ?? []), q.explain]),
  ].join(" ");
  assert.ok(/zinho/i.test(all), "the -zinho form must be drilled");
  assert.ok(/casinha|cafezinho|florzinha|bocadinho|volinha/i.test(all), "an -inho/-zinho form must be drilled");
  assert.ok(/pequenito|livrito/i.test(all), "the rarer -ito/-ita variant must be drilled");
  assert.ok(/\u00edssimo/i.test(all), "the -\u00edssimo superlative must be drilled");
  assert.ok(/\bmuito\b/i.test(all), "the muito + adjective alternative must be drilled");
});

test("the gram-b1-diminutivos ptNote notes how often diminutives are used in Portugal (#241)", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-b1-diminutivos");
  assert.ok(drill?.ptNote, "gram-b1-diminutivos needs a ptNote");
  const { pt, br, en } = drill.ptNote;
  assert.ok(pt.trim() && br.trim() && en.trim(), "empty ptNote field");
  assert.notEqual(pt, br, "pt and br must differ");
  assert.ok(/bica/i.test(pt) && /dinho/i.test(pt), "pt side shows the Lisbon form (uma bica + diminutive)");
  assert.ok(/cafezinho/i.test(br) && /pedacinho/i.test(br), "br side uses cafezinho + pedacinho");
  assert.ok(/politeness|affection|everywhere|friendliness|constante/i.test(en), "the en side must say how often they are used");
});

test("gram-b2-se-tivesse is the 4th B2 drill: 10 min, at least 8 questions of all four kinds (#245)", () => {
  const b2 = grammarDrills.filter((d) => d.level === "B2");
  const drill = b2.find((d) => d.id === "gram-b2-se-tivesse");
  assert.ok(drill, "gram-b2-se-tivesse missing");
  assert.equal(
    b2.indexOf(drill),
    3,
    "gram-b2-se-tivesse must be the 4th B2 drill, appended after gram-b2-relativos (the Next-drill chain follows array order)",
  );
  assert.equal(drill.minutes, 10);
  assert.ok(drill.quiz.length >= 8, "#245: the quiz needs at least 8 items");
  assert.deepEqual(
    [...new Set(drill.quiz.map((q) => q.kind))].sort(),
    ["choice", "listen", "rewrite", "truefalse", "type"],
    "all five quiz kinds incl. rewrite (#255)",
  );
  for (const q of drill.quiz) {
    assert.ok(q.explain.trim(), `${drill.id}/${q.id}: explain required`);
    if (q.kind === "listen") assert.ok(q.speak?.trim(), `${q.id}: listen needs a speak line (Play + Slower)`);
    if (q.kind === "type") assert.ok(q.accept?.length, `${q.id}: type needs accept`);
  }
  assert.ok(drill.quiz.some((q) => q.kind === "type" && q.accept?.length), "#245: at least one type item");
  assert.ok(drill.quiz.some((q) => q.kind === "listen" && q.speak), "at least one listen with speak");
  assert.equal(drill.examples.length, 3, "three examples, like every drill");
});

test("gram-b2-se-tivesse covers se + imperfeito do conjuntivo + condicional and quem me dera (#245)", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-b2-se-tivesse");
  assert.ok(drill, "gram-b2-se-tivesse missing");
  assert.ok(/conjuntivo/i.test(drill.titlePt), "#245: the titlePt must use the Glossary term Conjuntivo");
  assert.ok(!/subjuntivo/i.test(`${drill.title}\n${drill.titlePt}`), "ADR 0026: no 'subjuntivo' in the titles");
  const all = [
    drill.focus,
    drill.body,
    ...drill.examples.flatMap((e) => [e.pt, e.en]),
    ...drill.quiz.flatMap((q) => [q.prompt, ...(q.options ?? []), ...(q.accept ?? []), q.explain]),
  ].join(" ");
  assert.ok(/se eu tivesse/i.test(all), "se eu tivesse must be drilled");
  assert.ok(/imperfeito do conjuntivo/i.test(all), "the tense must be named");
  assert.ok(/condicional/i.test(all) && /\bia\b|poderias/i.test(all), "the condicional half must be drilled");
  assert.ok(/quem me dera/i.test(all), "quem me dera must be drilled");
  assert.ok(/se chover|se fizer/i.test(all), "the future if-clause contrast (se chover / se fizer) must be drilled");
});

test("gram-b2-mesoclase is the 5th B2 drill: 10 min, at least 8 questions of all four kinds (#246)", () => {
  const b2 = grammarDrills.filter((d) => d.level === "B2");
  const drill = b2.find((d) => d.id === "gram-b2-mesoclase");
  assert.ok(drill, "gram-b2-mesoclase missing");
  assert.equal(
    b2.indexOf(drill),
    4,
    "gram-b2-mesoclase must be the 5th B2 drill, appended after gram-b2-se-tivesse (the Next-drill chain follows array order)",
  );
  assert.equal(drill.minutes, 10);
  assert.ok(drill.quiz.length >= 8, "#246: the quiz needs at least 8 items");
  assert.deepEqual(
    [...new Set(drill.quiz.map((q) => q.kind))].sort(),
    ["choice", "listen", "truefalse", "type"],
    "all four existing quiz kinds",
  );
  for (const q of drill.quiz) {
    assert.ok(q.explain.trim(), `${drill.id}/${q.id}: explain required`);
    if (q.kind === "listen") assert.ok(q.speak?.trim(), `${q.id}: listen needs a speak line (Play + Slower)`);
    if (q.kind === "type") assert.ok(q.accept?.length, `${q.id}: type needs accept`);
  }
  assert.ok(drill.quiz.some((q) => q.kind === "type" && q.accept?.length), "#246: at least one type item");
  assert.ok(drill.quiz.some((q) => q.kind === "listen" && q.speak), "at least one listen with speak");
  assert.equal(drill.examples.length, 3, "three examples, like every drill");
});

test("gram-b2-mesoclase covers mes\u00f3clise, dou-lho and the lho/lha/mo/to pairs, recognition before production (#246)", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-b2-mesoclase");
  assert.ok(drill, "gram-b2-mesoclase missing");
  const all = [
    drill.focus,
    drill.body,
    ...drill.examples.flatMap((e) => [e.pt, e.en]),
    ...drill.quiz.flatMap((q) => [q.prompt, ...(q.options ?? []), ...(q.accept ?? []), q.explain]),
  ].join(" ");
  assert.ok(/mes\u00f3clise/i.test(all), "mes\u00f3clise must be named");
  assert.ok(/dir-lhe-ei/i.test(all), "dir-lhe-ei must be drilled");
  assert.ok(/dou-lho/i.test(all), "the present-tense \u00e9nclise contrast (dou-lho) must be drilled");
  for (const pair of ["lho", "lha", "mo", "to"]) {
    assert.ok(new RegExp(`\\b${pair}\\b`, "i").test(all), `the pronoun pair ${pair} must be drilled`);
  }
  const firstType = drill.quiz.findIndex((q) => q.kind === "type");
  assert.ok(firstType >= 5, "#246: recognition items come first \u2014 the production (type) item must not be among the first five");
});

test("gram-b2-gerundio is the 6th B2 drill: 10 min, at least 8 questions of all four kinds (#247)", () => {
  const b2 = grammarDrills.filter((d) => d.level === "B2");
  const drill = b2.find((d) => d.id === "gram-b2-gerundio");
  assert.ok(drill, "gram-b2-gerundio missing");
  assert.equal(
    b2.indexOf(drill),
    5,
    "gram-b2-gerundio must be the 6th B2 drill, appended after gram-b2-mesoclase (the Next-drill chain follows array order)",
  );
  assert.equal(drill.minutes, 10);
  assert.ok(drill.quiz.length >= 8, "#247: the quiz needs at least 8 items");
  assert.deepEqual(
    [...new Set(drill.quiz.map((q) => q.kind))].sort(),
    ["choice", "listen", "truefalse", "type"],
    "all four existing quiz kinds",
  );
  for (const q of drill.quiz) {
    assert.ok(q.explain.trim(), `${drill.id}/${q.id}: explain required`);
    if (q.kind === "listen") assert.ok(q.speak?.trim(), `${q.id}: listen needs a speak line (Play + Slower)`);
    if (q.kind === "type") assert.ok(q.accept?.length, `${q.id}: type needs accept`);
  }
  assert.ok(drill.quiz.some((q) => q.kind === "type" && q.accept?.length), "#247: at least one type item");
  assert.ok(drill.quiz.some((q) => q.kind === "listen" && q.speak), "at least one listen with speak");
  assert.equal(drill.examples.length, 3, "three examples, like every drill");
});

test("gram-b2-gerundio covers the adverbial ger\u00fandio, ir + ger\u00fandio and the estar a contrast (#247)", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-b2-gerundio");
  assert.ok(drill, "gram-b2-gerundio missing");
  const all = [
    drill.focus,
    drill.body,
    ...drill.examples.flatMap((e) => [e.pt, e.en]),
    ...drill.quiz.flatMap((q) => [q.prompt, ...(q.options ?? []), ...(q.accept ?? []), q.explain]),
  ].join(" ");
  assert.ok(/ger\u00fandio/i.test(all), "the ger\u00fandio must be named");
  assert.ok(/chegando/i.test(all), "the adverbial ger\u00fandio (chegando a casa) must be drilled");
  assert.ok(/vou chegando|vais chegando|ir \+ ger/i.test(all), "ir + ger\u00fandio must be drilled");
  assert.ok(/estar a/i.test(all), "the estar a + infinitive contrast must be drilled");
});

test("the gram-b2-gerundio ptNote contrasts the PT plain ger\u00fandio with BR estar + ger\u00fandio (#247)", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-b2-gerundio");
  assert.ok(drill?.ptNote, "gram-b2-gerundio needs a ptNote");
  const { pt, br } = drill.ptNote;
  assert.ok(/chegando/i.test(pt) && !/estou chegando/i.test(pt), "pt side uses the plain ger\u00fandio, not estar + ger\u00fandio");
  assert.ok(/estou chegando/i.test(br), "br side uses estar + ger\u00fandio");
});

test("gram-b2-condicional-composto is the 7th B2 drill: 10 min, at least 8 questions of all four kinds (#248)", () => {
  const b2 = grammarDrills.filter((d) => d.level === "B2");
  const drill = b2.find((d) => d.id === "gram-b2-condicional-composto");
  assert.ok(drill, "gram-b2-condicional-composto missing");
  assert.equal(
    b2.indexOf(drill),
    6,
    "gram-b2-condicional-composto must be the 7th B2 drill, appended after gram-b2-gerundio (the Next-drill chain follows array order)",
  );
  assert.equal(drill.minutes, 10);
  assert.ok(drill.quiz.length >= 8, "#248: the quiz needs at least 8 items");
  assert.deepEqual(
    [...new Set(drill.quiz.map((q) => q.kind))].sort(),
    ["choice", "listen", "rewrite", "truefalse", "type"],
    "all five quiz kinds incl. rewrite (#255)",
  );
  for (const q of drill.quiz) {
    assert.ok(q.explain.trim(), `${drill.id}/${q.id}: explain required`);
    if (q.kind === "listen") assert.ok(q.speak?.trim(), `${q.id}: listen needs a speak line (Play + Slower)`);
    if (q.kind === "type") assert.ok(q.accept?.length, `${q.id}: type needs accept`);
  }
  assert.ok(drill.quiz.some((q) => q.kind === "type" && q.accept?.length), "#248: at least one type item");
  assert.ok(drill.quiz.some((q) => q.kind === "listen" && q.speak), "at least one listen with speak");
  assert.equal(drill.examples.length, 3, "three examples, like every drill");
});

test("gram-b2-condicional-composto covers the counterfactual se + tivesse + particípio paired with teria + particípio (#248)", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-b2-condicional-composto");
  assert.ok(drill, "gram-b2-condicional-composto missing");
  const all = [
    drill.focus,
    drill.body,
    ...drill.examples.flatMap((e) => [e.pt, e.en]),
    ...drill.quiz.flatMap((q) => [q.prompt, ...(q.options ?? []), ...(q.accept ?? []), q.explain]),
  ].join(" ");
  assert.ok(/tivesse sabido/i.test(all), "se tivesse sabido must be drilled");
  assert.ok(/teria v/i.test(all), "teria + particípio (teria vindo) must be drilled");
  assert.ok(/mais-que-perfeito/i.test(all), "the mais-que-perfeito do conjuntivo must be named");
  assert.ok(/condicional composto/i.test(all), "the condicional composto must be named");
  assert.ok(/particípio/i.test(all), "the participle must be drilled");
});

test("gram-c1-tempos-compostos is the 4th C1 drill: 10 min, at least 8 questions of all four kinds (#249)", () => {
  const c1 = grammarDrills.filter((d) => d.level === "C1");
  const drill = c1.find((d) => d.id === "gram-c1-tempos-compostos");
  assert.ok(drill, "gram-c1-tempos-compostos missing");
  assert.equal(
    c1.indexOf(drill),
    3,
    "gram-c1-tempos-compostos must be the 4th C1 drill, appended after gram-c1-registo (the Next-drill chain follows array order)",
  );
  assert.equal(drill.minutes, 10);
  assert.ok(drill.quiz.length >= 8, "#249: the quiz needs at least 8 items");
  assert.deepEqual(
    [...new Set(drill.quiz.map((q) => q.kind))].sort(),
    ["choice", "listen", "truefalse", "type"],
    "all four existing quiz kinds",
  );
  for (const q of drill.quiz) {
    assert.ok(q.explain.trim(), `${drill.id}/${q.id}: explain required`);
    if (q.kind === "listen") assert.ok(q.speak?.trim(), `${q.id}: listen needs a speak line (Play + Slower)`);
    if (q.kind === "type") assert.ok(q.accept?.length, `${q.id}: type needs accept`);
  }
  assert.ok(drill.quiz.some((q) => q.kind === "type" && q.accept?.length), "#249: at least one type item");
  assert.ok(drill.quiz.some((q) => q.kind === "listen" && q.speak), "at least one listen with speak");
  assert.equal(drill.examples.length, 3, "three examples, like every drill");
});

test("gram-c1-tempos-compostos covers the perfeito composto do conjuntivo, the futuro composto and conjecture (#249)", () => {
  const drill = grammarDrills.find((d) => d.id === "gram-c1-tempos-compostos");
  assert.ok(drill, "gram-c1-tempos-compostos missing");
  assert.ok(/conjuntivo/i.test(drill.titlePt), "#249: the titlePt must use the Glossary term Conjuntivo");
  assert.ok(!/subjuntivo/i.test(`${drill.title}\n${drill.titlePt}`), "ADR 0026: no 'subjuntivo' in the titles");
  const all = [
    drill.focus,
    drill.body,
    ...drill.examples.flatMap((e) => [e.pt, e.en]),
    ...drill.quiz.flatMap((q) => [q.prompt, ...(q.options ?? []), ...(q.accept ?? []), q.explain]),
  ].join(" ");
  assert.ok(/tenha feito/i.test(all), "the perfeito composto do conjuntivo (que tenha feito) must be drilled");
  assert.ok(/terá saído|teremos feito/i.test(all), "the futuro composto (terá saído) must be drilled");
  assert.ok(/futuro composto/i.test(all), "the futuro composto must be named");
  assert.ok(/perfeito composto do conjuntivo/i.test(all), "the perfeito composto do conjuntivo must be named");
  assert.ok(/conjecture|terá chegado/i.test(all), "the conjecture use of the futuro composto must be drilled");
});
