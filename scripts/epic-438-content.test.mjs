import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const tmp = mkdtempSync(join(root, ".epic-438-test-"));
after(() => rmSync(tmp, { recursive: true, force: true }));
const compiled = new Map();
function compile(file) {
  if (compiled.has(file)) return compiled.get(file);
  const dest = join(tmp, file.replace(/\W/g, "_") + ".mjs");
  compiled.set(file, dest);
  const out = ts
    .transpileModule(read(file), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    })
    .outputText.replace(/from "(@\/|\.\.?\/)([^"]+)"/g, (_, lead, path) => {
      const base = lead === "@/" ? `src/${path}` : join(dirname(file), lead + path);
      const dep = [".ts", ".tsx"].map((ext) => base + ext).find((file) => existsSync(join(root, file)));
      return `from "${pathToFileURL(compile(dep)).href}"`;
    });
  writeFileSync(dest, out);
  return dest;
}
const load = (file) => import(pathToFileURL(compile(file)).href);
const C = await load("src/data/curriculum.ts");
const listening = await load("src/data/ciple-listening.ts");

function vocab(lessonId, pt) {
  const lesson = C.getLesson(lessonId);
  const items = lesson.sections.find((section) => section.type === "vocab").items;
  const item = items.find((item) => item.pt === pt);
  assert.ok(item, `${lessonId} contains ${pt}`);
  return item;
}

function allVocab() {
  return C.lessons.flatMap((lesson) =>
    lesson.sections
      .filter((section) => section.type === "vocab")
      .flatMap((section) => section.items.map((item) => ({ lessonId: lesson.id, ...item }))),
  );
}

test("#438 W24: service-counter vocabulary uses the Portugal form guiché", () => {
  const item = vocab("a2-papeis", "o guiché");
  assert.equal(item.examplePt, "É no guiché três.");
  for (const path of ["src/data/a2.ts", "src/data/service-scenes.ts"]) {
    assert.doesNotMatch(read(path), /guichê/, path);
    assert.match(read(path), /guiché/, path);
  }
});

test("#438 W25: scene dialogue matches its declared você register", () => {
  const family = C.getSocialScene("social-almoco-familia");
  assert.match(family.lines[0].pt, /Entre, entre/);
  const familyScenario = C.speakScenarios.find((item) => item.id === "almoco-familia");
  assert.equal(familyScenario.register, "você");
  assert.match(familyScenario.openerPt, /Entre, entre/);
  const saudade = C.speakScenarios.find((item) => item.id === "saudade-talk");
  assert.equal(saudade.register, "você");
  assert.equal(saudade.openerPt, "Já se sente à-vontade, ou ainda tem saudades de casa?");
  for (const id of ["escrita-mensagem", "escrita-email"]) {
    const scenario = C.speakScenarios.find((item) => item.id === id);
    assert.equal(scenario.register, "você");
    assert.match(scenario.openerPt, /Mostre-me/);
  }
  const imt = C.getServiceScene("service-imt");
  assert.match(imt.lines.find((line) => line.pt.includes("formulário")).pt, /preencha este formulário/);
  const lessonText = JSON.stringify(C.getLesson("a2-imt"));
  assert.match(lessonText, /preencha este formulário/);
  assert.doesNotMatch(lessonText, /preenche este formulário/);
  const pharmacy = listening.cipleListeningSet.items.find((item) => item.id === "ouvir-farmacia");
  assert.match(pharmacy.text, /Tome um comprimido/);
});

test("#438 W26: quiz accept lists reject forms that the drills correct", () => {
  const accepted = C.grammarDrills.flatMap((drill) =>
    drill.quiz.flatMap((question) => question.accept ?? []),
  );
  for (const invalid of [
    "vou comprar-o",
    "para mim ir",
    "dar lhe a ia",
    "lembro-me de você",
    "salvo se haja",
  ]) {
    assert.ok(!accepted.includes(invalid), `reject ${invalid}`);
  }
  for (const valid of [
    "vou comprá-lo",
    "para eu ir",
    "dar-lha-ia",
    "lembro-me de ti",
    "salvo se houver um problema",
  ]) {
    assert.ok(accepted.includes(valid), `keep ${valid}`);
  }
});

test("#438 W27: reflexive and imperfect-subjunctive paradigms match their quizzes", () => {
  const relationships = JSON.stringify(C.getLesson("b1-familia"));
  assert.match(relationships, /dou-me, dás-te, dá-se, damos-nos, dão-se/);
  assert.doesNotMatch(relationships, /dás-se/);
  const drill = C.getGrammar("gram-b2-se-tivesse");
  assert.match(drill.body, /tivesse, fizesse, pudesse, viesse/);
  assert.doesNotMatch(drill.body, /potesse/);
});

