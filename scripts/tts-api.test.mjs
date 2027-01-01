import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "rolldown";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".tts-api-test-"));
after(() => rmSync(tmp, { recursive: true, force: true }));

const bundle = await build({
  input: "tts-api-test-entry",
  cwd: root,
  write: false,
  platform: "node",
  resolve: { alias: { "@": join(root, "src") } },
  external: ["zod"],
  plugins: [
    {
      name: "tts-api-test-entry",
      resolveId: (id) => (id === "tts-api-test-entry" ? "\0tts-api-test-entry" : null),
      load: (id) =>
        id === "\0tts-api-test-entry"
          ? `export * as api from "@/lib/tts-api";
             export * as budget from "@/lib/chat-budget.mjs";`
          : null,
    },
  ],
  output: { format: "esm" },
});
const file = join(tmp, "entry.mjs");
writeFileSync(file, bundle.output[0].code);
const { api, budget } = await import(pathToFileURL(file).href);

const T0 = Date.UTC(2026, 11, 29, 12, 0, 0);
const keyEnv = { MISTRAL_API_KEY: "test-key" };

function request(body, headers = {}) {
  return new Request("https://bica.test/api/tts", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function audioResponse(audioData = "AQIDBA==") {
  return Response.json({ audio_data: audioData });
}

test("TTS endpoint: returns Mistral audio as audio/mpeg with the planned request", async () => {
  const calls = [];
  const response = await api.handleTtsRequest(request({ text: "  Bom dia  " }), keyEnv, {
    now: T0,
    fetch: async (url, init) => {
      calls.push({ url: String(url), init });
      return audioResponse();
    },
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "audio/mpeg");
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), new Uint8Array([1, 2, 3, 4]));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.mistral.ai/v1/audio/speech");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.headers.Authorization, "Bearer test-key");
  assert.equal(calls[0].init.headers["Content-Type"], "application/json");
  assert.deepEqual(JSON.parse(calls[0].init.body), {
    model: "voxtral-mini-tts-3-1",
    input: "Bom dia",
    voice_id: "voice_480",
    response_format: "mp3",
  });
  assert.ok(calls[0].init.signal instanceof AbortSignal);
});

test("TTS endpoint: fails closed when MISTRAL_API_KEY is absent", async () => {
  const response = await api.handleTtsRequest(request({ text: "Bom dia" }), {}, {
    now: T0,
    fetch: async () => assert.fail("Mistral must not be called without a key"),
  });
  assert.equal(response.status, 503);
});

test("TTS endpoint: rejects empty, whitespace-only, over-long, and malformed input", async () => {
  for (const body of [
    { text: "" },
    { text: "   " },
    { text: "x".repeat(501) },
    { text: 42 },
    "{not json",
  ]) {
    const response = await api.handleTtsRequest(request(body), keyEnv, {
      now: T0,
      fetch: async () => assert.fail("Mistral must not be called for invalid input"),
    });
    assert.equal(response.status, 400, JSON.stringify(body));
  }
});

test("#433: TTS rejects text/plain with 415 before spending a limit or calling Mistral", async () => {
  let burstCalls = 0;
  let upstreamCalls = 0;
  const response = await api.handleTtsRequest(
    request({ text: "Bom dia" }, { "content-type": "text/plain" }),
    keyEnv,
    {
      now: T0,
      limiter: {
        burst: async () => {
          burstCalls += 1;
          return true;
        },
        budget: async () => ({ ok: true }),
        limits: { perMinute: 30, dailyGlobal: 100, dailyPerIp: 10 },
      },
      fetch: async () => {
        upstreamCalls += 1;
        return audioResponse();
      },
    },
  );
  assert.equal(response.status, 415);
  assert.equal(burstCalls, 0);
  assert.equal(upstreamCalls, 0);
});

test("TTS endpoint: rejects oversized declared and chunked bodies before upstream", async () => {
  const payload = JSON.stringify({ text: "Bom dia", padding: "x".repeat(20_000) });
  const chunked = new Request("https://bica.test/api/tts", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(payload));
        controller.close();
      },
    }),
    duplex: "half",
  });
  for (const incoming of [request(payload), chunked]) {
    let calls = 0;
    const response = await api.handleTtsRequest(incoming, keyEnv, {
      now: T0,
      fetch: async () => (calls += 1, audioResponse()),
    });
    assert.equal(response.status, 400);
    assert.equal(calls, 0);
  }
});

