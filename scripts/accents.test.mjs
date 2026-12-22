/** Accent-aware answer feedback: answersMatch stays lenient (kind to typed
 * answers), but accentMismatch surfaces the correctly-accented form so the UI
 * can teach accents without blocking the learner.
 * Run with `bun run test` (node --test scripts/*.test.mjs). */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".accents-test-"));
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

const { normalizePt, normalizePtKeepAccents, answersMatch, accentMismatch } =
  await load("src/lib/utils.ts");

test("normalizePtKeepAccents preserves accents but normalizes case, space, punctuation", () => {
  assert.equal(normalizePtKeepAccents("  Está   bem! "), "está bem");
  assert.equal(normalizePtKeepAccents("Coração"), "coração");
  assert.equal(normalizePtKeepAccents("ÃO"), "ão");
  // Unlike normalizePt, accents survive.
  assert.notEqual(normalizePtKeepAccents("está"), normalizePt("está"));
  assert.equal(normalizePt("está"), "esta");
  assert.equal(normalizePtKeepAccents("está"), "está");
});

test("answersMatch stays lenient — accents do not block a correct answer", () => {
  assert.ok(answersMatch("esta", ["está"]), "lenient: unaccented matches accented");
  assert.ok(answersMatch("está", ["está"]), "exact match still works");
  assert.ok(answersMatch("  Está! ", ["está"]), "case and punctuation ignored");
});

test("accentMismatch returns the correct form when only accents differ", () => {
  assert.equal(accentMismatch("esta", ["está"]), "está");
  assert.equal(accentMismatch("coracao", ["coração"]), "coração");
  assert.equal(accentMismatch("esta bem", ["está bem"]), "está bem");
  assert.equal(accentMismatch("so", ["só"]), "só");
});

test("accentMismatch returns null when the answer is exactly right (accents included)", () => {
  assert.equal(accentMismatch("está", ["está"]), null);
  assert.equal(accentMismatch("  Está! ", ["está"]), null);
  assert.equal(accentMismatch("coração", ["coração"]), null);
});

test("accentMismatch returns null when the answer does not match at all", () => {
  assert.equal(accentMismatch("bom dia", ["está"]), null);
  assert.equal(accentMismatch("", ["está"]), null);
  assert.equal(accentMismatch("xyz", ["está"]), null);
});

test("accentMismatch picks the matching variant from multiple accepted answers", () => {
  const accepted = ["está bem", "tudo bem", "está"];
  assert.equal(accentMismatch("esta", accepted), "está");
  assert.equal(accentMismatch("esta bem", accepted), "está bem");
  assert.equal(accentMismatch("tudo bem", accepted), null);
});
