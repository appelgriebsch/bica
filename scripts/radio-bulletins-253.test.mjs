/** #253: six more exam-style Rádio bulletins — three A2, three B1, including
 * weather and short news — plus the play-twice option on /listen. Counts per
 * level, quiz shape, images, and the route control are pinned here.
 * Run with `bun run test` (node --test scripts/*.test.mjs). */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".radio-253-test-"));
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

const { radioBulletins } = await load("src/data/curriculum.ts");

const NEW_A2 = ["radio-tempo-a2", "radio-noticias-a2", "radio-aviso-a2"];
const NEW_B1 = ["radio-tempo-b1", "radio-noticias-b1", "radio-cultura-b1"];

test("bulletins per level: 5 A2, 8 B1, 6 B2, 3 C1, 1 C2 (#253 + #282 + #367 + #364 waves)", () => {
  // #253 shipped 15 (2 A1, 5 A2, 5 B1, 2 B2, 1 C1); #282 adds 3 B1 + 3 B2 → 21;
  // #367 adds 1 B2 + 2 C1 → 24; #364 adds 1 C2 → 25.
  assert.equal(radioBulletins.length, 25, `expected 25 bulletins, got ${radioBulletins.length}`);
  for (const [level, n] of [
    ["A2", 5],
    ["B1", 8],
    ["B2", 6],
    ["C1", 3],
    ["C2", 1],
  ]) {
    assert.equal(
      radioBulletins.filter((b) => b.level === level).length,
      n,
      `expected ${n} ${level} bulletins`,
    );
  }
  for (const id of [...NEW_A2, ...NEW_B1]) {
    assert.ok(
      radioBulletins.some((b) => b.id === id),
      `missing bulletin ${id}`,
    );
  }
});

test("the new bulletins include weather and short news at both levels", () => {
  const byLevel = (lv) =>
    radioBulletins.filter((b) => b.level === lv && [...NEW_A2, ...NEW_B1].includes(b.id));
  for (const lv of ["A2", "B1"]) {
    const news = byLevel(lv);
    const text = (b) => `${b.title} ${b.titlePt} ${b.kicker} ${b.script}`;
    assert.ok(
      news.some((b) => /tempo|weather|previs|frente/i.test(text(b))),
      `${lv}: no weather bulletin`,
    );
    assert.ok(
      news.some((b) => /not[ií]cias|news|notícia/i.test(text(b))),
      `${lv}: no short-news bulletin`,
    );
  }
});

test("every new bulletin is complete: script, translation, image, quiz of 3+", () => {
  for (const id of [...NEW_A2, ...NEW_B1]) {
    const b = radioBulletins.find((x) => x.id === id);
    assert.ok(b, id);
    assert.ok(b.script.trim().length > 40, `${id}: script too short`);
    assert.ok(b.translation.trim().length > 40, `${id}: translation missing`);
    assert.ok(existsSync(join(root, "public", b.image)), `${id}: image ${b.image} missing`);
    assert.ok(b.quiz.length >= 3, `${id}: quiz has ${b.quiz.length} questions`);
    for (const q of b.quiz) {
      assert.ok(q.explain, `${id}/${q.id}: no explain feedback`);
      if (q.kind === "type")
        assert.ok(q.accept?.length, `${id}/${q.id}: type question needs accept`);
      if (q.kind === "listen") assert.ok(q.speak, `${id}/${q.id}: listen question needs speak`);
    }
  }
});

test("the listen page offers play-twice and invalidates stale Rádio playback", () => {
  const src = readFileSync(join(root, "src/routes/listen/$id.tsx"), "utf8");
  assert.match(src, /Play twice/);
  assert.match(src, /aria-pressed=\{twice \|\| undefined\}/);
  assert.match(src, /playbackGeneration/);
  assert.match(src, /generation !== playbackGeneration\.current/);
  assert.match(src, /if \(twice && generation === playbackGeneration\.current\)/);
  assert.match(src, /Show transcript/);
});
