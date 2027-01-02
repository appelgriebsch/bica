import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".epic-440-content-test-"));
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
const { normalizePt } = await load("src/lib/utils.ts");
const { cipleSet } = await load("src/data/ciple.ts");

test("C2 reaches C1 lesson parity and adds one guided step per Lesson", () => {
  const c1 = C.lessonsForLevel("C1");
  const c2 = C.lessonsForLevel("C2");
  assert.equal(c2.length, c1.length);
  assert.equal(new Set(c2.map((lesson) => lesson.id)).size, c2.length);
  for (const lesson of c2) {
    assert.ok(lesson.sections.length >= c1[0].sections.length + 1, `${lesson.id} needs a sixth guided section`);
    assert.ok(lesson.quiz.length >= 6 && lesson.quiz.length <= 8, `${lesson.id} quiz depth`);
    for (const type of ["intro", "vocab", "grammar", "dialogue", "culture"]) {
      assert.ok(lesson.sections.some((section) => section.type === type), `${lesson.id} missing ${type}`);
    }
    const vocab = lesson.sections.find((section) => section.type === "vocab");
    assert.ok(vocab?.items.length >= 7, `${lesson.id} vocab depth`);
  }
});

test("C2 literary analysis has its own English title", () => {
  assert.notEqual(C.getLesson("c2-literaria")?.title, C.getLesson("c1-literaria")?.title);
});

test("CIPLE A2 reading uses only A2 texts and drops the A1 postcard", () => {
  assert.equal(cipleSet.readingIds.length, 4);
  assert.ok(!cipleSet.readingIds.includes("read-postal"));
  for (const id of cipleSet.readingIds) {
    assert.equal(C.getReading(id)?.level, "A2", id);
  }
});

test("C2 Rádio starts at Natural rate", () => {
  const source = readFileSync(join(root, "src/routes/listen/$id.tsx"), "utf8");
  assert.match(source, /useState\(bulletin\.level !== "C1" && bulletin\.level !== "C2"\)/);
});

test("the C2 philosophical speak Lesson has a matching Conversas Scene", () => {
  const lesson = C.getLesson("c2-filosofica");
  const scene = C.speakScenarios.find((item) => item.id === "c2-seminario-filosofico" && item.level === "C2");
  assert.ok(scene, "C2 Conversas Scene missing");
  assert.ok(scene.goals.length >= 3);
  assert.ok(scene.goals.some((goal) => goal.includes("premissa")));
  assert.ok(scene.goals.some((goal) => goal.includes("pressuposto")));
  assert.ok(scene.openerPt.length > 0 && scene.openerEn.length > 0);
  assert.ok(lesson?.goals.every((goal) => goal.length > 0));
});

test("Lesson goals render on the intro and vocab copy names the Speak button", () => {
  const source = readFileSync(join(root, "src/components/lesson-player.tsx"), "utf8");
  assert.match(source, /goals=\{lesson\.goals\}/);
  assert.match(source, /goals\.map\(/);
  assert.match(source, /aria-label="Lesson goals"/);
  assert.doesNotMatch(source, /Tap a card/);
  assert.match(source, /Speak[^\n]*example/i);
});

test("every speak Lesson has typed production from a line already taught", () => {
  const missing = [];
  for (const lesson of C.lessons.filter((item) => item.skill === "speak")) {
    const taught = lesson.sections.flatMap((section) => {
      if (section.type === "intro") return [section.phrase.pt];
      if (section.type === "vocab") return section.items.flatMap((item) => [item.pt, item.examplePt]);
      if (section.type === "grammar") return section.examples.map((item) => item.pt);
      if (section.type === "dialogue") return section.lines.map((item) => item.pt);
      return [];
    }).map(normalizePt);
    const found = lesson.quiz.some((question) =>
      question.kind === "type" && (question.accept ?? []).some((answer) => {
        const normalized = normalizePt(answer);
        return normalized.split(" ").length >= 2 && taught.some((line) => line.includes(normalized));
      }),
    );
    if (!found) missing.push(lesson.id);
  }
  assert.deepEqual(missing, []);
});
