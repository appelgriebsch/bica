import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, afterEach, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "rolldown";
import { setNavigator } from "./test-helpers.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".study-reporting-test-"));
const bundle = await build({
  input: "study-reporting-test-entry",
  cwd: root,
  write: false,
  platform: "node",
  resolve: { alias: { "@": join(root, "src") } },
  external: ["zustand", "zustand/middleware"],
  plugins: [
    {
      name: "study-reporting-test-entry",
      resolveId: (id) => (id === "study-reporting-test-entry" ? "\0entry" : null),
      load: (id) => (id === "\0entry" ? 'export { useProgress } from "@/lib/progress-store";' : null),
    },
  ],
  output: { format: "esm" },
});
const bundlePath = join(tmp, "progress.mjs");
writeFileSync(bundlePath, bundle.output[0].code);

const globals = ["window", "Notification", "PushManager", "navigator", "fetch", "localStorage"].map(
  (name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)],
);
let version = 0;
afterEach(() => {
  for (const [name, descriptor] of globals) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  }
});
after(() => rmSync(tmp, { recursive: true, force: true }));

function storage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
}

function setup(fetchImpl) {
  globalThis.window = globalThis;
  globalThis.Notification = { permission: "granted" };
  globalThis.PushManager = function PushManager() {};
  globalThis.localStorage = storage();
  globalThis.fetch = fetchImpl;
  const subscription = { endpoint: "https://fcm.googleapis.com/fcm/send/subscription/123" };
  setNavigator({
    serviceWorker: {
      ready: Promise.resolve({ pushManager: { getSubscription: async () => subscription } }),
    },
  });
}

async function loadProgress() {
  return import(`${pathToFileURL(bundlePath).href}?v=${++version}`);
}

async function waitFor(predicate) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  assert.fail("condition was not met");
}

test("#314: a new lastStudyDate reports study once with the shared endpoint hash", async () => {
  const requests = [];
  setup(async (url, options = {}) => {
    requests.push({ url, options });
    return Response.json({ ok: true });
  });
  const { useProgress } = await loadProgress();
  useProgress.getState().touchStudy(5);
  await waitFor(() => requests.length === 1);

  assert.equal(requests[0].url, "/api/push/studied");
  assert.equal(requests[0].options.method, "POST");
  const expectedHash = createHash("sha256")
    .update("https://fcm.googleapis.com/fcm/send/subscription/123")
    .digest("hex");
  assert.deepEqual(JSON.parse(requests[0].options.body), {
    endpointHash: expectedHash,
    studyDate: useProgress.getState().lastStudyDate,
  });
  assert.equal(useProgress.getState().xp, 5);
  assert.match(useProgress.getState().lastStudyDate, /^\d{4}-\d{2}-\d{2}$/);

  useProgress.getState().touchStudy(5);
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(requests.length, 1);
  assert.equal(useProgress.getState().xp, 10);
});

test("#314: a failed study report does not roll back local progress", async () => {
  const requests = [];
  setup(async (url, options = {}) => {
    requests.push({ url, options });
    return new Response("no", { status: 500 });
  });
  const { useProgress } = await loadProgress();
  useProgress.getState().touchStudy(7);
  await waitFor(() => requests.length === 1);
  assert.equal(useProgress.getState().xp, 7);
  assert.match(useProgress.getState().lastStudyDate, /^\d{4}-\d{2}-\d{2}$/);
});

test("#316 review: subsequent study activity retries a pending report", async () => {
  const requests = [];
  setup(async (url, options = {}) => {
    requests.push({ url, options });
    return requests.length === 1 ? new Response("no", { status: 500 }) : Response.json({ ok: true });
  });
  const { useProgress } = await loadProgress();
  useProgress.getState().touchStudy(7);
  await waitFor(() => requests.length === 1);
  const studyDate = useProgress.getState().lastStudyDate;

  useProgress.getState().touchStudy(1);
  await waitFor(() => requests.length === 2);
  assert.equal(useProgress.getState().xp, 8);
  assert.equal(JSON.parse(requests[1].options.body).studyDate, studyDate);

  useProgress.getState().touchStudy(1);
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(requests.length, 2);
});
