/** #279 (ADR 0046): the DEPLE B1 practice set mirrors the CIPLE A2 pattern —
 * written set at B1 unlocked after Nível B1 concluído (timed, offline,
 * weaker-part result), a listening set played twice with reading fallback, three
 * B1 oral examPractice Scenes, and the Practice card. All labelled practice.
 * #292 (ADR 0046 addendum): the official DEPLE format — 30 min reading + 60 min
 * writing timer, workplace oral part 2, information-sheet oral part 3, no
 * word-count claim on the B1 tasks. Run with `bun run test`. */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".ciple-b1-test-"));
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

const { cipleSetB1, cipleSet } = await load("src/data/ciple.ts");
const { cipleListeningSetB1 } = await load("src/data/ciple-listening.ts");
const { readingPieces, speakScenarios, isLevelComplete, lessons } = await load(
  "src/data/curriculum.ts",
);

test("the B1 set is B1, 90 minutes split 30 + 60, titled DEPLE B1, labelled as practice (#279 AC1, #292)", () => {
  assert.equal(cipleSetB1.level, "B1");
  assert.equal(cipleSetB1.minutes, 90);
  assert.deepEqual(cipleSetB1.partMinutes, { reading: 30, writing: 60 });
  assert.equal(cipleSet.partMinutes, undefined, "#292: A2 keeps one 75-minute timer");
  assert.equal(cipleSetB1.title, "DEPLE B1 practice");
  assert.match(cipleSetB1.practiceLabel, /prática/i);
  assert.match(cipleSetB1.practiceLabel, /não é o exame oficial/i);
  assert.equal(cipleSetB1.listeningRoute, "/ciple/b1-listening");
  assert.notEqual(cipleSetB1.id, cipleSet.id, "sets are distinct");
});

test("reading part: four B1 pieces, quiz >= 3, none a task; new pieces carry a rewrite item (#255)", () => {
  assert.equal(cipleSetB1.readingIds.length, 4);
  for (const id of cipleSetB1.readingIds) {
    const p = readingPieces.find((x) => x.id === id);
    assert.ok(p, `${id} does not resolve`);
    assert.equal(p.level, "B1", `${id} level`);
    assert.notEqual(p.kind, "task", `${id} must not be a writing task`);
    assert.ok(p.quiz.length >= 3, `${id}: quiz too small`);
    assert.ok(p.translation !== undefined || p.paragraphs.length > 0, `${id}: no content`);
  }
  const newPieces = cipleSetB1.readingIds
    .map((id) => readingPieces.find((x) => x.id === id))
    .filter((p) => p.id.endsWith("-b1"));
  assert.equal(newPieces.length, 2, "two new B1 pieces");
  for (const p of newPieces) {
    assert.ok(
      p.quiz.some((q) => q.kind === "rewrite" && q.startWith && q.accept?.length),
      `${p.id}: needs a rewrite question (plain practice, #292)`,
    );
  }
});

test("writing part: two B1 task items with model, checklist and practice label (#279 AC1)", () => {
  assert.equal(cipleSetB1.taskIds.length, 2);
  for (const id of cipleSetB1.taskIds) {
    const p = readingPieces.find((x) => x.id === id);
    assert.ok(p?.task, `${id} is not a task item`);
    assert.equal(p.level, "B1", id);
    assert.ok(p.task.model.pt.length > 40, `${id}: model answer missing`);
    assert.ok(p.task.model.en.length > 40, `${id}: model translation missing`);
    assert.ok(p.task.checklist.length >= 3, `${id}: self-check too small`);
    assert.match(p.task.practiceLabel, /not an official/i);
  }
});

