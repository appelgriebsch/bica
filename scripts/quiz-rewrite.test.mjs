/** #255: the new Quiz kind "rewrite" (DIPLE part III — rewrite a sentence from
 * a given opening) is rendered by QuizBlock like a typed answer with the
 * opening shown, and used in at least two B2 grammar drills.
 * Run with `bun run test` (node --test scripts/*.test.mjs). */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".quiz-rewrite-test-"));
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
const { answersMatch } = await load("src/lib/utils.ts");

test("at least two B2 drills use the rewrite kind (#255 AC2)", () => {
  const withRewrite = grammarDrills.filter(
    (d) => d.level === "B2" && d.quiz.some((q) => q.kind === "rewrite"),
  );
  assert.ok(withRewrite.length >= 2, `only ${withRewrite.length} B2 drills use rewrite`);
});

test("every rewrite question has a startWith opening, an accept list, and self-matching answers", () => {
  for (const d of grammarDrills) {
    for (const q of d.quiz.filter((x) => x.kind === "rewrite")) {
      assert.ok(q.startWith?.trim(), `${d.id}/${q.id}: missing startWith`);
      assert.ok(q.accept && q.accept.length > 0, `${d.id}/${q.id}: missing accept`);
      for (const a of q.accept) {
        assert.ok(answersMatch(a, [a]), `${d.id}/${q.id}: accept entry does not self-match`);
        assert.ok(
          a.toLowerCase().startsWith(q.startWith.toLowerCase().replace(/…$/, "").trim().toLowerCase().slice(0, 6)),
          `${d.id}/${q.id}: accept "${a}" does not start with the given opening "${q.startWith}"`,
        );
      }
    }
  }
});

test("QuizBlock renders rewrite like a typed answer and shows the opening (#255 AC1)", () => {
  const src = readFileSync(join(root, "src/components/quiz-block.tsx"), "utf8");
  assert.match(src, /question\.kind === "rewrite"/);
  assert.match(src, /question\.startWith/);
  assert.match(src, /Start with:/);
  assert.match(src, /isTyped\s*=\s*question \? question\.kind === "type" \|\| question\.kind === "rewrite" : false/);
});
