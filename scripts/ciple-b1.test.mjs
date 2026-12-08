/** #279 (ADR 0046): the DEPLE B1 practice set mirrors the CIPLE A2 pattern —
 * written set at B1 unlocked after Nível B1 concluído (timed, offline,
 * weaker-part result), a listening set played twice with reading fallback, three
 * B1 oral examPractice Scenes, and the Practice card. All labelled practice.
 * #292: the B1 timer splits per the official DEPLE format (30 min reading +
 * 60 min writing, 90 min total), the oral scenes match Secção II/III, and the
 * B1 writing tasks carry no word-count claim. Run with `bun run test`. */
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

test("the B1 set is B1, 90 minutes split 30 reading + 60 writing, titled DEPLE B1, labelled as practice (#279 AC1, #292)", () => {
  assert.equal(cipleSetB1.level, "B1");
  assert.equal(cipleSetB1.minutes, 90);
  assert.deepEqual(cipleSetB1.partMinutes, { reading: 30, writing: 60 });
  assert.equal(cipleSetB1.title, "DEPLE B1 practice");
  assert.match(cipleSetB1.practiceLabel, /prática/i);
  assert.match(cipleSetB1.practiceLabel, /não é o exame oficial/i);
  assert.equal(cipleSetB1.listeningRoute, "/ciple/b1-listening");
  assert.notEqual(cipleSetB1.id, cipleSet.id, "sets are distinct");
  assert.equal(cipleSet.minutes, 75, "A2 stays one 75-minute timer");
  assert.equal(cipleSet.partMinutes, undefined, "A2 has no per-part split");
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
      `${p.id}: needs a rewrite question (plain practice, no exam label — #292)`,
    );
  }
});

