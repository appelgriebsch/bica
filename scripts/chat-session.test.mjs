import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "rolldown";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".chat-session-test-"));
const bundle = await build({
  input: "chat-session-test-entry",
  cwd: root,
  write: false,
  platform: "node",
  resolve: { alias: { "@": join(root, "src") } },
  external: ["zod"],
  transform: {
    define: { "import.meta.env.DEV": "false", "import.meta.env.TURNSTILE_SITE_KEY": '""' },
  },
  plugins: [
    {
      name: "chat-session-test-entry",
      resolveId: (id) => (id === "chat-session-test-entry" ? "\0entry" : null),
      load: (id) =>
        id === "\0entry"
          ? `export * from "@/lib/chat-limit";
             export * from "@/lib/chat-core";
             export * from "@/lib/chat-gate";
             export * from "@/lib/chat-budget.mjs";`
          : null,
    },
    {
      name: "no-glob",
      transform: (code) =>
        code.includes("import.meta.glob")
          ? code.replace(/import\.meta\.glob\(/, "((..._) => ({}))(")
          : null,
    },
  ],
  output: { format: "esm" },
});
const file = join(tmp, "entry.mjs");
writeFileSync(file, bundle.output[0].code);
const m = await import(pathToFileURL(file).href);
after(() => {
  delete globalThis.__env__;
  rmSync(tmp, { recursive: true, force: true });
});

const T0 = Date.UTC(2026, 11, 19, 12, 0, 0);
const IP = "203.0.113.50";
const HOST = "staging-bica.appelgriebsch.workers.dev";
const SESSION = "test-session-secret-0123456789abcdef";
const ENV = {
  MISTRAL_API_KEY: "sk-test",
  TURNSTILE_SECRET_KEY: m.TURNSTILE_TEST_KEYS.secretAlwaysPasses,
  CHAT_SESSION_SECRET: SESSION,
  TURNSTILE_HOSTNAMES: HOST,
};
const MISTRAL = "https://api.mistral.ai/v1/chat/completions";
const firstData = { scenarioId: "pastelaria", messages: [{ role: "user", content: "Olá" }] };
const secondData = {
  scenarioId: "pastelaria",
  messages: [
    { role: "user", content: "Olá" },
    { role: "assistant", content: "Olá!" },
    { role: "user", content: "Um café" },
  ],
};

function localBudget() {
  const Local = m.makeChatBudget(
    class {
      ctx = { storage: m.memoryStorage() };
    },
  );
  return new Local();
}

function bindings(budget, rate = () => true) {
  return {
    CHAT_SESSION: { idFromName: (name) => name, get: () => budget },
    CHAT_RATE: { limit: async () => ({ success: rate() }) },
    CHAT_BUDGET: {
      idFromName: (name) => name,
      get: () => ({ take: async () => ({ ok: true }) }),
    },
  };
}

function installation(budget, rate = () => true) {
  const calls = [];
  globalThis.__env__ = bindings(budget, rate);
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (String(url) === m.SITEVERIFY_URL) {
      return Response.json({ success: true, action: "chat", hostname: HOST });
    }
    if (String(url) === MISTRAL) {
      return Response.json({ choices: [{ message: { content: "Olá!" } }] });
    }
    return assert.fail(`unexpected fetch ${url}`);
  };
  return calls;
}

async function request(data, cookie, token) {
  const out = { status: 200, cookie: undefined };
  out.result = await m.sendChatHandler(
    { ...data, ...(token ? { turnstileToken: token } : {}) },
    {
      ip: IP,
      cookie,
      setCookie: (value) => (out.cookie = value),
      setStatus: (status) => (out.status = status),
    },
    T0,
    ENV,
  );
  return out;
}

test("#434: replayed cookies and scene changes require a fresh Turnstile token", async () => {
  const budget = localBudget();
  const calls = installation(budget);
  try {
    const first = await request(firstData, undefined, "token");
    assert.equal(first.status, 200);
    const second = await request(secondData, first.cookie);
    assert.equal(second.status, 200);
    assert.equal((await m.readSession(SESSION, second.cookie, T0, IP)).n, 2);
    assert.equal(calls.filter((url) => url === m.SITEVERIFY_URL).length, 1);

    const replay = await request(secondData, first.cookie);
    assert.equal(replay.status, 403);
    assert.equal(replay.cookie, undefined);
    const sceneChange = await request({ ...secondData, scenarioId: "planos" }, second.cookie);
    assert.equal(sceneChange.status, 403);
    assert.equal(calls.filter((url) => url === MISTRAL).length, 2);
  } finally {
    delete globalThis.__env__;
  }
});

test("#434: parallel requests with one cookie have only one winner", async () => {
  const budget = localBudget();
  const calls = installation(budget);
  try {
    const first = await request(firstData, undefined, "token");
    const results = await Promise.all([
      request(secondData, first.cookie),
      request(secondData, first.cookie),
    ]);
    assert.deepEqual(results.map((result) => result.status).sort(), [200, 403]);
    assert.equal(results.filter((result) => result.cookie).length, 1);
    assert.equal(calls.filter((url) => url === MISTRAL).length, 2);
  } finally {
    delete globalThis.__env__;
  }
});

test("#434: a limiter refusal does not spend the server-side session turn", async () => {
  const budget = localBudget();
  let allow = true;
  installation(budget, () => allow);
  try {
    const first = await request(firstData, undefined, "token");
    allow = false;
    const refused = await request(secondData, first.cookie);
    assert.equal(refused.status, 429);
    assert.equal(refused.cookie, undefined);
    allow = true;
    const retry = await request(secondData, first.cookie);
    assert.equal(retry.status, 200);
    assert.equal((await m.readSession(SESSION, retry.cookie, T0, IP)).n, 2);
  } finally {
    delete globalThis.__env__;
  }
});

test("#434: ChatBudget atomically compares session counts and cleans expired state", async () => {
  const budget = localBudget();
  const storage = budget.ctx.storage;
  const key = "session:test";
  const initial = { exp: T0 + 30 * 60_000, n: 1, nonce: "testnonce123", scenarioId: "pastelaria" };
  await budget.resetSession(key, initial, T0);
  const attempts = await Promise.all(
    Array.from({ length: 12 }, () =>
      budget.takeSession(key, initial, { ...initial, n: 2 }, T0),
    ),
  );
  assert.equal(attempts.filter(Boolean).length, 1);
  assert.equal((await budget.getSession(key, T0)).n, 2);
  assert.equal(await budget.takeSession(key, initial, { ...initial, n: 2 }, T0), false);

  await storage.put("session:expired", { ...initial, exp: T0 - 1 });
  await budget.resetSession("session:active", initial, T0 + 60_001);
  assert.equal(await storage.get("session:expired"), undefined);
  assert.ok(await storage.get("session:active"));
});

test("#434: deployed chat fails closed without the session binding", () => {
  assert.throws(() => m.chatSessionStore({ BICA_STAGE: "production" }), /chat_session_unavailable/);
});

test("the local Worker config binds the authoritative session namespace", () => {
  const local = readFileSync(join(root, "wrangler.local.toml"), "utf8");
  assert.match(local, /\[\[durable_objects\.bindings\]\]\nname = "CHAT_SESSION"\nclass_name = "ChatBudget"/);
});
