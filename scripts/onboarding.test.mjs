/** #328: onboarding flow — 3-step first-run experience with persona selector.
 * Covers the progress-store fields (onboarded, persona), the transfer schema,
 * the onboarding route, the Today redirect/personalization, and GLOSSARY.md.
 * Run with `bun run test` (node --test scripts/*.test.mjs). */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".onboarding-test-"));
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

// A localStorage the tests control.
const disk = new Map();
const storage = {
  getItem: (k) => (disk.has(k) ? disk.get(k) : null),
  setItem: (k, v) => disk.set(k, String(v)),
  removeItem: (k) => disk.delete(k),
};
globalThis.window = { localStorage: storage };
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });

const { useProgress, mergeProgress, PROGRESS_KEY } = await load("src/lib/progress-store.ts");
const { transferSchema } = await load("src/lib/transfer-schema.ts");

const TODAY = "2026-12-05";

function snap(over = {}) {
  return {
    completed: {},
    xp: 0,
    streak: 0,
    lastStudyDate: null,
    cards: {},
    savedWords: {},
    floor: "A1",
    floorUpdatedAt: null,
    weeklyGoal: null,
    theme: "system",
    onboarded: false,
    persona: null,
    ...over,
  };
}

// ---------------------------------------------------------------- progress store

test("progress store: onboarded defaults to false", () => {
  assert.equal(useProgress.getState().onboarded, false);
});

test("progress store: persona defaults to null", () => {
  assert.equal(useProgress.getState().persona, null);
});

test("progress store: setOnboarded sets onboarded to true", () => {
  const s = useProgress.getState();
  s.setOnboarded();
  assert.equal(useProgress.getState().onboarded, true);
});

test("progress store: setPersona sets resident, traveller, social", () => {
  const s = useProgress.getState();
  s.setPersona("resident");
  assert.equal(useProgress.getState().persona, "resident");
  s.setPersona("traveller");
  assert.equal(useProgress.getState().persona, "traveller");
  s.setPersona("social");
  assert.equal(useProgress.getState().persona, "social");
  s.setPersona(null);
});

test("progress store: setPersona rejects invalid values", () => {
  const s = useProgress.getState();
  s.setPersona("resident");
  s.setPersona("bogus");
  assert.equal(
    useProgress.getState().persona,
    "resident",
    "invalid value leaves the previous persona",
  );
  s.setPersona(null);
});

test("progress store: onboarded and persona are in snapshot()", () => {
  const s = useProgress.getState();
  s.setOnboarded();
  s.setPersona("traveller");
  const snapshot = s.snapshot();
  assert.equal(snapshot.onboarded, true);
  assert.equal(snapshot.persona, "traveller");
});

test("progress store: onboarded and persona are persisted to localStorage", () => {
  const s = useProgress.getState();
  s.setOnboarded();
  s.setPersona("resident");
  const persisted = JSON.parse(disk.get(PROGRESS_KEY)).state;
  assert.equal(persisted.onboarded, true);
  assert.equal(persisted.persona, "resident");
});

test("mergeProgress: onboarded wins when either side is true", () => {
  assert.equal(
    mergeProgress(snap({ onboarded: true }), snap({ onboarded: false })).onboarded,
    true,
  );
  assert.equal(
    mergeProgress(snap({ onboarded: false }), snap({ onboarded: true })).onboarded,
    true,
  );
  assert.equal(
    mergeProgress(snap({ onboarded: false }), snap({ onboarded: false })).onboarded,
    false,
  );
});

test("mergeProgress: local persona wins when set, otherwise remote is adopted", () => {
  assert.equal(
    mergeProgress(snap({ persona: "resident" }), snap({ persona: "traveller" })).persona,
    "resident",
  );
  assert.equal(
    mergeProgress(snap({ persona: null }), snap({ persona: "social" })).persona,
    "social",
  );
  assert.equal(mergeProgress(snap({ persona: null }), snap({ persona: null })).persona, null);
});

// ---------------------------------------------------------------- transfer schema

test("transfer schema: accepts onboarded and persona, rejects invalid persona", () => {
  const schema = transferSchema(TODAY);
  // Valid new fields parse.
  const ok = schema.safeParse({ v: 1, snapshot: snap({ onboarded: true, persona: "resident" }) });
  assert.equal(ok.success, true);
  assert.equal(ok.data.snapshot.onboarded, true);
  assert.equal(ok.data.snapshot.persona, "resident");
  // Old snapshots without these fields still parse.
  const { onboarded: _o, persona: _p, ...oldSnap } = snap();
  assert.equal(schema.safeParse({ v: 1, snapshot: oldSnap }).success, true);
  // Invalid persona values are rejected.
  assert.equal(schema.safeParse({ v: 1, snapshot: snap({ persona: "bogus" }) }).success, false);
});

// ---------------------------------------------------------------- onboarding route

test("onboarding route: file exists at src/routes/onboarding.tsx", () => {
  assert.ok(
    existsSync(join(root, "src/routes/onboarding.tsx")),
    "src/routes/onboarding.tsx must exist",
  );
});