test("writing part: three B1 task items with model, checklist and practice label (#279 AC1, #296 adds the Parte II postcard)", () => {
  assert.equal(cipleSetB1.taskIds.length, 3);
  assert.equal(cipleSetB1.taskIds[2], "read-tarefa-b1-postal", "#296: the Parte II task is the third writing task");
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

test("#292: oral part 2 is the workplace scene (ask the supervisor for days off, topic work, office image)", () => {
  const s = speakScenarios.find((x) => x.id === "exame-b1-simulacao");
  assert.ok(s, "missing");
  assert.equal(s.topic, "work", "topic is work, not home");
  assert.match(s.setting, /chefe|supervisor/i, "setting names the supervisor");
  assert.match(s.setting, /férias|days off/i, "setting is about asking for days off");
  assert.match(s.partner, /supervisor|chefe/i, "partner is the supervisor");
  assert.match(s.openerPt, /Diga lá/, "opener as reviewed");
  assert.ok(s.goals.some((g) => /substituir|covers/i.test(g)), "a goal covers who covers the work");
  assert.ok(s.goals.some((g) => /senhor|polite/i.test(g)), "a politeness goal");
  assert.equal(s.image, "/scenes/office.jpg");
});

test("#292: oral part 3 gives an information sheet beforehand (teletrabalho) in the setting", () => {
  const s = speakScenarios.find((x) => x.id === "exame-b1-atualidade");
  assert.ok(s, "missing");
  assert.match(s.setting, /teletrabalho/i, "the information sheet is about teletrabalho");
  assert.match(s.setting, /Informaçã?\s*o/i, "a heading plus lines");
  assert.ok(s.setting.includes("\n"), "line breaks between the sheet lines");
  assert.match(s.openerPt, /Já leu a informação/i, "opener refers to the sheet");
  assert.ok(s.goals.some((g) => /informação|information/i.test(g)), "a goal refers to the information");
  assert.ok(s.goals.some((g) => /senhor|examiner back|acha\?/i.test(g)), "a goal asks the examiner back");
});

test("#292: no B1 task piece carries minWords/maxWords or a 60-80 word claim", () => {
  const b1Tasks = readingPieces.filter((x) => x.level === "B1" && x.kind === "task");
  assert.ok(b1Tasks.length >= 2, "the two B1 writing tasks exist");
  for (const p of b1Tasks) {
    assert.equal(p.task.minWords, undefined, `${p.id}: minWords must be gone (#292)`);
    assert.equal(p.task.maxWords, undefined, `${p.id}: maxWords must be gone (#292)`);
    const text = [
      ...p.paragraphs.map((x) => `${x.pt} ${x.en}`),
      ...(p.task ? [p.task.prompt.pt, p.task.prompt.en, ...p.task.checklist.map((c) => `${c.pt} ${c.en}`)] : []),
      ...p.quiz.map((q) => `${q.prompt} ${q.explain} ${(q.options ?? []).join(" ")}`),
    ].join("\n");
    assert.ok(!/60\u201380|60-80|60 a 80|60 to 80/i.test(text), `${p.id}: 60-80 word claim still present`);
  }
});

test("#292: the DEPLE B1 writing format wording matches the CAPLE page (Parte I text/letter, Parte II message/postcard)", () => {
  const carta = readingPieces.find((x) => x.id === "read-tarefa-b1-carta-amigo");
  const para = carta.paragraphs.map((x) => x.pt).join(" ");
  assert.match(para, /duas partes/i, "two parts");
  assert.match(para, /Parte I/i);
  assert.match(para, /Parte II.*mensagem ou um postal/i, "Parte II is a message or a postcard");
  assert.match(para, /No DEPLE B1/, "DEPLE spelling, not DIPLE (#291)");
  const q = carta.quiz.find((x) => x.kind === "choice" && /writing has/i.test(x.prompt));
  assert.ok(q, "the writing-format quiz item exists");
  assert.equal(q.answer, 1);
  assert.match(q.options[1], /Part I: a text or a letter; Part II: a message or a postcard/);
  assert.match(q.options[3], /Only a postcard/);
  assert.match(q.explain, /Parte I: um texto ou uma carta\. Parte II: uma mensagem ou um postal\./);
});

test("#296: the B1 writing set has at least one Parte I task and one Parte II task", () => {
  const parteI = ["read-tarefa-b1-carta-amigo", "read-tarefa-b1-email-formal"];
  assert.ok(
    cipleSetB1.taskIds.some((id) => parteI.includes(id)),
    "a Parte I task (text/letter) is in the set",
  );
  assert.ok(cipleSetB1.taskIds.includes("read-tarefa-b1-postal"), "the Parte II task (mensagem/postal) is in the set");
  const piece = readingPieces.find((x) => x.id === "read-tarefa-b1-postal");
  assert.ok(piece, "the postcard piece exists");
  assert.equal(piece.level, "B1");
  assert.equal(piece.kind, "task");
  assert.equal(piece.minutes, 15);
  assert.match(piece.titlePt, /postal/i);
  assert.match(piece.paragraphs.map((p) => p.pt).join(" "), /Parte II/, "the piece names Parte II");
  const after = readingPieces.findIndex((x) => x.id === "read-tarefa-b1-email-formal");
  assert.equal(readingPieces.findIndex((x) => x.id === "read-tarefa-b1-postal"), after + 1, "appended after the last B1 piece; order unchanged");
});

test("#296: the postcard piece carries no word count (no minWords/maxWords, no 'palavras' target in its texts)", () => {
  const piece = readingPieces.find((x) => x.id === "read-tarefa-b1-postal");
  assert.ok(piece?.task, "task block present");
  assert.equal(piece.task.minWords, undefined);
  assert.equal(piece.task.maxWords, undefined);
  const text = [
    ...piece.paragraphs.map((x) => `${x.pt} ${x.en}`),
    piece.task.prompt.pt,
    piece.task.prompt.en,
    ...piece.task.checklist.map((c) => `${c.pt} ${c.en}`),
    ...piece.quiz.map((q) => `${q.prompt} ${q.explain} ${(q.options ?? []).join(" ")}`),
  ].join("\n");
  assert.ok(!/60\u201380|60-80|60 a 80|60 to 80|\d+\s*(palavras|words)/i.test(text), "no word-count claim");
  assert.match(text, /No DEPLE B1/, "DEPLE spelling");
  assert.ok(!/DIPLE|Na DEPLE/i.test(text), "no DIPLE / 'Na DEPLE'");
  assert.equal(piece.task.checklist.length, 5, "five-line checklist");
});

test("#296: quiz 4 of the postcard accepts the five variants and rejects the Brazilian 'Por que não'", async () => {
  const { answersMatch } = await load("src/lib/utils.ts");
  const piece = readingPieces.find((x) => x.id === "read-tarefa-b1-postal");
  const q = piece.quiz.find((x) => x.kind === "rewrite" && x.startWith === "Porque não");
  assert.ok(q, "the rewrite item exists with startWith 'Porque não'");
  assert.equal(q.accept.length, 5, "five accept variants");
  for (const variant of q.accept) {
    assert.ok(answersMatch(variant, q.accept), `accepts: ${variant}`);
  }
  assert.ok(!answersMatch("Por que não vens cá no próximo fim de semana", q.accept), "rejects BR 'Por que não'");
});

test("#292: the timer UI in ciple-set-page.tsx — strip labels, role=timer, buttons, status, endsAt, interstitial", () => {
  const page = readFileSync(join(root, "src/components/ciple-set-page.tsx"), "utf8");
  assert.match(page, /Reading · \$\{part\.reading\} min/, "B1 reading strip label (30 min via partMinutes, test 1)");
  assert.match(page, /Writing · \$\{part\.writing\} min/, "B1 writing strip label (60 min via partMinutes, test 1)");
  assert.match(page, /Timer · \$\{set\.minutes\} min/, "A2 strip label (75 min, test 1)");
  assert.match(page, /role="timer"/, "time in a role=timer element");
  assert.match(page, /tabular-nums/, "tabular numerals");
  assert.match(page, /h-\[94px\]/, "94px strip");
  assert.ok(!/aria-pressed/.test(page), "no aria-pressed on the timer button");
  for (const label of ["Start timer", "Pause timer", "Resume timer", "Restart timer"]) {
    assert.ok(page.includes(`"${label}"`) || page.includes(`\`${label}\``) || page.includes(label), `button name ${label}`);
  }
  assert.match(page, /Optional\. It never cuts you off\./, "idle status");
  assert.match(page, /5 minutes left/, "5-minute status");
  assert.match(page, /1 minute left/, "1-minute status");
  assert.match(page, /Time is up\. Keep going or finish\./, "time-up status");
  assert.match(page, /aria-live="polite"/, "polite status region");
  assert.match(page, /endsAt/, "timer computed from an endsAt timestamp");
  assert.match(page, /visibilitychange/, "recompute on visibilitychange");
  assert.match(page, /Next: writing, \$\{part\.writing\} min\. Time left over from reading does not carry over\./, "B1 interstitial (60 min via partMinutes, test 1)");
  assert.match(page, /Next: writing\. Your \$\{set\.minutes\}-minute timer keeps running\./, "A2 interstitial (75 min, test 1)");
  assert.match(page, /Start writing/, "interstitial button");
  assert.match(
    page,
    /function startWriting\(\)[\s\S]*?announced\.current\.clear\(\)/,
    "#292 review: each part re-announces its own timer milestones (announced set reset on part change)",
  );
  assert.match(
    page,
    /function finishReading[\s\S]*?announced\.current\.clear\(\)/,
    "#292 review: the reading-done hold also resets the announced set",
  );
  assert.ok(!/truncate font-display text-xl/.test(page), "the h1 wraps instead of truncating");
});

test("#292: the Practice card reads the 30 + 60 split", () => {
  const src = readFileSync(join(root, "src/routes/practice.tsx"), "utf8");
  assert.match(src, /Reading 30 min, writing 60 min, practice — not the official exam\./);
});

test("#292: the speak page renders the setting with whitespace-pre-line (part 3 info sheet)", () => {
  const src = readFileSync(join(root, "src/routes/speak/$id.tsx"), "utf8");
  assert.match(src, /whitespace-pre-line/, "setting renders line breaks");
});

test("Practice links both sets", () => {
  const src = readFileSync(join(root, "src/routes/practice.tsx"), "utf8");
  assert.match(src, /to="\/ciple"/);
  assert.match(src, /to="\/ciple\/b1"/);
  assert.match(src, /locked until B1/);
});
