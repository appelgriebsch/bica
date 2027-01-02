/**
 * #33: no sign-in and no progress sync. Progress is device-only: the real
 * progress-store + record-progress (bundled with rolldown) against a fake
 * localStorage, with fetch rigged to fail so any network call shows. Plus the
 * repo-wide acceptance greps from the ticket.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "rolldown";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".no-auth-test-"));
const realFetch = globalThis.fetch;
after(() => {
  globalThis.fetch = realFetch;
  delete globalThis.localStorage;
  delete globalThis.window;
  rmSync(tmp, { recursive: true, force: true });
});

const bundle = await build({
  input: "entry",
  cwd: root,
  write: false,
  platform: "node",
  resolve: { alias: { "@": join(root, "src") } },
  external: ["zustand", "zustand/middleware"],
  plugins: [
    {
      name: "entry",
      resolveId: (id) => (id === "entry" ? "\0entry" : null),
      load: (id) =>
        id === "\0entry"
          ? `export { useProgress } from "@/lib/progress-store";
             export { persistCompletion } from "@/lib/record-progress";`
          : null,
    },
  ],
  output: { format: "esm" },
});
const file = join(tmp, "entry.mjs");
writeFileSync(file, bundle.output[0].code);

/** A browser-like synchronous localStorage backed by a Map. */
function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}
let n = 0;
/** A fresh module instance: what a page reload does. */
const load = () => import(`${pathToFileURL(file).href}?v=${++n}`);
const KEY = "bica.progress.v1";
const saved = (storage) => JSON.parse(storage.getItem(KEY)).state;

globalThis.window = globalThis;
globalThis.fetch = () => assert.fail("progress made a network call");

test("a guest lesson completion persists locally, with no server call, and survives a reload", async () => {
  const storage = (globalThis.localStorage = memoryStorage());
  const m = await load();
  assert.equal(m.useProgress.getState().hydrated, true);
  const xp = m.persistCompletion("a1-ola", 3, 4);
  assert.equal(xp, 14);
  assert.deepEqual(
    { ...saved(storage).completed["a1-ola"], completedAt: "t" },
    { quizScore: 3, quizTotal: 4, xp: 14, completedAt: "t" },
  );
  assert.equal(saved(storage).xp, 14);
  assert.equal(saved(storage).streak, 1);

  const again = await load(); // reload
  const s = again.useProgress.getState();
  assert.equal(s.completed["a1-ola"].quizScore, 3);
  assert.equal(s.xp, 14);
  assert.equal(s.streak, 1);
});

test("review, streak and floor persist locally too; nothing sync-related is stored", async () => {
  const storage = (globalThis.localStorage = memoryStorage());
  const m = await load();
  const st = () => m.useProgress.getState();
  st().gradeVocab("chat:ola", true);
  st().touchStudy(5);
  st().setFloor("B1");
  const after = (await load()).useProgress.getState();
  assert.equal(after.cards["chat:ola"].reps, 1);
  assert.equal(after.xp, 5);
  assert.equal(after.streak, 1);
  assert.equal(after.floor, "B1");
  assert.ok(after.floorUpdatedAt);
  const keys = Object.keys(saved(storage)).sort();
  assert.deepEqual(keys, [
    "cards",
    "completed",
    "floor",
    "floorUpdatedAt",
    "lastActive", // #333: last active content item, device-only
    "lastStudyDate",
    "onboarded", // #328: onboarding flag, device-only
    "persona", // #328: learner persona, device-only
    "savedWords", // #80 (ADR 0019): words saved from Conversas persist locally too
    "streak",
    "theme", // #329: theme preference, device-only
    "ttsEngine", // #385: voice engine preference, device-only
    "ttsEngineExplicit", // review: tracks whether the engine was an explicit choice
    "weeklyGoal", // #280 (ADR 0043): personal sessions-per-week goal, device-only
    "xp",
  ]);
  for (const gone of [
    "syncPending",
    "lastSyncedAt",
    "syncing",
    "syncError",
    "changes",
    "markSynced",
  ])
    assert.equal(gone in st(), false, gone);
});

test("getItem throws on load: hydrated stays false and hydrationFailed is set", async () => {
  const orig = console.error;
  const errors = [];
  console.error = (...a) => errors.push(a.join(" "));
  try {
    globalThis.localStorage = {
      getItem: () => {
        throw new Error("SecurityError: storage blocked");
      },
      setItem() {},
      removeItem() {},
    };
    const m = await load();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(m.useProgress.getState().hydrated, false);
    assert.equal(m.useProgress.getState().hydrationFailed, true);
    assert.ok(
      errors.some((e) => /hydration failed/.test(e)),
      errors.join("\n"),
    );
  } finally {
    console.error = orig;
  }
});