test("the B1 routes gate on Level B1 and keep the practice label (#279 AC1/AC3)", () => {
  const setRoute = readFileSync(join(root, "src/routes/ciple/b1.tsx"), "utf8");
  assert.match(setRoute, /<CipleSetPage set=\{cipleSetB1\} \/>/);
  const listenRoute = readFileSync(join(root, "src/routes/ciple/b1-listening.tsx"), "utf8");
  assert.match(listenRoute, /<CipleListeningPage set=\{cipleListeningSetB1\} \/>/);
  const page = readFileSync(join(root, "src/components/ciple-set-page.tsx"), "utf8");
  assert.match(page, /isLevelComplete\(completed, set\.level\)/);
  assert.match(page, /Locked until Level \{set\.level\} is complete/);
  assert.match(page, /The weaker part is/);
  const listenPage = readFileSync(join(root, "src/components/ciple-listening-page.tsx"), "utf8");
  assert.match(listenPage, /Play twice/);
  assert.match(listenPage, /Reading set instead/);
  assert.equal(isLevelComplete({}, "B1"), false);
  assert.equal(
    isLevelComplete(
      Object.fromEntries(lessons.filter((l) => l.level === "B1").map((l) => [l.id, 1])),
      "B1",
    ),
    true,
    "gate really unlocks after B1",
  );
});

test("listening set: six B1 items, each with text, translation and a question (#279 AC2)", () => {
  assert.equal(cipleListeningSetB1.level, "B1");
  assert.equal(cipleListeningSetB1.title, "DEPLE B1 listening practice");
  assert.equal(cipleListeningSetB1.backRoute, "/ciple/b1");
  assert.match(cipleListeningSetB1.practiceLabel, /não é o exame oficial/i);
  assert.ok(cipleListeningSetB1.items.length >= 6, "at least 6 items");
  const ids = cipleListeningSetB1.items.map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate item ids");
  for (const item of cipleListeningSetB1.items) {
    assert.ok(item.text.trim().length > 40, `${item.id}: text too short`);
    assert.ok(item.translation.trim().length > 40, `${item.id}: transcript missing`);
    assert.ok(item.question.options.length >= 4 && item.question.explain, `${item.id}: question`);
  }
});

test("three B1 oral examPractice Scenes with the examiner, você register (#279 AC2)", () => {
  const ids = ["exame-b1-identificacao", "exame-b1-simulacao", "exame-b1-atualidade"];
  for (const id of ids) {
    const s = speakScenarios.find((x) => x.id === id);
    assert.ok(s, `${id} missing`);
    assert.equal(s.level, "B1", id);
    assert.equal(s.register, "você", id);
    assert.equal(s.examPractice, true, id);
    assert.match(s.setting, /DEPLE B1 oral exam/i, id);
    assert.match(s.setting, /Prática, não é o exame oficial/i, id);
    assert.ok(s.goals.length >= 3 && s.openerPt && s.openerEn, id);
  }
});

test("#292: oral part 2 is the workplace scene — ask the supervisor for days off", () => {
  const s = speakScenarios.find((x) => x.id === "exame-b1-simulacao");
  assert.ok(s, "exame-b1-simulacao missing");
  assert.equal(s.topic, "work");
  assert.match(s.setting, /professional situation/i);
  assert.match(s.setting, /supervisor|chefe/i);
  assert.match(s.setting, /days off/i);
  assert.equal(s.partner, "Your supervisor (o chefe)");
  assert.equal(s.image, "/scenes/office.jpg");
  assert.ok(existsSync(join(root, "public", s.image)), "office.jpg must exist");
});

test("#292: oral part 3 carries an information sheet (heading + 3 lines) in the setting", () => {
  const s = speakScenarios.find((x) => x.id === "exame-b1-atualidade");
  assert.ok(s, "exame-b1-atualidade missing");
  assert.match(s.setting, /Informação — Teletrabalho/);
  assert.ok(s.setting.includes("\n"), "sheet lines must be separated by \\n");
  assert.match(s.setting, /Dê a sua opinião e explique porquê/);
  const scene = readFileSync(join(root, "src/routes/speak/$id.tsx"), "utf8");
  assert.match(scene, /whitespace-pre-line/, "setting renders with whitespace-pre-line");
});