test("TTS endpoint: maps upstream and malformed upstream responses to 502", async () => {
  for (const upstream of [
    async () => new Response("no", { status: 500 }),
    async () => new Response("not json", { status: 200 }),
    async () => Response.json({ audio_data: 42 }),
    async () => {
      throw new Error("network");
    },
  ]) {
    const response = await api.handleTtsRequest(request({ text: "Bom dia" }), keyEnv, {
      now: T0,
      fetch: upstream,
    });
    assert.equal(response.status, 502);
  }
});

test("TTS route: exposes POST and rejects other methods", () => {
  const route = readFileSync(join(root, "src/routes/api/tts.ts"), "utf8");
  assert.match(route, /createFileRoute\("\/api\/tts"\)/);
  assert.match(route, /POST:.*handleTtsRequest/);
  assert.match(route, /ANY:.*methodNotAllowed\("POST"\)/);
});

function isolatedBudget() {
  const storage = budget.memoryStorage();
  const Budget = budget.makeChatBudget(
    class {
      constructor(ctx) {
        this.ctx = ctx;
      }
    },
  );
  const instance = new Budget({ storage });
  return {
    storage,
    namespace: {
      idFromName: () => "global",
      get: () => instance,
    },
  };
}

test("TTS endpoint: per-IP daily cap returns 429 with retry-after and no upstream call", async () => {
  const { storage, namespace } = isolatedBudget();
  const calls = [];
  const env = {
    ...keyEnv,
    TTS_DAILY_GLOBAL: "100",
    TTS_DAILY_PER_IP: "1",
    CHAT_BUDGET: namespace,
  };
  const options = {
    now: T0,
    fetch: async () => (calls.push("upstream"), audioResponse()),
  };
  const first = await api.handleTtsRequest(
    request({ text: "Bom dia" }, { "cf-connecting-ip": "203.0.113.50" }),
    env,
    options,
  );
  const second = await api.handleTtsRequest(
    request({ text: "Boa noite" }, { "cf-connecting-ip": "203.0.113.50" }),
    env,
    options,
  );
  assert.equal(first.status, 200);
  assert.equal(second.status, 429);
  assert.ok(Number(second.headers.get("retry-after")) > 0);
  assert.equal((await second.json()).scope, "ip_day");
  assert.equal(calls.length, 1);
  assert.equal(await storage.get("tts:global"), 1);
  assert.equal(await storage.get("chat:global"), undefined);
});

test("TTS endpoint: global daily cap returns 429 for another IP", async () => {
  const { namespace } = isolatedBudget();
  const calls = [];
  const env = {
    ...keyEnv,
    TTS_DAILY_GLOBAL: "1",
    TTS_DAILY_PER_IP: "200",
    CHAT_BUDGET: namespace,
  };
  const options = {
    now: T0,
    fetch: async () => (calls.push("upstream"), audioResponse()),
  };
  const first = await api.handleTtsRequest(
    request({ text: "Bom dia" }, { "cf-connecting-ip": "203.0.113.51" }),
    env,
    options,
  );
  const second = await api.handleTtsRequest(
    request({ text: "Boa noite" }, { "cf-connecting-ip": "203.0.113.52" }),
    env,
    options,
  );
  assert.equal(first.status, 200);
  assert.equal(second.status, 429);
  assert.equal((await second.json()).scope, "global_day");
  assert.equal(calls.length, 1);
});

test("TTS endpoint: the 31st request in one minute is burst-limited", async () => {
  const { namespace } = isolatedBudget();
  const calls = [];
  const env = { ...keyEnv, CHAT_BUDGET: namespace };
  const options = {
    now: T0,
    fetch: async () => (calls.push("upstream"), audioResponse()),
  };
  let last;
  for (let index = 0; index < 31; index += 1) {
    last = await api.handleTtsRequest(
      request({ text: `Olá ${index}` }, { "cf-connecting-ip": "203.0.113.53" }),
      env,
      options,
    );
  }
  assert.equal(last.status, 429);
  assert.equal((await last.json()).scope, "burst");
  assert.equal(last.headers.get("retry-after"), "60");
  assert.equal(calls.length, 30);
});