test("#432: a schema-invalid blob fails hydration and every progress write is refused", async () => {
  const raw = JSON.stringify({
    state: { ...snap(), completed: null },
    version: 0,
  });
  const storage = memoryStorage({ [KEY]: raw });
  globalThis.localStorage = storage;
  const m = await load();
  await new Promise((resolve) => setTimeout(resolve, 10));
  const state = m.useProgress.getState();
  assert.equal(state.hydrated, false);
  assert.equal(state.hydrationFailed, true);
  assert.equal(storage.getItem(KEY), raw);
  const before = JSON.stringify(state.snapshot());

  state.setFloor("C2");
  state.setWeeklyGoal(3);
  state.setTheme("dark");
  state.setTtsEngine("cloud");
  state.setOnboarded();
  state.setPersona("resident");
  state.setLastActive("lesson", "a1-ola");
  state.completeLesson("a1-ola", { quizScore: 4, quizTotal: 5, xp: 16 });
  state.gradeVocab("chat:ola", "knew");
  state.saveToPalabras("chat:ola");
  state.saveChatWord({ pt: "olá", en: "hello", level: "A1" });
  state.touchStudy(5);
  state.mergeRemote(snap({ xp: 50 }));

  assert.equal(JSON.stringify(m.useProgress.getState().snapshot()), before);
  assert.equal(storage.getItem(KEY), raw);
});

test("#432: malformed JSON keeps the raw blob when the failure state is recorded", async () => {
  const raw = "{not-json";
  const storage = memoryStorage({ [KEY]: raw });
  globalThis.localStorage = storage;
  const m = await load();
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(m.useProgress.getState().hydrated, false);
  assert.equal(m.useProgress.getState().hydrationFailed, true);
  assert.equal(storage.getItem(KEY), raw);
});

test("#432: progress routes share the SSR loading state and recovery screen", () => {
  const shell = readFileSync(join(root, "src/components/app-shell.tsx"), "utf8");
  assert.match(shell, /useStoreReady/);
  assert.match(shell, /ProgressRecovery/);
  assert.match(shell, /ready === "failed"/);
  const rootRoute = readFileSync(join(root, "src/routes/__root.tsx"), "utf8");
  assert.match(rootRoute, /ready === "failed"/);
  assert.match(rootRoute, /ProgressRecovery/);
  for (const file of ["index.tsx", "path.tsx", "practice.tsx", "review.tsx"]) {
    const source = readFileSync(join(root, "src/routes", file), "utf8");
    assert.match(source, /useStoreReady/, file);
    assert.match(source, /ProgressLoading/, file);
    assert.match(source, /ready === "loading"/, file);
  }
});

// mergeRemote stays for #34's import; these are the client rules the deleted
// d1-progress tests covered.
const T1 = "2026-10-01T10:00:00.000Z";
const T2 = "2026-10-02T10:00:00.000Z";
const snap = (o = {}) => ({
  completed: {},
  xp: 0,
  streak: 0,
  lastStudyDate: null,
  cards: {},
  floor: "A1",
  ...o,
});

test("mergeRemote: floor by recency, a tie keeps local, rank max only when undated", async () => {
  globalThis.localStorage = memoryStorage();
  const m = await load();
  const st = () => m.useProgress.getState();
  const floorOf = () => [st().floor, st().floorUpdatedAt];
  m.useProgress.setState({ floor: "B1", floorUpdatedAt: T1 });
  st().mergeRemote(snap({ floor: "C1", floorUpdatedAt: T1 }));
  assert.deepEqual(floorOf(), ["B1", T1]);
  m.useProgress.setState({ floor: "B2", floorUpdatedAt: T1 });
  st().mergeRemote(snap({ floor: "A2", floorUpdatedAt: T2 }));
  assert.deepEqual(floorOf(), ["A2", T2]);
  st().mergeRemote(snap({ floor: "B2", floorUpdatedAt: T1 }));
  assert.deepEqual(floorOf(), ["A2", T2]);
  m.useProgress.setState({ floor: "A2", floorUpdatedAt: null });
  st().mergeRemote(snap({ floor: "B1", floorUpdatedAt: null }));
  assert.deepEqual(floorOf(), ["B1", null]);
  st().mergeRemote(snap({ floor: "A1", floorUpdatedAt: T1 }));
  assert.deepEqual(floorOf(), ["A1", T1]);
  m.useProgress.setState({ floor: "C1", floorUpdatedAt: T1 });
  st().mergeRemote(snap({ floor: "A1", floorUpdatedAt: null }));
  assert.deepEqual(floorOf(), ["C1", T1]);
});

