/** #331: Grammar SRS — grammar drills declare reviewable items (srsItems), completed
 * drills feed them into the Palavras review pool, cards use the same again/hard/knew
 * grading, and the review UI renders cloze cards with vocab/grammar grouping.
 * Run with `bun run test` (node --test scripts/*.test.mjs). */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".grammar-srs-test-"));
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

const C = await load("src/data/curriculum.ts");
const S = await load("src/lib/transfer-schema.ts");
const { gradeCard, isDue } = await load("src/lib/srs.ts");

const { grammarDrills, grammarSrsCardId, grammarSrsItems, reviewPool, dueVocab } = C;

const TODAY = "2026-12-05";

test("every grammar drill declares srsItems (#331 AC1)", () => {
  assert.ok(grammarDrills.length > 0, "there are grammar drills");
  for (const drill of grammarDrills) {
    assert.ok(
      Array.isArray(drill.srsItems) && drill.srsItems.length > 0,
      `${drill.id} must declare at least one srsItem`,
    );
    for (const item of drill.srsItems) {
      assert.ok(item.prompt.trim().length > 0, `${drill.id}: prompt is non-empty`);
      assert.ok(item.answer.trim().length > 0, `${drill.id}: answer is non-empty`);
    }
  }
});

test("grammarSrsCardId produces ids that fit the transfer schema CARD_ID pattern", () => {
  const schema = S.transferSchema(TODAY);
  for (const drill of grammarDrills) {
    for (const item of drill.srsItems ?? []) {
      const id = grammarSrsCardId(drill.id, item.answer);
      assert.ok(id.startsWith("grammar:"), `${id} has the grammar: prefix`);
      // Validate against the schema by embedding in a minimal snapshot.
      const env = schema.safeParse({
        v: 1,
        snapshot: {
          completed: {},
          xp: 0,
          streak: 0,
          lastStudyDate: null,
          cards: { [id]: { interval: 0, ease: 0, due: TODAY, reps: 0, lapses: 0 } },
          floor: "A1",
        },
      });
      assert.ok(env.success, `${id} must pass CARD_ID: ${JSON.stringify(env.success ? null : env.error.issues)}`);
    }
  }
});

test("grammarSrsItems returns items only from completed drills (#331 AC2)", () => {
  const drill = grammarDrills[0];
  const none = grammarSrsItems([]);
  assert.equal(none.length, 0, "no completed drills → no grammar items");

  const some = grammarSrsItems([drill.id]);
  assert.equal(some.length, drill.srsItems.length, "one completed drill → its srsItems");
  for (const item of some) {
    assert.ok(item.grammarPrompt, "grammar items carry a cloze prompt");
    assert.equal(item.level, drill.level);
    assert.ok(item.id.startsWith("grammar:"));
  }

  const other = grammarSrsItems(["gram-does-not-exist"]);
  assert.equal(other.length, 0, "unknown drill ids are ignored");
});

test("reviewPool includes grammar items from completed drills alongside vocab", () => {
  const drill = grammarDrills.find((d) => d.srsItems && d.srsItems.length > 0);
  assert.ok(drill, "at least one drill has srsItems");

  const poolEmpty = reviewPool([], {}, {});
  const grammarInEmpty = poolEmpty.filter((i) => i.grammarPrompt);
  assert.equal(grammarInEmpty.length, 0, "no completed drills → no grammar in pool");

  const pool = reviewPool([drill.id], {}, {});
  const grammarInPool = pool.filter((i) => i.grammarPrompt);
  assert.equal(
    grammarInPool.length,
    drill.srsItems.length,
    "completed drill → its srsItems are in the pool",
  );
});

test("dueVocab includes grammar items and they are due immediately on completion", () => {
  const drill = grammarDrills.find((d) => d.srsItems && d.srsItems.length > 0);
  const due = dueVocab([drill.id], {}, TODAY);
  const grammarDue = due.filter((i) => i.grammarPrompt);
  assert.equal(
    grammarDue.length,
    drill.srsItems.length,
    "grammar items from a just-completed drill are due today (no card yet → isDue true)",
  );
});

test("grammar cards use the same again/hard/knew grading as vocabulary (#331 AC4)", () => {
  const drill = grammarDrills.find((d) => d.srsItems && d.srsItems.length > 0);
  const item = drill.srsItems[0];
  const cardId = grammarSrsCardId(drill.id, item.answer);

  // First review: knew → interval 1 (tomorrow), same ladder as vocab.
  let card = gradeCard(undefined, "knew", TODAY);
  assert.equal(card.interval, 1);
  assert.equal(card.ease, 1);

  // Again → lapse, due today.
  card = gradeCard(card, "again", TODAY);
  assert.equal(card.interval, 0);
  assert.equal(card.lapses, 1);
  assert.ok(isDue(card, TODAY));

  // Hard → keeps ease, grows ×1.2.
  const base = { interval: 14, ease: 4, due: TODAY, reps: 3, lapses: 0 };
  const hard = gradeCard(base, "hard", TODAY);
  assert.equal(hard.ease, 4);
  assert.equal(hard.interval, 17);

  // The card id is stable across gradings (same id, updated card).
  assert.equal(grammarSrsCardId(drill.id, item.answer), cardId);
});

test("grammar SRS card ids are unique across all drills", () => {
  const ids = [];
  for (const drill of grammarDrills) {
    for (const item of drill.srsItems ?? []) {
      ids.push(grammarSrsCardId(drill.id, item.answer));
    }
  }
  assert.equal(new Set(ids).size, ids.length, "no duplicate grammar card ids");
});

test("the review UI renders cloze cards and groups vocab/grammar distinctly (#331 AC3, AC5)", () => {
  const src = readFileSync(join(root, "src/routes/review.tsx"), "utf8");
  // Cloze card kind exists.
  assert.match(src, /"cloze"/, "cloze card kind is defined");
  assert.match(src, /card\.kind === "cloze"/, "cloze cards are rendered");
  assert.match(src, /grammarPrompt/, "grammar prompt is displayed");
  assert.match(src, /Tap to reveal/, "cloze cards reveal on tap");
  // Source grouping.
  assert.match(src, /sourceFilter/, "source filter state exists");
  assert.match(src, /"grammar"/, "grammar source filter option exists");
  assert.match(src, /"words"/, "words source filter option exists");
  // Cloze cards never auto-speak (would reveal the answer).
  assert.match(src, /cardKind !== "flip"/, "auto-speak only fires for flip cards, not cloze");
});

test("grammar items carry the drill's CEFR level for level filtering", () => {
  const drill = grammarDrills.find((d) => d.level === "B2" && d.srsItems?.length);
  assert.ok(drill, "a B2 drill with srsItems exists");
  const items = grammarSrsItems([drill.id]);
  for (const item of items) {
    assert.equal(item.level, "B2");
  }
  // Level-filtered due list includes them.
  const dueB2 = dueVocab([drill.id], {}, TODAY, "B2");
  assert.ok(dueB2.some((i) => i.grammarPrompt), "B2 filter includes grammar items");
  const dueA1 = dueVocab([drill.id], {}, TODAY, "A1");
  assert.ok(!dueA1.some((i) => i.grammarPrompt), "A1 filter excludes B2 grammar items");
});
