/** #256: the CIPLE A2 listening set — at least 6 announcement/dialogue items,
 * each played twice on the device pt-PT voice; without a voice it becomes a
 * reading set and says so; labelled as practice; gated after Level A2.
 * Run with `bun run test` (node --test scripts/*.test.mjs). */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".ciple-listening-test-"));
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

const { cipleListeningSet } = await load("src/data/ciple-listening.ts");
const { cipleSet } = await load("src/data/ciple.ts");

test("at least 6 items, announcements and dialogues, each with a question (#256 AC1)", () => {
  assert.ok(cipleListeningSet.items.length >= 6, `only ${cipleListeningSet.items.length} items`);
  assert.ok(cipleListeningSet.items.some((i) => i.kind === "announcement"));
  assert.ok(cipleListeningSet.items.some((i) => i.kind === "dialogue"));
  const ids = new Set();
  for (const item of cipleListeningSet.items) {
    assert.ok(!ids.has(item.id), `duplicate id ${item.id}`);
    ids.add(item.id);
    assert.ok(item.text.trim().length > 40, `${item.id}: text too short`);
    assert.ok(item.translation.trim().length > 20, `${item.id}: translation missing`);
    assert.ok(item.question.options.length >= 3, `${item.id}: question options`);
    assert.ok(item.question.answer >= 0 && item.question.answer < item.question.options.length);
    assert.ok(item.question.explain, `${item.id}: no explain`);
  }
});

test("the set is labelled as practice", () => {
  assert.match(cipleListeningSet.practiceLabel, /não é o exame oficial/i);
});

test("the route plays each item twice before revealing its question and cancels stale playback", () => {
  const route = readFileSync(join(root, "src/routes/ciple/listening.tsx"), "utf8");
  assert.match(route, /<CipleListeningPage set=\{cipleListeningSet\} \/>/);
  const src = readFileSync(join(root, "src/components/ciple-listening-page.tsx"), "utf8");
  assert.match(src, /useState<"listen" \| "answer">\("listen"\)/);
  assert.match(src, /playbackGeneration/);
  assert.match(src, /generation !== playbackGeneration\.current/);
  assert.match(src, /Show text and question/);
  assert.match(src, /noVoice \|\| phase === "answer"/);
  assert.match(src, /setPhase\("answer"\)/);
  assert.match(src, /isLevelComplete\(completed, set\.level\)/);
  assert.match(src, /Reading set instead/);
  assert.match(src, /usePtVoiceStatus/);
  assert.match(src, /\{!noVoice && \(/);
});

test("the /ciple page links to the listening set", () => {
  const src = readFileSync(join(root, "src/components/ciple-set-page.tsx"), "utf8");
  assert.match(src, /to=\{set\.listeningRoute\}/);
  assert.equal(cipleListeningSet.listeningRoute ?? cipleListeningSet.backRoute, "/ciple");
  assert.equal(cipleSetListeningLink(), "/ciple/listening");
});

function cipleSetListeningLink() {
  return cipleSet.listeningRoute;
}
