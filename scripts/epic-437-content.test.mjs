import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const tmp = mkdtempSync(join(root, ".epic-437-test-"));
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

function vocab(lessonId) {
  const lesson = C.getLesson(lessonId);
  return lesson.sections.find((section) => section.type === "vocab").items;
}

test("#437: acorde, reclamação, vejamos and phone openers use European Portuguese", () => {
  const acordar = vocab("a1-rotina").find((item) => item.en === "I wake up");
  assert.equal(acordar.pt, "acordo");
  assert.equal(acordar.examplePt, "Acordo cedo.");
  assert.doesNotMatch(acordar.hint, /muh/);
  assert.equal(vocab("b1-predio").find((item) => item.en === "the complaint").pt, "a reclamação");
  const health = listening.cipleListeningSetC1.items.find((item) => item.id === "ouvir-c1-saude");
  assert.match(health.text, /vejamos/);
  assert.doesNotMatch(health.text, /vêamos/);
  const scene = C.socialScenes.find((item) => item.id === "social-marcar-encontro");
  assert.match(scene.lines[0].pt, /^Está\?/);
  const scenario = C.speakScenarios.find((item) => item.id === "marcar-encontro");
  assert.match(scenario.openerPt, /^Estou!/);
});

test("#437: the polite-help quiz rejects Brazilian proclisis", () => {
  const desk = C.verbDesks.find((item) => item.id === "verb-a2-preterito");
  const question = desk.quiz.find((item) => item.id === "q10");
  assert.ok(question.accept.includes("podia ajudar-me"));
  assert.ok(!question.accept.includes("podia me ajudar"));
});

test("#437: every personal-infinitive drill teaches and tests vós", () => {
  for (const id of [
    "gram-b1-infinitivo",
    "gram-b2-infinitivo-pessoal",
    "gram-c2-infinitivo-pessoal",
  ]) {
    const drill = C.getGrammar(id);
    assert.match(drill.body, /vós/, `${id} teaches vós`);
    assert.ok(
      drill.quiz.some((question) => JSON.stringify(question).includes("vós")),
      `${id} tests vós`,
    );
  }
  assert.match(C.getGrammar("gram-b1-infinitivo").body, /para vós irdes/);
  assert.match(C.getGrammar("gram-b2-infinitivo-pessoal").body, /-des/);
  assert.match(C.getGrammar("gram-c2-infinitivo-pessoal").body, /fazerdes/);
});

test("#437: fazer mesóclise is consistent and fá-lo-ão remains intact", () => {
  const lesson = JSON.stringify(C.getLesson("c2-formal"));
  const mesoclise = C.getGrammar("gram-c2-mesoclise");
  const drill = JSON.stringify(mesoclise);
  assert.match(mesoclise.body, /far-se-á/);
  assert.match(mesoclise.body, /far-se-ia/);
  for (const content of [lesson, drill]) {
    assert.doesNotMatch(content, /fá-se-á|fá-se-ia/);
    assert.match(content, /far-se-á/);
    assert.match(content, /far-se-ia/);
  }
  assert.match(JSON.stringify(C.getGrammar("gram-c1-mesoclise-formal")), /fá-lo-ão/);
});

test("#437: invalid forms are absent from curriculum source", () => {
  for (const path of [
    "src/data/a1.ts",
    "src/data/b1.ts",
    "src/data/ciple-listening.ts",
    "src/data/verbs.ts",
    "src/data/grammar.ts",
    "src/data/c2.ts",
    "src/data/social-scenes.ts",
    "src/data/scenarios.ts",
  ]) {
    assert.doesNotMatch(
      read(path),
      /acordo-me|reclameção|vêamos|podia me ajudar|fá-se-á|fá-se-ia/,
      path,
    );
  }
  assert.doesNotMatch(read("src/data/social-scenes.ts"), /Alô/);
  assert.doesNotMatch(read("src/data/scenarios.ts"), /Alô/);
});
