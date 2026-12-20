import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(root, path), "utf8");

// Compile TS data files so we can import them for the consistency check.
const tmp = mkdtempSync(join(root, ".issue-325-test-"));
after(() => rmSync(tmp, { recursive: true, force: true }));
const compiled = new Map();
function compile(file) {
  if (compiled.has(file)) return compiled.get(file);
  const dest = join(tmp, file.replace(/\W/g, "_") + ".mjs");
  compiled.set(file, dest);
  const out = ts
    .transpileModule(read(file), {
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

test("#325: a LangText renderer marks segmented Portuguese runs", () => {
  const path = "src/components/lang-text.tsx";
  assert.ok(existsSync(join(root, path)), `${path} exists`);
  const source = read(path);
  assert.match(source, /export function LangText\b/);
  assert.match(source, /lang=\{seg\.lang\}/, "segments render their own lang attribute");
});

test("#325: QuizQuestion carries segment fields for prompts, options, explanations", () => {
  const source = read("src/data/types.ts");
  assert.match(source, /export type LangSegment\b/);
  assert.match(source, /export type LangSegments\b/);
  assert.match(source, /promptSegments\?:\s*LangSegments/, "promptSegments for mixed prompts");
  assert.match(source, /optionsLang\?:\s*"pt-PT"\s*\|\s*"pt-BR"/, "optionsLang declares a single option language");
  assert.match(source, /optionsSegments\?:/, "optionsSegments for mixed option lists");
  assert.match(source, /explainSegments\?:\s*LangSegments/, "explainSegments for mixed explanations");
});

test("#325: quiz-block renders segmented prompts and explanations", () => {
  const source = read("src/components/quiz-block.tsx");
  assert.match(source, /@\/components\/lang-text"/, "imports the LangText renderer");
  assert.match(source, /question\.promptSegments/, "prompt uses promptSegments when present");
  assert.match(source, /question\.explainSegments/, "explain uses explainSegments when present");
});

test("#325: quiz-block marks option buttons with optionsLang and optionsSegments", () => {
  const source = read("src/components/quiz-block.tsx");
  assert.match(source, /lang=\{question\.optionsLang\}/, "option buttons carry optionsLang");
  assert.match(source, /question\.optionsSegments/, "option buttons use optionsSegments when present");
});

test("#325: full-Portuguese option lists declare optionsLang in data", () => {
  // src/data/a1.ts:71 — the canonical case from the issue: all-PT options
  // rendering under the English document language.
  const a1 = read("src/data/a1.ts");
  assert.match(
    a1,
    /options:\s*\["Boa noite",\s*"Bom dia",\s*"Boa tarde",\s*"Adeus"\],\s*optionsLang:\s*"pt-PT"/,
    "a1-ola q1 options declare pt-PT",
  );
  const grammar = read("src/data/grammar.ts");
  assert.match(
    grammar,
    /options:\s*\["estar",\s*"ser",\s*"ficar",\s*"ir"\],\s*optionsLang:\s*"pt-PT"/,
    "grammar ser/estar q1 options declare pt-PT",
  );
});

test("#325: mixed prompts segment the Portuguese run, not the whole string", () => {
  const a1 = read("src/data/a1.ts");
  // "“Boa tarde” is only used after 20:00." — only the quoted PT run is marked.
  assert.match(
    a1,
    /promptSegments:\s*\[\s*\{\s*text:\s*"“Boa tarde”",\s*lang:\s*"pt-PT"\s*\}/,
    "the Portuguese quote is a pt-PT segment",
  );
  // The whole prompt must NOT be a single pt-PT segment (issue: do not label
  // whole mixed strings pt-PT).
  assert.doesNotMatch(
    a1,
    /promptSegments:\s*\[\s*\{\s*text:\s*"“Boa tarde” is only used[^"]*",\s*lang:\s*"pt-PT"\s*\}\s*\]/,
    "mixed prompt is not one pt-PT segment",
  );
});

test("#325: Brazilian contrasts are marked pt-BR, not pt-PT", () => {
  const placement = read("src/data/placement.ts");
  // "“Está chovendo” is the European Portuguese for 'it's raining'."
  // "Está chovendo" is the Brazilian form — it must be pt-BR.
  assert.match(
    placement,
    /\{\s*text:\s*"[^"]*[Cc]hovendo[^"]*",\s*lang:\s*"pt-BR"\s*\}/,
    "Brazilian 'está chovendo' is a pt-BR segment",
  );
  const a1 = read("src/data/a1.ts");
  // "dezesseis" is the Brazilian spelling; "dezasseis" is pt-PT.
  assert.match(
    a1,
    /\{\s*text:\s*"[^"]*dezesseis[^"]*",\s*lang:\s*"pt-BR"\s*\}/,
    "Brazilian 'dezesseis' is a pt-BR segment",
  );
});

test("#325: no quiz data file renders a Portuguese option list without optionsLang", () => {
  // Every options array whose entries are all Portuguese words must carry
  // optionsLang on the same question. Spot-check the known full-PT lists.
  const checks = [
    ["src/data/a1.ts", /"Obrigado",\s*"Obrigada",\s*"De nada",\s*"Prazer"\],\s*optionsLang:\s*"pt-PT"/],
    ["src/data/a1.ts", /"Como está\?",\s*"Como estás\?",\s*"Como está o senhor\?",\s*"De nada\?"\],\s*optionsLang:\s*"pt-PT"/],
    ["src/data/verbs.ts", /"estou",\s*"sou",\s*"tenho",\s*"vou"\],\s*optionsLang:\s*"pt-PT"/],
    ["src/data/verbs.ts", /"tem",\s*"tens",\s*"têm",\s*"tenho"\],\s*optionsLang:\s*"pt-PT"/],
  ];
  for (const [file, pattern] of checks) {
    const source = read(file);
    assert.match(source, pattern, `${file}: options matching ${pattern} declare optionsLang`);
  }
});

test("#325: segment text matches the plain string (no drift)", async () => {
  // When promptSegments/explainSegments/optionsSegments are present, the
  // concatenated segment text must equal the plain prompt/explain/options
  // string. This prevents the two representations from drifting apart.
  const { placementBands } = await load("src/data/placement.ts");
  const { a1Lessons } = await load("src/data/a1.ts");
  const { a2Lessons } = await load("src/data/a2.ts");
  const { b1Lessons } = await load("src/data/b1.ts");
  const { b2Lessons } = await load("src/data/b2.ts");
  const { c1Lessons } = await load("src/data/c1.ts");
  const { grammarDrills } = await load("src/data/grammar.ts");
  const { verbDesks } = await load("src/data/verbs.ts");
  const { radioBulletins } = await load("src/data/radio.ts");
  const { readingPieces } = await load("src/data/reading.ts");

  const allQuestions = [
    ...placementBands.flatMap((b) => b.items),
    ...a1Lessons.flatMap((l) => l.quiz),
    ...a2Lessons.flatMap((l) => l.quiz),
    ...b1Lessons.flatMap((l) => l.quiz),
    ...b2Lessons.flatMap((l) => l.quiz),
    ...c1Lessons.flatMap((l) => l.quiz),
    ...grammarDrills.flatMap((d) => d.quiz),
    ...verbDesks.flatMap((d) => d.quiz),
    ...radioBulletins.flatMap((r) => r.quiz),
    ...readingPieces.flatMap((p) => p.quiz),
  ];

  const segText = (segs) => segs.map((s) => s.text).join("");
  const failures = [];

  for (const q of allQuestions) {
    if (q.promptSegments) {
      const joined = segText(q.promptSegments);
      if (joined !== q.prompt) {
        failures.push(`${q.id}: promptSegments "${joined}" != prompt "${q.prompt}"`);
      }
    }
    if (q.explainSegments) {
      const joined = segText(q.explainSegments);
      if (joined !== q.explain) {
        failures.push(`${q.id}: explainSegments "${joined}" != explain "${q.explain}"`);
      }
    }
    if (q.optionsSegments && q.options) {
      for (let i = 0; i < q.optionsSegments.length; i++) {
        const segs = q.optionsSegments[i];
        if (segs && q.options[i] !== undefined) {
          const joined = segText(segs);
          if (joined !== q.options[i]) {
            failures.push(`${q.id}: optionsSegments[${i}] "${joined}" != options[${i}] "${q.options[i]}"`);
          }
        }
      }
    }
  }

  assert.deepEqual(failures, [], "segment text must match plain strings");
});
