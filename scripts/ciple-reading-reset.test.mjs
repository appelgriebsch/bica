/**
 * Verification for the stuck reading quiz on the CIPLE A2 and DEPLE B1 sets
 * (staging 1c6d52d, after the reading-done bridge).
 *
 * QuizBlock keeps its question index in state (`useState(0)` in
 * src/components/quiz-block.tsx). On the last question, goNext calls
 * onFinished and returns without moving the index, so the index stays at
 * `quiz.length - 1`. The reading branch of src/components/ciple-set-page.tsx
 * renders one `<QuizBlock>` with no `key`, so that index is carried into the
 * next piece. When it is >= the next quiz's length, `questions[index]` is
 * missing, QuizBlock returns null, and onFinished cannot fire — the learner
 * never reaches the reading-done bridge ("Start writing").
 *
 * A2 readingIds [read-talho (3), read-aviso-horario (4), read-mensagem (3), …]
 * stick on Mensagem. B1 [read-aviso-reuniao-b1 (4), read-mensagem-senhorio-b1 (3), …]
 * stick on Mensagem do senhorio.
 *
 * #304 fixes this with `key={readingPiece.id}` on the reading `<QuizBlock>`
 * and `key={taskPiece.id}` on the writing-branch `<TaskBlock>` in
 * src/components/ciple-set-page.tsx; the tests below pin both keys.
 *
 * Run with `bun run test` (node --test scripts/*.test.mjs).
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".ciple-reading-reset-test-"));
const pageSrc = readFileSync(join(root, "src/components/ciple-set-page.tsx"), "utf8");
const progressSrc = readFileSync(join(root, "src/lib/progress-store.ts"), "utf8");
const progressKey = progressSrc.match(/export const PROGRESS_KEY = "([^"]+)"/)?.[1];
assert.ok(progressKey, "PROGRESS_KEY missing from src/lib/progress-store.ts");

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

const { cipleSet, cipleSetB1 } = await load("src/data/ciple.ts");
const { readingPieces, lessons, isLevelComplete } = await load("src/data/curriculum.ts");

/** The `<QuizBlock …>` element in the reading branch (not the bridge or the writing branch). */
function readingQuizElement(src) {
  const marker = 'phase === "reading" && readingPiece';
  const start = src.indexOf(marker);
  if (start < 0) return null;
  const end = src.indexOf('phase === "writing"', start);
  if (end < 0) return null;
  const branch = src.slice(start, end);
  const open = branch.search(/<QuizBlock\b/);
  if (open < 0) return null;
  const selfClose = branch.indexOf("/>", open);
  const explicitClose = branch.indexOf("</QuizBlock>", open);
  const endAt =
    selfClose < 0
      ? explicitClose + "</QuizBlock>".length
      : explicitClose < 0
        ? selfClose + 2
        : Math.min(selfClose + 2, explicitClose + "</QuizBlock>".length);
  if (endAt < open) return null;
  return branch.slice(open, endAt);
}

/**
 * True when the QuizBlock opening tag has a key tied to the current piece:
 * `readingPiece.id`, `readingIndex`, or `set.readingIds[readingIndex]`.
 */
function quizKeyedToPiece(element) {
  if (!element) return false;
  const open = element.match(/^<QuizBlock\b([^>]*)>/s);
  if (!open) return false;
  const key = open[1].match(/\bkey=\{([^}]*)\}/);
  if (!key) return false;
  const expr = key[1];
  return (
    expr.includes("readingPiece.id") ||
    expr.includes("readingIndex") ||
    expr.includes("set.readingIds[readingIndex]")
  );
}

/**
 * Walk `readingIds` the way an un-reset QuizBlock does.
 * Index starts at 0. Finishing a piece leaves the index on the last question
 * (`length - 1`), because goNext calls onFinished without incrementing.
 * The next piece is entered with that index. `index >= quiz.length` means
 * QuizBlock renders null and the bridge cannot be reached.
 */
function piecesEnteredOutOfRange(set) {
  let index = 0;
  const stuck = [];
  for (const id of set.readingIds) {
    const piece = readingPieces.find((p) => p.id === id);
    assert.ok(piece, `${set.id}: ${id} does not resolve`);
    const length = piece.quiz.length;
    if (index >= length) {
      stuck.push({ setId: set.id, id, titlePt: piece.titlePt, index, length });
      break;
    }
    index = length - 1;
  }
  return stuck;
}

/** The `<TaskBlock …>` element in the writing branch of the set page. */
function writingTaskElement(src) {
  const marker = 'phase === "writing" && taskPiece';
  const start = src.indexOf(marker);
  if (start < 0) return null;
  const branch = src.slice(start);
  const open = branch.search(/<TaskBlock\b/);
  if (open < 0) return null;
  const selfClose = branch.indexOf("/>", open);
  if (selfClose < 0) return null;
  return branch.slice(open, selfClose + 2);
}