test("onboarding route: has three steps (level, persona, reminder)", () => {
  const src = readFileSync(join(root, "src/routes/onboarding.tsx"), "utf8");
  // Step 1: level/placement
  assert.match(src, /placement/i, "step 1 must reference the placement check");
  assert.match(src, /StartLevelPicker/, "step 1 must offer the StartLevelPicker");
  // Step 2: persona
  assert.match(src, /resident/i, "step 2 must offer the Resident persona");
  assert.match(src, /traveller/i, "step 2 must offer the Traveller persona");
  assert.match(src, /social/i, "step 2 must offer the Social learner persona");
  // Step 3: reminder
  assert.match(src, /reminder/i, "step 3 must offer the daily reminder");
});

test("onboarding route: is skippable and sets onboarded on completion", () => {
  const src = readFileSync(join(root, "src/routes/onboarding.tsx"), "utf8");
  assert.match(src, /[Ss]kip/, "flow must be skippable");
  assert.match(src, /setOnboarded/, "completing or skipping must call setOnboarded");
  assert.match(src, /setPersona/, "persona step must call setPersona");
});

test("onboarding route: uses DetailScreen without AppShell or a bottom nav", () => {
  const src = readFileSync(join(root, "src/routes/onboarding.tsx"), "utf8");
  assert.match(src, /import \{ DetailScreen \} from "@\/components\/detail-header";/);
  assert.match(src, /<DetailScreen/);
  assert.doesNotMatch(src, /AppShell|hideNav/);
  assert.match(src, /Step \{step \+ 1\} of 3/);
  assert.match(src, /\{\[0, 1, 2\]\.map/);
});

// ---------------------------------------------------------------- review fixes (#328)

test("onboarding route: placement link carries from=onboarding (review critical fix)", () => {
  const src = readFileSync(join(root, "src/routes/onboarding.tsx"), "utf8");
  assert.match(
    src,
    /search=\{\{[^}]*from:\s*["']onboarding["']/,
    "placement link must pass from=onboarding so placement can return to the flow",
  );
});

test("onboarding route: validateSearch reads step param for return navigation", () => {
  const src = readFileSync(join(root, "src/routes/onboarding.tsx"), "utf8");
  assert.match(src, /validateSearch/, "onboarding must validate the step search param");
  assert.match(src, /search\.step/, "onboarding must read the step search param");
});

test("onboarding route: announces step transitions to screen readers (review warning fix)", () => {
  const src = readFileSync(join(root, "src/routes/onboarding.tsx"), "utf8");
  assert.match(src, /announce/, "onboarding must import announce for step transitions");
  assert.match(
    src,
    /announce\(`Step \$\{/,
    "onboarding must announce the new step number on transition",
  );
});

test("placement route: validateSearch reads from param (review critical fix)", () => {
  const src = readFileSync(join(root, "src/routes/placement.tsx"), "utf8");
  assert.match(src, /validateSearch/, "placement must validate the from search param");
  assert.match(src, /search\.from/, "placement must read the from search param");
});

test("placement route: returns to onboarding when from=onboarding (review critical fix)", () => {
  const src = readFileSync(join(root, "src/routes/placement.tsx"), "utf8");
  assert.match(
    src,
    /fromOnboarding/,
    "placement must compute fromOnboarding from the search param",
  );
  // When fromOnboarding, accept() must navigate to /onboarding with step 1.
  assert.match(
    src,
    /navigate\(\{[^}]*to:\s*["']\/onboarding["'][^}]*search:\s*\{\s*step:\s*1\s*\}/s,
    "placement accept() must return to /onboarding?step=1 when from=onboarding",
  );
});

// ---------------------------------------------------------------- index route

test("index route: redirects new users to /onboarding", () => {
  const src = readFileSync(join(root, "src/routes/index.tsx"), "utf8");
  assert.match(src, /onboarded/, "index must read the onboarded flag");
  assert.match(src, /\/onboarding/, "index must redirect to /onboarding");
});

test("index route: personalizes Today by persona", () => {
  const src = readFileSync(join(root, "src/routes/index.tsx"), "utf8");
  assert.match(src, /persona/, "index must read the persona field");
  // At least one persona-specific scene type must be referenced.
  assert.ok(
    /serviceScenes|travelScenes|socialScenes|ServiceScene|TravelScene|SocialScene/.test(src),
    "index must reference persona-specific scenes for personalization",
  );
});

// ---------------------------------------------------------------- GLOSSARY.md

test("GLOSSARY.md: defines an Onboarding term", () => {
  const glossary = readFileSync(join(root, "GLOSSARY.md"), "utf8");
  assert.match(glossary, /^## Onboarding$/m, "GLOSSARY.md is missing a '## Onboarding' entry");
});

test("GLOSSARY.md: Personas entry references the onboarding screen", () => {
  const glossary = readFileSync(join(root, "GLOSSARY.md"), "utf8");
  const sections = glossary.split(/\n## /);
  const personasSection = sections.find((s) => s.startsWith("Personas\n"));
  assert.ok(personasSection, "Personas section must exist");
  assert.match(
    personasSection,
    /onboarding/i,
    "Personas section must reference the onboarding screen",
  );
});
