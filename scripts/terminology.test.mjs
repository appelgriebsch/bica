/** #163 (gap G5, ADR 0026): one mood term app-wide — "conjuntivo". Guard test:
 * no lesson or grammar-drill `title`/`titlePt` matches /subjuntivo/i, the ids
 * `b1-subjuntivo` / `gram-b1-subjuntivo` stay stable (stored progress keys), and
 * both B1 titlePt fields say "conjuntivo".
 * #291 adds the term guards: no `DIPLE B1`, no `plus-que-parfait`, no
 * learner-visible `empadronamento` (only whole quoted id strings may remain),
 * no "not an official DIPLE exam", no "Na DIPLE"/"Na CIPLE", no registering
 * wording in the a2-empadronamento lesson and its scenes, and no `(#digits)`
 * refs in any `setting`.
 * Run with `bun run test` (node --test scripts/*.test.mjs). */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".terminology-test-"));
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

const { lessons, grammarDrills, speakScenarios, serviceScenes, travelScenes, socialScenes } =
  await load("src/data/curriculum.ts");

test("no lesson or grammar-drill title/titlePt contains \"subjuntivo\"", () => {
  const offenders = [...lessons, ...grammarDrills].filter((item) =>
    /subjuntivo/i.test(`${item.title}\n${item.titlePt}`),
  );
  assert.deepEqual(
    offenders.map((o) => o.id),
    [],
    `subjuntivo still in titles: ${offenders.map((o) => `${o.id} (${o.titlePt})`).join(", ")}`,
  );
});

test("the B1 lesson and drill ids stay stable so stored progress is not lost", () => {
  assert.ok(lessons.some((l) => l.id === "b1-subjuntivo"), "lesson id b1-subjuntivo missing");
  assert.ok(grammarDrills.some((d) => d.id === "gram-b1-subjuntivo"), "drill id gram-b1-subjuntivo missing");
});

test("the B1 lesson and drill titlePt say \"conjuntivo\"", () => {
  const lesson = lessons.find((l) => l.id === "b1-subjuntivo");
  const drill = grammarDrills.find((d) => d.id === "gram-b1-subjuntivo");
  assert.ok(lesson && /conjuntivo/i.test(lesson.titlePt), `b1-subjuntivo titlePt is "${lesson?.titlePt}"`);
  assert.ok(drill && /conjuntivo/i.test(drill.titlePt), `gram-b1-subjuntivo titlePt is "${drill?.titlePt}"`);
});

// ---- #291 guards ----

/** All learner/maintainer-visible text files the term guards scan (docs/ stays history). */
function walk(dir, out = []) {
  for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}
const scannedFiles = [...walk("src"), "GLOSSARY.md"].map((f) => [f, readFileSync(join(root, f), "utf8")]);

test("#291: no DIPLE B1, plus-que-parfait, stale exam label or Na DIPLE/Na CIPLE in src or GLOSSARY.md", () => {
  const banned = [
    [/DIPLE B1/i, "DIPLE B1"],
    [/plus-que-parfait/i, "plus-que-parfait"],
    [/not an official DIPLE exam/i, "not an official DIPLE exam"],
    [/\bNa (?:DIPLE|CIPLE)\b/i, "Na DIPLE / Na CIPLE"],
  ];
  const offenders = [];
  for (const [file, text] of scannedFiles) {
    for (const [re, label] of banned) {
      if (re.test(text)) offenders.push(`${file}: ${label}`);
    }
  }
  assert.deepEqual(offenders, [], `stale terminology left: ${offenders.join("; ")}`);
});

test("#291: empadronamento only as a whole quoted id string in src or GLOSSARY.md", () => {
  const wholeQuotedId = /["'`](?:a2-|service-)?empadronamento["'`]/gi;
  const offenders = scannedFiles
    .filter(([, text]) => /empadronamento/i.test(text.replace(wholeQuotedId, '""')))
    .map(([file]) => file);
  assert.deepEqual(offenders, [], `learner-visible empadronamento left: ${offenders.join(", ")}`);
});

test("#291: no registering wording in the a2-empadronamento lesson and its scenes", () => {
  const scopes = [
    ["src/data/a2.ts", 1279, 1486],
    ["src/data/service-scenes.ts", 75, 127],
    ["src/data/scenarios.ts", 565, 584],
    ["src/data/reading.ts", 1110, 1178],
  ];
  const banned = [
    /registar a morada/i,
    /registei a minha morada/i,
    /est\u00e1 registada/i,
    /registering your address/i,
    /registering my address/i,
    /register your new morada/i,
    /register your morada/i,
    /address registration/i,
    /subprefeitura/i,
  ];
  const offenders = [];
  for (const [file, from, to] of scopes) {
    const slice = readFileSync(join(root, file), "utf8").split("\n").slice(from - 1, to).join("\n");
    for (const re of banned) {
      if (re.test(slice)) offenders.push(`${file}:${from}-${to} matches ${re}`);
    }
  }
  assert.deepEqual(offenders, [], `registering wording left: ${offenders.join("; ")}`);
});

test("#291: no (#issue) refs in any scene or dialogue setting", () => {
  const withSetting = [
    ...speakScenarios,
    ...serviceScenes,
    ...travelScenes,
    ...socialScenes,
    ...lessons.flatMap((l) => l.sections.filter((s) => s.type === "dialogue")),
  ];
  const offenders = withSetting
    .filter((s) => /\(#\d+\)/.test(s.setting))
    .map((s) => `${s.id ?? "lesson"}: ${s.setting}`);
  assert.deepEqual(offenders, [], `issue refs in settings: ${offenders.join("; ")}`);
});

// ---- #326 guards ----

test("#326: no UI-facing \"XP\" label; the points term is \"Sips\" on Today, You and Receive", () => {
  const uiFiles = [
    "src/routes/index.tsx",
    "src/routes/me.tsx",
    "src/routes/me_.receive.tsx",
  ];
  const offenders = [];
  for (const f of uiFiles) {
    const src = readFileSync(join(root, f), "utf8");
    if (/label="XP"/.test(src)) offenders.push(`${f}: label="XP"`);
    if (/>XP</.test(src)) offenders.push(`${f}: >XP<`);
    if (/\["XP"/.test(src)) offenders.push(`${f}: ["XP"`);
  }
  assert.deepEqual(offenders, [], `XP label left in UI: ${offenders.join("; ")}`);
});

test("#326: GLOSSARY.md defines \"Sips\" as the points term", () => {
  const glossary = readFileSync(join(root, "GLOSSARY.md"), "utf8");
  assert.match(glossary, /^## Sips$/m, "GLOSSARY.md is missing a '## Sips' entry");
});
