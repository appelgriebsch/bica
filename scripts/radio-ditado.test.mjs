/** #237 Ditado: every Rádio bulletin yields dictatable sentences that the
 * existing answer matcher accepts verbatim, and the Glossary keeps the Ditado
 * term pointing at the Rádio page.
 * Run with `bun run test` (node --test scripts/*.test.mjs). */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".radio-ditado-test-"));
after(() => rmSync(tmp, { recursive: true, force: true }));
const compiled = new Map();
/** Transpile a src file and its relative imports into tmp (inside the repo, so packages resolve). */
function compile(file) {
  if (compiled.has(file)) return compiled.get(file);
  const dest = join(tmp, file.replace(/\W/g, "_") + ".mjs");
  compiled.set(file, dest);
  const out = ts
    .transpileModule(readFileSync(join(root, file), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    })
    .outputText.replace(/from "(\.\.?\/)([^"]+)"/g, (_, lead, p) => {
      const base = join(dirname(file), lead + p);
      const dep = [".ts", ".tsx"].map((e) => base + e).find((f) => existsSync(join(root, f)));
      return `from "${pathToFileURL(compile(dep)).href}"`;
    });
  writeFileSync(dest, out);
  return dest;
}
const load = (file) => import(pathToFileURL(compile(file)).href);

const { radioBulletins } = await load("src/data/radio.ts");
const { answersMatch, splitSentences } = await load("src/lib/utils.ts");

test("every bulletin script yields at least two Ditado sentences", () => {
  for (const b of radioBulletins) {
    const sentences = splitSentences(b.script);
    assert.ok(
      sentences.length >= 2,
      `${b.id}: only ${sentences.length} sentence(s) from the script`,
    );
  }
});

test("Ditado sentences are non-empty, end with sentence punctuation, and self-match", () => {
  for (const b of radioBulletins) {
    for (const s of splitSentences(b.script)) {
      assert.match(s, /[.!?]$/, `${b.id}: sentence does not end with punctuation: "${s}"`);
      assert.ok(answersMatch(s, [s]), `${b.id}: sentence does not self-match: "${s}"`);
      assert.ok(!answersMatch("", [s]), `${b.id}: empty input must not match`);
    }
  }
});

test("splitSentences splits on . ! ? followed by whitespace and drops empties", () => {
  assert.deepEqual(splitSentences("Bom dia. Tudo bem? Sim!"), ["Bom dia.", "Tudo bem?", "Sim!"]);
  assert.deepEqual(splitSentences("  Um.  Dois. "), ["Um.", "Dois."]);
  assert.deepEqual(splitSentences("Sem ponto final"), ["Sem ponto final"]);
  assert.deepEqual(splitSentences(""), []);
});

test("the Glossary keeps a Ditado entry for the Rádio dictation step", () => {
  const glossary = readFileSync(join(root, "GLOSSARY.md"), "utf8");
  const entry = glossary.match(/## Ditado\n\n([\s\S]*?)\n\n## /);
  assert.ok(entry, "no Ditado entry in GLOSSARY.md");
  assert.match(entry[1], /Rádio/i);
  assert.match(entry[1], /src\/routes\/listen\/\$id\.tsx/);
});

test("Ditado invalidates stale playback and reports total audio failure", () => {
  const src = readFileSync(join(root, "src/routes/listen/$id.tsx"), "utf8");
  const ditado = src.slice(src.indexOf("function DitadoBlock"));
  assert.match(ditado, /playbackGeneration/);
  assert.match(ditado, /generation !== playbackGeneration\.current/);
  assert.match(ditado, /result === "failed"/);
  assert.match(src, /PLAYBACK_ERROR_NOTE/);
});