test("#438 W28: clitic examples avoid a double object and relative em que is not in the subjunctive list", () => {
  const mesoclise = C.getGrammar("gram-b2-mesoclase");
  assert.match(mesoclise.body, /dou-lhe o livro hoje/);
  assert.equal(mesoclise.examples[2].pt, "Dou-lhe o livro hoje.");
  assert.doesNotMatch(JSON.stringify(mesoclise), /Dou-lho o livro/);
  const conjunctions = C.getGrammar("gram-c2-conjuntivo-avancado");
  assert.doesNotMatch(conjunctions.body, /sem que \(without\), em que/);
  assert.match(conjunctions.body, /relative em que/);
  assert.match(conjunctions.body, /indicative/);
});

test("#438 W29: every vocabulary hint is present and avoids Brazilian de respellings", () => {
  const items = allVocab();
  assert.equal(items.filter((item) => !item.hint.trim()).length, 0);
  for (const item of items) {
    assert.doesNotMatch(
      item.hint,
      /jee|VER-je|(^|\s)(de|je)(?=\s|$)/,
      `${item.lessonId}: ${item.pt} -> ${item.hint}`,
    );
  }
});

test("#438 W29: hints keep the sounds of the full lemma and SNS 24 uses Portuguese", () => {
  const expected = new Map([
    ["a1-mesa\u0000uma mesa para dois", "oo-MEH-zuh puh-ruh DOYSH"],
    ["a2-planos\u0000à noite / de manhã / à tarde", "uh NOY-te / duh muhn-YONG / uh TAR-de"],
    ["a2-farmacia\u0000preciso de um médico", "pre-SEE-zoo duh oong MEH-dee-koo"],
    ["b1-planos-sonhos\u0000se eu pudesse…", "seh eh-oo poo-DEH-shuh"],
    ["b1-predio\u0000a reclamação", "reh-klah-mah-SOW̃"],
    ["b1-saude-sns\u0000a lista de espera", "uh LEE-shuh duh ish-PEH-ruh"],
    ["b1-saude-sns\u0000o número de utente", "oo NOO-meh-roo duh oo-TEN-tay"],
    ["b2-saudade\u0000estou farto de", "shtoh FAR-too duh"],
    ["b2-saudade\u0000faz-me confusão", "fash-meh kon-foo-ZOW̃"],
    ["b2-debate\u0000vamos deixar isso", "VAH-moosh day-SHAR EES-hoo"],
    ["c2-filosofica\u0000em abstrato", "aiñ ahp-STRUH-tuh"],
  ]);
  for (const [key, hint] of expected) {
    const [lessonId, pt] = key.split("\u0000");
    assert.equal(vocab(lessonId, pt).hint, hint, `${lessonId}: ${pt}`);
  }
  const sns = vocab("a2-saude", "o SNS 24");
  assert.equal(sns.hint, "ess-ehn-ess VEEN-teh ee KWAH-troo");
  assert.equal(sns.examplePt, "Para aconselhamento, ligue o SNS 24.");
  assert.doesNotMatch(JSON.stringify(sns), /vente|Para advice/);
});

test("#438 W30: reading models and examples use correct European Portuguese", () => {
  const readingSource = read("src/data/reading.ts");
  assert.ok(!/novedade|Conteia|acontecimientos|convide-o/.test(readingSource));
  assert.match(readingSource, /Incluí uma novidade e fiz uma pergunta/);
  assert.match(readingSource, /sobre acontecimentos, situações ou opiniões/);
  assert.match(readingSource, /\(tu\): convida-o para passar/);
  assert.doesNotMatch(read("src/data/a2.ts"), /desde de manhã/);
  assert.match(read("src/data/a2.ts"), /desde manhã/);
  for (const path of ["src/data/grammar.ts", "src/data/c1.ts"]) {
    assert.doesNotMatch(read(path), /\bamanha\b/, path);
    assert.match(read(path), /amanhã/, path);
  }
  assert.equal(vocab("c2-filosofica", "em abstrato").examplePt, "Em abstrato, concordo; em concreto, não.");
});

test("#438 W35: the weekly recap labels word reviews in Portuguese", () => {
  const source = read("src/components/weekly-recap.tsx");
  assert.match(source, /Palavras reviews/);
  assert.doesNotMatch(source, /Palabras reviews/);
});