/** True when the TaskBlock opening tag has a key tied to the current task. */
function taskKeyedToPiece(element) {
  if (!element) return false;
  const open = element.match(/^<TaskBlock\b([^>]*)>/s);
  if (!open) return false;
  const key = open[1].match(/\bkey=\{([^}]*)\}/);
  if (!key) return false;
  const expr = key[1];
  return (
    expr.includes("taskPiece.id") ||
    expr.includes("writingIndex") ||
    expr.includes("set.taskIds[writingIndex]")
  );
}

const readingQuiz = readingQuizElement(pageSrc);
const keyedToPiece = quizKeyedToPiece(readingQuiz);
const writingTask = writingTaskElement(pageSrc);
const taskKeyed = taskKeyedToPiece(writingTask);

function describeStuck(rows) {
  if (rows.length === 0) return "none";
  return rows
    .map(
      (r) =>
        `${r.setId} ${r.id} ("${r.titlePt}") entered at index ${r.index} (quiz length ${r.length})`,
    )
    .join("; ");
}

test("the reading QuizBlock is keyed to the current piece", () => {
  assert.ok(readingQuiz, "reading branch has no <QuizBlock>");
  assert.ok(
    keyedToPiece,
    `reading <QuizBlock> needs a key tied to the piece (readingPiece.id, readingIndex, or set.readingIds[readingIndex]). Element: ${readingQuiz}`,
  );
});

test("the reading quiz is keyed per piece, or no piece is entered out of range", () => {
  const stuck = [cipleSet, cipleSetB1].flatMap(piecesEnteredOutOfRange);
  assert.ok(
    keyedToPiece || stuck.length === 0,
    `either the reading QuizBlock must be keyed per piece, or no piece may be entered with index >= quiz.length. keyed=${keyedToPiece}; out of range: ${describeStuck(stuck)}`,
  );
});

test("the writing-branch TaskBlock is keyed to the current task (#304)", () => {
  assert.ok(writingTask, "writing branch has no <TaskBlock>");
  assert.ok(
    taskKeyed,
    `writing <TaskBlock> needs a key tied to the task (taskPiece.id, writingIndex, or set.taskIds[writingIndex]) so draft/model/checklist do not carry over. Element: ${writingTask}`,
  );
});

const freePort = () =>
  new Promise((resolve) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });

/** Device progress that marks every Lesson of `level` finished, so the set unlocks. */
function progressSeed(level) {
  const completed = {};
  for (const lesson of lessons.filter((l) => l.level === level)) {
    completed[lesson.id] = {
      quizScore: 1,
      quizTotal: 1,
      xp: 10,
      completedAt: "2026-01-15T12:00:00.000Z",
    };
  }
  assert.equal(isLevelComplete(completed, level), true, `${level} seed does not unlock the set`);
  return JSON.stringify({
    state: {
      completed,
      xp: 10,
      streak: 0,
      lastStudyDate: null,
      floor: "A1",
      floorUpdatedAt: null,
      cards: {},
      savedWords: {},
      weeklyGoal: null,
    },
    version: 0,
  });
}

async function answerQuestion(page, question) {
  if (question.kind === "type" || question.kind === "rewrite") {
    const accept = question.accept?.[0];
    assert.ok(accept, `${question.id}: no accepted answer`);
    await page.locator("#typed-answer").fill(accept);
    await page.getByRole("button", { name: "Check", exact: true }).click();
  } else {
    const label = question.options?.[question.answer];
    assert.ok(label != null, `${question.id}: no option at the answer index`);
    await page.getByRole("button", { name: label, exact: true }).click();
  }
}

/** Answer every question of a piece that opened at question 1, then leave the piece. */
async function answerPiece(page, quiz) {
  for (let i = 0; i < quiz.length; i++) {
    const question = quiz[i];
    await page.getByRole("heading", { level: 2, name: question.prompt, exact: true }).waitFor({
      timeout: 10_000,
    });
    await answerQuestion(page, question);
    await page.getByText("That's it.", { exact: true }).waitFor({ timeout: 5_000 });
    const label = i === quiz.length - 1 ? "See results" : "Next";
    await page.getByRole("button", { name: label, exact: true }).click();
  }
}

let browser = null;
let serverProc = null;

after(async () => {
  if (browser) await browser.close();
  if (serverProc) {
    try {
      process.kill(-serverProc.pid, "SIGTERM");
    } catch {
      /* already gone */
    }
  }
});

