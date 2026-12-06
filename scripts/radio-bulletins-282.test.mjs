/** #282: Rádio volume at B1–B2 — six new exam-style bulletins (3 B1, 3 B2) in the
 * #253 pattern (play once/twice + transcript on the route, ADR 0036), each yielding
 * Ditado sentences automatically from its script (ADR 0034, #237): the radio-ditado
 * guard iterates all bulletins, and this file pins the new ones explicitly.
 * Run with `bun run test`. */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".radio-282-test-"));
after(() => rmSync(tmp, { recursive: true, force: true }));
const compiled = new Map();
/** Transpile a src file and its relative imports into tmp (inside the repo, so packages resolve). */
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
const { answersMatch, splitSentences } = await load("src/lib/utils.ts");

const NEW_B1 = ["radio-condominio-b1", "radio-greve-b1", "radio-saude-b1"];
const NEW_B2 = ["radio-economia-b2", "radio-incendios-b2", "radio-justica-b2"];
const ALL_NEW = [...NEW_B1, ...NEW_B2];

test("six new bulletins: 3 B1 + 3 B2, unique ids (#282 AC1)", () => {
  const ids = radioBulletins.map((b) => b.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate bulletin ids");
  for (const id of ALL_NEW) {
    const b = radioBulletins.find((x) => x.id === id);
    assert.ok(b, `missing ${id}`);
    assert.equal(b.level, id.endsWith("-b1") ? "B1" : "B2", id);
    assert.ok(b.station && b.title && b.titlePt && b.kicker, `${id}: header fields`);
  }
});

test("every new bulletin is complete: script, full transcript, image, quiz (#282 AC1)", () => {
  for (const id of ALL_NEW) {
    const b = radioBulletins.find((x) => x.id === id);
    assert.ok(b.script.trim().length > 40, `${id}: script too short`);
    assert.ok(b.translation.trim().length > 40, `${id}: transcript (translation) missing`);
    assert.ok(existsSync(join(root, "public", b.image)), `${id}: image ${b.image} missing`);
    assert.ok(b.quiz.length >= 3, `${id}: quiz has ${b.quiz.length} questions`);
    const kinds = new Set();
    for (const q of b.quiz) {
      assert.ok(q.explain, `${id}/${q.id}: no explain`);
      kinds.add(q.kind);
      if (q.kind === "type") assert.ok(q.accept?.length, `${id}/${q.id}: accept list`);
      if (q.kind === "listen") assert.ok(q.speak, `${id}/${q.id}: speak`);
    }
    assert.ok(kinds.size >= 2, `${id}: quiz should mix kinds`);
  }
});

test("topic coverage across the wave: building, strike, health, economy, fires, courts", () => {
  const text = (id) => {
    const b = radioBulletins.find((x) => x.id === id);
    return `${b.title} ${b.titlePt} ${b.kicker} ${b.script}`;
  };
  for (const [id, re] of [
    ["radio-condominio-b1", /condomínio|elevador|prédio/i],
    ["radio-greve-b1", /greve|metro/i],
    ["radio-saude-b1", /vacina|gripe|saúde/i],
    ["radio-economia-b2", /inflação|preços/i],
    ["radio-incendios-b2", /incêndios|florestais/i],
    ["radio-justica-b2", /tribunais|processos/i],
  ]) {
    assert.ok(re.test(text(id)), `${id}: coverage ${re} missing`);
  }
});

test("Ditado comes free with each new bulletin: >=2 sentences, punctuated, self-matching (#237/#282 AC2)", () => {
  for (const id of ALL_NEW) {
    const b = radioBulletins.find((x) => x.id === id);
    const sentences = splitSentences(b.script);
    assert.ok(sentences.length >= 2, `${id}: ${sentences.length} sentence(s)`);
    for (const s of sentences) {
      assert.match(s, /[.!?]$/, `${id}: no final punctuation: "${s}"`);
      assert.ok(answersMatch(s, [s]), `${id}: does not self-match: "${s}"`);
    }
  }
});

/** #289 (N15): content guard over ALL bulletins' PT fields — no punctuation-glued
 * letter, no camel-like token, and no token gluing a finite verb form onto a
 * 5+ letter remainder (`tivermobília` slipped through #287). No `para`/`sobre`
 * in the prefix list (`parlamento`, `sobretudo` would false-positive). */
const VERB_PREFIXES = [
  "tiver", "tiveres", "tivermos", "tiverem",
  "tinha", "tinham", "tiveram",
  "puder", "puderem",
  "quiser", "quiserem",
  "deve", "devem", "devia",
  "podem", "posso",
  "esteve", "estava", "ficou",
];
const GLUE_ALLOWLIST = new Set();
const NOT_A_LETTER = /[^A-Za-zÀ-ÿ]+/;

const ptFields = (b) => [
  ["script", b.script],
  ["titlePt", b.titlePt],
  ...b.quiz.flatMap((q) => [
    [`quiz.${q.id}.explain`, q.explain],
    ...(q.speak ? [[`quiz.${q.id}.speak`, q.speak]] : []),
    ...(q.accept ?? []).map((a, i) => [`quiz.${q.id}.accept[${i}]`, a]),
  ]),
];

test("all bulletins: PT fields have no glued words (#289 N15 guard)", () => {
  for (const b of radioBulletins) {
    for (const [label, text] of ptFields(b)) {
      assert.ok(!/[.!?,;:][A-Za-zÀ-ÿ]/.test(text), `${b.id} ${label}: punctuation-glued letter in "${text}"`);
      assert.ok(!/[a-zà-ÿ][A-ZÀ-Ý]/.test(text), `${b.id} ${label}: camel-like token in "${text}"`);
      for (const tok of text.split(NOT_A_LETTER).filter(Boolean)) {
        const low = tok.toLowerCase();
        if (GLUE_ALLOWLIST.has(low)) continue;
        for (const p of VERB_PREFIXES) {
          if (low.startsWith(p) && low.length >= p.length + 5) {
            assert.fail(`${b.id} ${label}: glued token "${tok}" (verb prefix "${p}")`);
          }
        }
      }
    }
  }
});

test("radio-condominio-b1 script says 'tiver mobília', not 'tivermobília' (#289)", () => {
  const b = radioBulletins.find((x) => x.id === "radio-condominio-b1");
  assert.ok(b, "missing radio-condominio-b1");
  assert.ok(b.script.includes("tiver mobília"), "script must contain 'tiver mobília'");
  assert.ok(!b.script.includes("tivermobília"), "script must not contain 'tivermobília'");
});