test("mergeRemote: cards never roll back, best lesson score wins, streak follows the later day", async () => {
  globalThis.localStorage = memoryStorage();
  const m = await load();
  const st = () => m.useProgress.getState();
  const card = (reps, due) => ({ interval: 1, ease: 2.5, due, reps, lapses: 0 });
  const row = (quizScore) => ({ quizScore, quizTotal: 4, xp: 8 + quizScore * 2, completedAt: T1 });
  m.useProgress.setState({
    cards: { a: card(3, "2026-10-05"), b: card(1, "2026-10-02") },
    completed: { l1: row(2), l2: row(4) },
    xp: 50,
    streak: 10,
    lastStudyDate: "2026-10-01",
  });
  st().mergeRemote(
    snap({
      cards: { a: card(2, "2026-10-09"), b: card(1, "2026-10-03") },
      completed: { l1: row(3), l2: row(1) },
      xp: 40,
      streak: 1,
      lastStudyDate: "2026-10-13",
    }),
  );
  assert.equal(st().cards.a.reps, 3); // more reps wins
  assert.equal(st().cards.b.due, "2026-10-03"); // equal reps: later due
  assert.equal(st().completed.l1.quizScore, 3);
  assert.equal(st().completed.l2.quizScore, 4);
  assert.equal(st().xp, 50);
  assert.deepEqual([st().streak, st().lastStudyDate], [1, "2026-10-13"]);
});

test("#33 acceptance: no auth leftovers in src, server, scripts, docs or .github (ADR note only)", () => {
  const r = spawnSync(
    "git",
    [
      "grep",
      "-nIiE",
      // The ticket's grep plus the M2 chrome patterns (ADR 0007);
      // [h]/[w]/[k]/[a]/[j]/[m]/[c] stop this file matching itself.
      "better-aut[h]|grok_previe[w]|auth[.]grok[.]me|GROK_AUT[H]|BETTER_AUT[H]|__gro[k]|grokPw[a]|extensions[.]j[s]|og[.]grok[.]m[e]|grok[.]co[m]",
      "--",
      "src",
      "server",
      "scripts",
      "docs",
      ".github",
      ":!scripts/tts.test.mjs",
    ],
    { cwd: root, encoding: "utf8" },
  );
  const hits = r.stdout.trim().split("\n").filter(Boolean);
  assert.ok(hits.length > 0, "the ADR history notes should mention what was removed");
  for (const h of hits) assert.match(h, /^docs\/adr\//, h);
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const lock = JSON.parse(
    readFileSync(join(root, "bun.lock"), "utf8").replace(/,(\s*[}\]])/g, "$1"),
  );
  const auth = "better-aut" + "h";
  assert.deepEqual(
    Object.keys(pkg.dependencies).filter((d) => /^better-aut[h]$/.test(d)),
    [],
  );
  assert.equal(
    Object.keys(lock.packages).some((k) => k === auth || k.endsWith("/" + auth)),
    false,
  );
});

test("#33: the auth and progress sync modules and routes are gone, and nothing imports them", () => {
  for (const f of [
    "src/lib/auth",
    "server/middleware/auth-popup.ts",
    "src/routes/api/auth/$.ts",
    "src/routes/login.tsx",
    "src/lib/progress-server.ts",
    "src/lib/progress-merge.ts",
    "src/lib/sync-progress.ts",
    "src/components/progress-sync.tsx",
    "src/lib/progress-hydration.ts",
    "src/lib/db.ts",
    "src/lib/db.local.ts",
  ])
    assert.equal(existsSync(join(root, f)), false, f);
  const r = spawnSync(
    "git",
    [
      "grep",
      "-nE",
      "@/lib/(auth|progress-server|progress-merge|sync-progress|progress-hydration|db)\\b|components/progress-sync|VITE_AUTH_ENABLED|useCurrentUser",
      "--",
      "src",
      "server",
      "vite.config.ts",
    ],
    { cwd: root, encoding: "utf8" },
  );
  assert.equal(r.stdout, "", r.stdout);
  const routes = readFileSync(join(root, "src/routeTree.gen.ts"), "utf8");
  assert.doesNotMatch(routes, /'\/login'|'\/api\/auth/);
  const vite = readFileSync(join(root, "vite.config.ts"), "utf8");
  assert.doesNotMatch(vite, /auth-popup|authPopupPlugin/);
});

test("#33: no Sign in UI: header, /me and the speak pages", () => {
  for (const f of [
    "src/components/app-shell.tsx",
    "src/routes/me.tsx",
    "src/routes/speak/index.tsx",
    "src/routes/speak/$id.tsx",
  ]) {
    const src = readFileSync(join(root, f), "utf8");
    assert.doesNotMatch(src, /Sign in|Sign out|\/login|signIn|signOut/, f);
  }
  const me = readFileSync(join(root, "src/routes/me.tsx"), "utf8");
  assert.doesNotMatch(me, /sync|account/i);
  assert.match(me, /StartLevelPicker/);
  assert.match(me, /DailyReminder/);
});
