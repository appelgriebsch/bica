/** #329: dark mode refinement — theme preference in the progress store, the
 * theme resolution/application lib, class-based dark mode in styles.css, the
 * ThemePicker on the You screen, and dynamic theme-color meta tags.
 * Run with `bun run test`. */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".theme-test-"));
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
const theme = await load("src/lib/theme.ts");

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
    ...over,
  };
}

// ---------------------------------------------------------------- progress store

test("progress store: theme defaults to 'system'", () => {
  assert.equal(useProgress.getState().theme, "system");
});

test("progress store: setTheme sets light, dark, system", () => {
  const s = useProgress.getState();
  s.setTheme("dark");
  assert.equal(useProgress.getState().theme, "dark");
  s.setTheme("light");
  assert.equal(useProgress.getState().theme, "light");
  s.setTheme("system");
  assert.equal(useProgress.getState().theme, "system");
});

test("progress store: setTheme rejects invalid values", () => {
  const s = useProgress.getState();
  s.setTheme("dark");
  s.setTheme("bogus");
  assert.equal(useProgress.getState().theme, "dark", "invalid value leaves the previous theme");
  s.setTheme("system");
});

test("progress store: theme is in snapshot()", () => {
  const s = useProgress.getState();
  s.setTheme("dark");
  assert.equal(s.snapshot().theme, "dark");
  s.setTheme("system");
});

test("progress store: theme is persisted to localStorage", () => {
  const s = useProgress.getState();
  s.setTheme("dark");
  const persisted = JSON.parse(disk.get(PROGRESS_KEY)).state;
  assert.equal(persisted.theme, "dark");
  s.setTheme("system");
});

test("mergeProgress: local theme wins when set, otherwise remote is adopted", () => {
  assert.equal(mergeProgress(snap({ theme: "dark" }), snap({ theme: "light" })).theme, "dark");
  assert.equal(mergeProgress(snap({ theme: "system" }), snap({ theme: "dark" })).theme, "dark");
  assert.equal(mergeProgress(snap({ theme: "light" }), snap({ theme: "system" })).theme, "light");
  assert.equal(mergeProgress(snap(), snap()).theme, "system");
});

// ---------------------------------------------------------------- transfer schema

test("transfer schema: accepts theme, rejects invalid values", () => {
  const schema = transferSchema(TODAY);
  const ok = schema.safeParse({ v: 1, snapshot: snap({ theme: "dark" }) });
  assert.equal(ok.success, true);
  assert.equal(ok.data.snapshot.theme, "dark");
  // Old snapshots without theme still parse.
  const { theme: _omit, ...oldSnap } = snap();
  assert.equal(schema.safeParse({ v: 1, snapshot: oldSnap }).success, true);
  // Invalid theme values are rejected.
  assert.equal(schema.safeParse({ v: 1, snapshot: snap({ theme: "bogus" }) }).success, false);
});

// ---------------------------------------------------------------- theme lib

test("resolveTheme: system resolves via matchMedia, explicit values pass through", () => {
  assert.equal(theme.resolveTheme("light", false), "light");
  assert.equal(theme.resolveTheme("dark", false), "dark");
  assert.equal(theme.resolveTheme("system", false), "light");
  assert.equal(theme.resolveTheme("system", true), "dark");
});

test("themeColorFor: returns the correct theme-color for each resolved theme", () => {
  assert.equal(theme.themeColorFor("light"), "#1E4D73");
  assert.equal(theme.themeColorFor("dark"), "#141922");
});

// ---------------------------------------------------------------- styles.css structure

test("styles.css: dark mode uses a .dark class, not only a media query", () => {
  const css = readFileSync(join(root, "src/styles.css"), "utf8");
  // Tailwind v4 custom variant for class-based dark mode.
  assert.match(css, /@custom-variant dark \(&:where\(\.dark, \.dark \*\)\);/);
  // Dark token overrides live under a .dark selector.
  assert.match(css, /\.dark\s*\{/);
  // The old media-query-only approach is gone as the sole mechanism.
  const darkBlock = css.match(/\.dark\s*\{([\s\S]*?)\n\}/);
  assert.ok(darkBlock, "could not locate the .dark block");
  assert.match(darkBlock[1], /--color-bg:\s*#141922/);
});

test("styles.css: color-scheme is set per theme class", () => {
  const css = readFileSync(join(root, "src/styles.css"), "utf8");
  assert.match(css, /\.dark\s*\{[^}]*color-scheme:\s*dark/s);
});

// ---------------------------------------------------------------- ThemePicker on me.tsx

test("me.tsx: renders a ThemePicker", () => {
  const me = readFileSync(join(root, "src/routes/me.tsx"), "utf8");
  assert.match(me, /ThemePicker/);
});

test("ThemePicker component: offers Light, Dark, System options", () => {
  const picker = readFileSync(join(root, "src/components/theme-picker.tsx"), "utf8");
  assert.match(picker, /Light/);
  assert.match(picker, /Dark/);
  assert.match(picker, /System/);
});

test("ThemePicker component: uses progress store theme and setTheme", () => {
  const picker = readFileSync(join(root, "src/components/theme-picker.tsx"), "utf8");
  assert.match(picker, /useProgress/);
  assert.match(picker, /setTheme/);
  assert.match(picker, /"light"/);
  assert.match(picker, /"dark"/);
  assert.match(picker, /"system"/);
});

test("ThemePicker buttons: carry the codebase focus-visible outline classes (#329 review)", () => {
  const picker = readFileSync(join(root, "src/components/theme-picker.tsx"), "utf8");
  // Same pattern as ui/button.tsx and quiz-block.tsx. Ring contrast (accent on
  // bg/surface/surface-2 >= 3:1 in both themes) is pinned by scripts/contrast.test.mjs.
  assert.match(picker, /focus-visible:outline-2/);
  assert.match(picker, /focus-visible:outline-offset-2/);
  assert.match(picker, /focus-visible:outline-accent/);
});

test("ThemePicker component: uses aria-pressed buttons like StartLevelPicker (#329 review)", () => {
  const picker = readFileSync(join(root, "src/components/theme-picker.tsx"), "utf8");
  assert.match(picker, /aria-pressed/);
  assert.doesNotMatch(picker, /role="radio"/);
  assert.doesNotMatch(picker, /role="radiogroup"/);
  assert.doesNotMatch(picker, /aria-checked/);
});

// ---------------------------------------------------------------- __root.tsx theme script

test("__root.tsx: has an inline theme-init script that reads the stored preference", () => {
  const root_tsx = readFileSync(join(root, "src/routes/__root.tsx"), "utf8");
  // The script must reference the progress storage key and the dark class.
  assert.match(root_tsx, /bica\.progress\.v1/);
  assert.match(root_tsx, /classList/);
  assert.match(root_tsx, /dark/);
  assert.match(root_tsx, /prefers-color-scheme/);
});

test("__root.tsx: theme-color meta is updated by the theme script", () => {
  const root_tsx = readFileSync(join(root, "src/routes/__root.tsx"), "utf8");
  assert.match(root_tsx, /theme-color/);
});
