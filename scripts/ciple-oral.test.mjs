/** #224: three CIPLE A2 oral Scenes (identificação, simulação, atualidade)
 * with an examiner partner and the você register, labelled as practice; each
 * works fully typed (the mic is separately gated on pt-PT recognition, ADR
 * 0020) and ends in As tuas correções via the stock Finish flow.
 * Run with `bun run test` (node --test scripts/*.test.mjs). */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".ciple-oral-test-"));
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

const { speakScenarios } = await load("src/data/curriculum.ts");
const { SCENARIO_TOPICS } = await load("src/data/types.ts");

const ORAL_IDS = ["exame-identificacao", "exame-simulacao", "exame-atualidade"];

test("three CIPLE oral Scenes exist at A2, shaped like the exam parts (#224 AC1)", () => {
  const scenes = ORAL_IDS.map((id) => speakScenarios.find((s) => s.id === id));
  for (const s of scenes) {
    assert.ok(s, "missing oral scene");
    assert.equal(s.level, "A2");
    assert.ok(SCENARIO_TOPICS.includes(s.topic), `${s.id}: invalid topic`);
    assert.equal(s.register, "você", `${s.id}: examiner uses você (ADR 0021)`);
    assert.ok(s.examPractice, `${s.id}: must carry the practice label`);
    assert.ok(/examin/i.test(s.partner) || s.id === "exame-simulacao", `${s.id}: examiner partner`);
    assert.ok(s.goals.length >= 2, `${s.id}: needs goals`);
    assert.ok(existsSync(join(root, "public", s.image)), `${s.id}: image missing`);
    assert.match(s.setting, /não é o exame oficial/i, `${s.id}: setting must say practice`);
  }
  const titles = scenes.map((s) => `${s.titlePt} ${s.title}`).join(" ");
  assert.match(titles, /identifica/i);
  assert.match(titles, /simula/i);
  assert.match(titles, /atualidade/i);
});

test("the practice label renders on the /speak card and the scene page (#224 AC3)", () => {
  const index = readFileSync(join(root, "src/routes/speak/index.tsx"), "utf8");
  assert.match(index, /s\.examPractice/);
  assert.match(index, /Prática, não é o exame oficial/);
  const scene = readFileSync(join(root, "src/routes/speak/$id.tsx"), "utf8");
  assert.match(scene, /scenario\.examPractice/);
  assert.match(scene, /As tuas correções|Finish scene/);
});

test("typed answering needs no new code: the composer and mic gate are unchanged (#224 AC2)", () => {
  const scene = readFileSync(join(root, "src/routes/speak/$id.tsx"), "utf8");
  assert.match(scene, /MicButton/);
  assert.doesNotMatch(scene, /sendChat\(\{ data: \{ scenarioId: "exame/, "no exam-specific chat path");
});