test(
  "each CIPLE and DEPLE reading piece opens at question 1 and reaches Start writing",
  { timeout: 240_000 },
  async (t) => {
    let chromium;
    try {
      ({ chromium } = await import("playwright"));
      browser = await chromium.launch({
        headless: true,
        args: ["--no-sandbox", "--disable-dev-shm-usage"],
      });
    } catch {
      browser = null;
    }
    if (!browser) {
      t.skip("Chromium is not installed in this environment");
      return;
    }

    const port = await freePort();
    const base = `http://127.0.0.1:${port}`;
    serverProc = spawn(
      process.execPath,
      [
        join(root, "node_modules/vite/bin/vite.js"),
        "dev",
        "--host",
        "127.0.0.1",
        "--port",
        String(port),
        "--strictPort",
      ],
      { cwd: root, stdio: ["ignore", "pipe", "pipe"], detached: true },
    );
    let log = "";
    serverProc.stdout.on("data", (d) => (log += d));
    serverProc.stderr.on("data", (d) => (log += d));
    const deadline = Date.now() + 120_000;
    for (;;) {
      const ok = await fetch(`${base}/`, { signal: AbortSignal.timeout(5000) }).then(
        (r) => r.status === 200,
        () => false,
      );
      if (ok) break;
      if (Date.now() > deadline) {
        throw new Error(`dev server did not come up on ${base}\n${log.slice(-2000)}`);
      }
      await new Promise((r) => setTimeout(r, 250));
    }

    const walks = [
      { set: cipleSet, route: "/ciple" },
      { set: cipleSetB1, route: "/ciple/b1" },
    ];
    const problems = [];
    for (const { set, route } of walks) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
        key: progressKey,
        value: progressSeed(set.level),
      });
      const page = await context.newPage();
      const pieces = set.readingIds.map((id) => readingPieces.find((p) => p.id === id));
      try {
        await page.goto(`${base}${route}`, { waitUntil: "domcontentloaded" });
        for (const piece of pieces) {
          assert.ok(piece, `${set.id}: a reading id did not resolve`);
          const where = `${set.id} ${piece.id} ("${piece.titlePt}")`;
          const title = page.getByRole("heading", { level: 2, name: piece.titlePt, exact: true });
          const titleShown = await title.waitFor({ state: "visible", timeout: 15_000 }).then(
            () => true,
            () => false,
          );
          if (!titleShown) {
            const body = ((await page.locator("body").innerText()) || "").slice(0, 400);
            problems.push(`${where}: piece heading did not appear. Page: ${body}`);
            break;
          }
          const quizLine = page.locator("p").filter({ hasText: /^Question \d+ of \d+$/ });
          const quizText =
            (await quizLine.count()) === 0
              ? null
              : (await quizLine.first().textContent())?.replace(/\s+/g, " ").trim();
          const expected = `Question 1 of ${piece.quiz.length}`;
          let openedAtFirst = true;
          if (quizText !== expected) {
            openedAtFirst = false;
            problems.push(
              `${where}: expected ${JSON.stringify(expected)} with the quiz rendered, saw ${JSON.stringify(quizText)}`,
            );
          }
          const feedback =
            (await page.getByText("That's it.", { exact: true }).count()) +
            (await page.getByText("Not quite.", { exact: true }).count());
          if (feedback !== 0) {
            problems.push(
              `${where}: feedback is showing before an answer ("That's it." / "Not quite.")`,
            );
          }
          if (!openedAtFirst || feedback !== 0) break;
          try {
            await answerPiece(page, piece.quiz);
          } catch (err) {
            problems.push(
              `${where}: could not finish the quiz (${err instanceof Error ? err.message : err})`,
            );
            break;
          }
        }
        const startWriting = await page
          .getByRole("button", { name: "Start writing", exact: true })
          .isVisible()
          .catch(() => false);
        if (!startWriting) {
          problems.push(`${set.id}: "Start writing" is not visible after the reading pieces`);
          break;
        }
        const bridgeText = set.partMinutes
          ? `Next: writing, ${set.partMinutes.writing} min. Time left over from reading does not carry over.`
          : `Next: writing. Your ${set.minutes}-minute timer keeps running.`;
        const bridgeShown = await page
          .getByText(bridgeText, { exact: true })
          .waitFor({ state: "visible", timeout: 10_000 })
          .then(
            () => true,
            () => false,
          );
        if (!bridgeShown) {
          problems.push(`${set.id}: bridge copy ${JSON.stringify(bridgeText)} not shown`);
        }
        await page.getByRole("button", { name: "Start writing", exact: true }).click();
        for (let i = 0; i < set.taskIds.length; i++) {
          const taskLine = page.locator("p").filter({ hasText: /^Writing · \d+ \/ \d+$/ });
          const taskText =
            (await taskLine.count()) === 0
              ? null
              : (await taskLine.first().textContent())?.replace(/\s+/g, " ").trim();
          const expectedTask = `Writing · ${i + 1} / ${set.taskIds.length}`;
          if (taskText !== expectedTask) {
            problems.push(
              `${set.id} task ${i + 1}: expected ${JSON.stringify(expectedTask)}, saw ${JSON.stringify(taskText)}`,
            );
          }
          const label = i === set.taskIds.length - 1 ? "Finish the set" : "Next task";
          await page.getByRole("button", { name: label, exact: true }).click();
        }
        await page
          .getByRole("heading", { level: 2, name: "Your result", exact: true })
          .waitFor({ timeout: 10_000 });
        const bodyText = await page.locator("body").innerText();
        const expectedScore = set.level === "A2" ? "Reading: 13/13" : "Reading: 15/15";
        if (!bodyText.includes(expectedScore)) {
          problems.push(`${set.id}: result does not show ${JSON.stringify(expectedScore)}`);
        }
      } finally {
        await context.close();
      }
    }
    assert.deepEqual(problems, []);
  },
);
