/** #228 Writing review as a Conversas Scene: the two writing-review scenes
 * (A2 message, B1 email) exist with valid topics and the você register, every
 * Uma página task `scenarioId` resolves to a real Scene, and the A2 task links
 * to the A2 scene. Feedback stays in the existing reviewScene call (D1: no new
 * AI call), so nothing here may add a chat endpoint.
 * Run with `bun run test` (node --test scripts/*.test.mjs). */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".writing-review-test-"));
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
const { readingPieces } = await load("src/data/curriculum.ts");
const { SCENARIO_TOPICS } = await load("src/data/types.ts");

test("a writing-review Scene exists at A2 and at B1 (#228 AC1)", () => {
  const a2 = speakScenarios.find((s) => s.id === "escrita-mensagem");
  const b1 = speakScenarios.find((s) => s.id === "escrita-email");
  assert.ok(a2 && a2.level === "A2", "A2 writing-review scene missing");
  assert.ok(b1 && b1.level === "B1", "B1 writing-review scene missing");
  for (const s of [a2, b1]) {
    assert.ok(SCENARIO_TOPICS.includes(s.topic), `invalid topic on ${s.id}`);
    assert.equal(s.register, "você", `${s.id}: written review is formal você (ADR 0021)`);
    assert.ok(s.goals.some((g) => /as tuas correções/i.test(g)), `${s.id}: goal must point at the Corrections panel`);
    assert.ok(existsSync(join(root, "public", s.image)), `${s.id}: image ${s.image} missing`);
  }
});

test("writing-review openers keep the você register (ADR 0021)", () => {
  for (const id of ["escrita-mensagem", "escrita-email"]) {
    const s = speakScenarios.find((sc) => sc.id === id);
    assert.ok(s, `${id} missing`);
    assert.ok(
      !/\b(escreveste|queres|achaste|disseste|tens)\b/i.test(s.openerPt),
      `${id}: opener uses a tu form in a você scene: "${s.openerPt}"`,
    );
  }
});

test("every Uma página task scenarioId resolves to a real Scene (#228 AC3)", () => {
  const tasks = readingPieces.filter((p) => p.task);
  assert.ok(tasks.length > 0, "no task items");
  for (const p of tasks) {
    if (!p.task?.scenarioId) continue;
    const scene = speakScenarios.find((s) => s.id === p.task.scenarioId);
    assert.ok(scene, `${p.id}: scenarioId ${p.task.scenarioId} is not a Scene`);
  }
});

test("the A2 landlord task links to the A2 writing-review Scene", () => {
  const task = readingPieces.find((p) => p.id === "read-tarefa-mensagem")?.task;
  assert.ok(task, "read-tarefa-mensagem missing");
  assert.equal(task.scenarioId, "escrita-mensagem");
  assert.equal(speakScenarios.find((s) => s.id === task.scenarioId)?.level, "A2");
});

test("the task block links to the Scene with no send on render (#228 AC3)", () => {
  const src = readFileSync(join(root, "src/routes/read/$id.tsx"), "utf8");
  assert.match(src, /task\.scenarioId/);
  assert.match(src, /to="\/speak\/\$id"/);
  assert.ok(!/sendChat|reviewScene/.test(src), "the reading page must not call chat server functions");
});