test("#292: no B1 task carries minWords/maxWords or a 60-80 word claim", () => {
  const b1Tasks = readingPieces.filter((x) => x.level === "B1" && x.kind === "task");
  assert.ok(b1Tasks.length >= 2, "expected the two B1 writing tasks");
  for (const p of b1Tasks) {
    assert.ok(p.task, `${p.id}: task block missing`);
    assert.equal(p.task.minWords, undefined, `${p.id}: minWords must be gone (#292)`);
    assert.equal(p.task.maxWords, undefined, `${p.id}: maxWords must be gone (#292)`);
    const text = [
      ...p.paragraphs.map((x) => `${x.pt} ${x.en}`),
      p.task.prompt.pt,
      p.task.prompt.en,
      ...p.task.checklist.map((c) => `${c.pt} ${c.en}`),
      ...p.quiz.map((q) =>
        `${q.prompt} ${q.explain} ${"options" in q ? q.options.join(" ") : ""}`,
      ),
    ].join("\n");
    assert.ok(
      !/60\u201380|60-80|60 a 80|60 to 80/i.test(text),
      `${p.id}: 60-80 word claim still present`,
    );
    assert.match(text, /Parte I/i, `${p.id}: writing format must name Parte I/II`);
  }
});

test("#292: the DEPLE B1 writing-format quiz item matches the CAPLE page", () => {
  const p = readingPieces.find((x) => x.id === "read-tarefa-b1-carta-amigo");
  const q = p.quiz.find((x) => x.kind === "choice" && /DEPLE B1 writing has/.test(x.prompt));
  assert.ok(q, "quiz item missing");
  assert.equal(q.answer, 1);
  assert.ok(q.options.includes("Only a postcard"), "distractor replaced");
  assert.match(q.explain, /Parte I: um texto ou uma carta\. Parte II: uma mensagem ou um postal\./);
});

test("#292: the shared runner implements the reviewed timer strip, clock and interstitial", () => {
  const page = readFileSync(join(root, "src/components/ciple-set-page.tsx"), "utf8");
  assert.match(page, /partMinutes/, "per-part minutes");
  assert.match(page, /h-\[94px\]/, "timer in its own 94px strip");
  assert.match(page, /Reading · /, "reading strip label");
  assert.match(page, /Writing · /, "writing strip label");
  assert.match(page, /Timer · /, "A2 single-timer label");
  assert.match(page, /role="timer"/, "time in role=timer");
  assert.match(page, /tabular-nums/, "tabular numerals");
  assert.match(page, /endsAt/, "clock computed from endsAt");
  assert.match(page, /visibilitychange/, "recompute on visibilitychange");
  assert.match(page, /aria-live="polite"/, "polite status region");
  assert.match(page, /Optional\. It never cuts you off\./);
  assert.match(page, /5 minutes left/);
  assert.match(page, /1 minute left/);
  assert.match(page, /Time is up\. Keep going or finish\./);
  assert.match(page, /Start timer/);
  assert.match(page, /Pause timer/);
  assert.match(page, /Resume timer/);
  assert.match(page, /Restart timer/);
  assert.doesNotMatch(page, /aria-pressed/, "no aria-pressed on the timer button");
  assert.match(page, /Time left over from reading does not carry over/, "B1 interstitial text");
  assert.match(page, /keeps running/, "A2 interstitial text");
  assert.match(page, /Start writing/);
  assert.doesNotMatch(page, /truncate font-display text-xl/, "page h1 must wrap, not truncate");
});

test("Practice links both sets", () => {
  const src = readFileSync(join(root, "src/routes/practice.tsx"), "utf8");
  assert.match(src, /to="\/ciple"/);
  assert.match(src, /to="\/ciple\/b1"/);
  assert.match(src, /locked until B1/);
  assert.match(src, /Reading 30 min, writing 60 min, practice — not the official exam\./, "#292 card text");
});
