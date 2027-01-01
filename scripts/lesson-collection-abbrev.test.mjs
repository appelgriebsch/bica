/** Verification test: vocab items must not abbreviate collections as
 * `<first> … <last>` (e.g. "segunda-feira … domingo", "janeiro … dezembro").
 * Such patterns hide the items in between from the learner. Fill-in-the-blank
 * uses of "…" (e.g. "sou de…", "onde fica…?", "às … horas") are legitimate
 * and allowlisted. Run with `bun run test`. */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".lesson-collection-abbrev-test-"));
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

const { lessons } = await load("src/data/curriculum.ts");

/** Matches a collection-abbreviation pattern: word, space, ellipsis, space, word.
 *  Excludes fill-in-the-blank patterns where "…" is at the start or end of the
 *  string, or directly attached to a word without surrounding spaces (e.g.
 *  "sou de…", "onde fica…?", "mais… do que"). */
const COLLECTION_ABBREV = /\S+ \u2026 \S+/;

/** Legitimate fill-in-the-blank patterns where " … " is a variable slot the
 *  learner fills in, not a collection abbreviation that hides items. These are
 *  allowlisted so the regex above does not flag them. */
const FILL_IN_THE_BLANK_ALLOWLIST = new Set([
  "às … horas",
  "at … o'clock",
  "more … than",
]);

/** Returns true when the text abbreviates a collection as `<first> … <last>`,
 *  hiding the items in between. Fill-in-the-blank templates are excluded. */
function isCollectionAbbrev(text) {
  if (FILL_IN_THE_BLANK_ALLOWLIST.has(text)) return false;
  return COLLECTION_ABBREV.test(text);
}

function collectVocabItems(lesson) {
  return lesson.sections
    .filter((s) => s.type === "vocab")
    .flatMap((s) => s.items ?? []);
}

test("a1-horas: vocab items do not abbreviate the week as 'segunda … domingo'", () => {
  const lesson = lessons.find((l) => l.id === "a1-horas");
  assert.ok(lesson, "a1-horas missing");
  const items = collectVocabItems(lesson);
  for (const item of items) {
    assert.ok(
      !isCollectionAbbrev(item.pt),
      `a1-horas vocab pt "${item.pt}" abbreviates a collection with " … " — list all items instead`,
    );
    assert.ok(
      !isCollectionAbbrev(item.en),
      `a1-horas vocab en "${item.en}" abbreviates a collection with " … " — list all items instead`,
    );
  }
});

test("a1-estacoes: vocab items do not abbreviate collections (months)", () => {
  const lesson = lessons.find((l) => l.id === "a1-estacoes");
  assert.ok(lesson, "a1-estacoes missing");
  const items = collectVocabItems(lesson);
  for (const item of items) {
    assert.ok(
      !isCollectionAbbrev(item.pt),
      `a1-estacoes vocab pt "${item.pt}" abbreviates a collection with " … " — list all items instead`,
    );
    assert.ok(
      !isCollectionAbbrev(item.en),
      `a1-estacoes vocab en "${item.en}" abbreviates a collection with " … " — list all items instead`,
    );
  }
});

test("all lessons: no vocab item uses the '<first> … <last>' collection abbreviation", () => {
  for (const lesson of lessons) {
    const items = collectVocabItems(lesson);
    for (const item of items) {
      assert.ok(
        !isCollectionAbbrev(item.pt),
        `${lesson.id} vocab pt "${item.pt}" abbreviates a collection — list all items instead`,
      );
      assert.ok(
        !isCollectionAbbrev(item.en),
        `${lesson.id} vocab en "${item.en}" abbreviates a collection — list all items instead`,
      );
    }
  }
});
