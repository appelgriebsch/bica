/** Verification test: vocab items must not abbreviate collections as
 * `<first> … <last>` (e.g. "segunda-feira … domingo", "janeiro … dezembro").
 * Such patterns hide the items in between from the learner. Fill-in-the-blank
 * uses of "…" (e.g. "sou de…", "onde fica…?") are legitimate and allowed.
 * This test FAILS on the current data — see a1-horas line 648 and a1-dias
 * lines 716-717 in src/data/a1.ts. Run with `bun run test`. */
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
      !COLLECTION_ABBREV.test(item.pt),
      `a1-horas vocab pt "${item.pt}" abbreviates a collection with " … " — list all items instead`,
    );
    assert.ok(
      !COLLECTION_ABBREV.test(item.en),
      `a1-horas vocab en "${item.en}" abbreviates a collection with " … " — list all items instead`,
    );
  }
});

test("a1-dias: vocab items do not abbreviate collections (weekdays, months)", () => {
  const lesson = lessons.find((l) => l.id === "a1-dias");
  assert.ok(lesson, "a1-dias missing");
  const items = collectVocabItems(lesson);
  for (const item of items) {
    assert.ok(
      !COLLECTION_ABBREV.test(item.pt),
      `a1-dias vocab pt "${item.pt}" abbreviates a collection with " … " — list all items instead`,
    );
    assert.ok(
      !COLLECTION_ABBREV.test(item.en),
      `a1-dias vocab en "${item.en}" abbreviates a collection with " … " — list all items instead`,
    );
  }
});

test("all lessons: no vocab item uses the '<first> … <last>' collection abbreviation", () => {
  for (const lesson of lessons) {
    const items = collectVocabItems(lesson);
    for (const item of items) {
      assert.ok(
        !COLLECTION_ABBREV.test(item.pt),
        `${lesson.id} vocab pt "${item.pt}" abbreviates a collection — list all items instead`,
      );
      assert.ok(
        !COLLECTION_ABBREV.test(item.en),
        `${lesson.id} vocab en "${item.en}" abbreviates a collection — list all items instead`,
      );
    }
  }
});
