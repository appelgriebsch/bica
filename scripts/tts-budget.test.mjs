import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "rolldown";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".tts-budget-test-"));
after(() => rmSync(tmp, { recursive: true, force: true }));

const bundle = await build({
  input: "tts-budget-test-entry",
  cwd: root,
  write: false,
  platform: "node",
  resolve: { alias: { "@": join(root, "src") } },
  external: ["zod"],
  plugins: [
    {
      name: "tts-budget-test-entry",
      resolveId: (id) => (id === "tts-budget-test-entry" ? "\0tts-budget-test-entry" : null),
      load: (id) =>
        id === "\0tts-budget-test-entry"
          ? `export * as limit from "@/lib/chat-limit";
             export * as budget from "@/lib/chat-budget.mjs";`
          : null,
    },
  ],
  output: { format: "esm" },
});
const file = join(tmp, "entry.mjs");
writeFileSync(file, bundle.output[0].code);
const { limit, budget } = await import(pathToFileURL(file).href);

const T0 = Date.UTC(2026, 11, 29, 12, 0, 0);
const MIDNIGHT = Date.UTC(2026, 11, 30);
const daily = { global: 5, perIp: 2 };

test("TTS budget: chat and TTS counters use isolated prefixes", async () => {
  const storage = budget.memoryStorage();
  assert.deepEqual(await budget.takeBudget(storage, "a", T0, daily), { ok: true });
  assert.deepEqual(await budget.takeBudget(storage, "a", T0, daily, "tts:"), { ok: true });
  assert.equal(await storage.get("chat:global"), 1);
  assert.equal(await storage.get("chat:ip:a"), 1);
  assert.equal(await storage.get("tts:global"), 1);
  assert.equal(await storage.get("tts:ip:a"), 1);

  const one = { global: 10, perIp: 1 };
  assert.equal((await budget.takeBudget(storage, "a", T0, one)).scope, "ip_day");
  assert.equal((await budget.takeBudget(storage, "a", T0, one, "tts:")).scope, "ip_day");
  assert.equal(await storage.get("chat:global"), 1);
  assert.equal(await storage.get("tts:global"), 1);
});

test("TTS budget: a global cap in one engine does not consume the other engine", async () => {
  const storage = budget.memoryStorage();
  const one = { global: 1, perIp: 10 };
  assert.deepEqual(await budget.takeBudget(storage, "chat-ip", T0, one), { ok: true });
  assert.deepEqual(await budget.takeBudget(storage, "tts-ip", T0, one, "tts:"), { ok: true });
  assert.equal((await budget.takeBudget(storage, "tts-ip-2", T0, one, "tts:")).scope, "global_day");
  assert.equal((await budget.takeBudget(storage, "chat-ip-2", T0, one)).scope, "global_day");
  assert.equal(await storage.get("chat:global"), 1);
  assert.equal(await storage.get("tts:global"), 1);
});

test("TTS budget: UTC rollover clears only the prefix being taken", async () => {
  const storage = budget.memoryStorage();
  await budget.takeBudget(storage, "a", T0, daily);
  await budget.takeBudget(storage, "a", T0, daily, "tts:");
  assert.deepEqual(await budget.takeBudget(storage, "a", MIDNIGHT, daily, "tts:"), { ok: true });
  assert.equal(await storage.get("chat:global"), 1);
  assert.equal(await storage.get("tts:global"), 1);
  assert.deepEqual(await budget.takeBudget(storage, "a", MIDNIGHT, daily), { ok: true });
  assert.equal(await storage.get("chat:global"), 1);
  assert.equal(await storage.get("tts:global"), 1);
  assert.equal(await storage.get("chat:day"), MIDNIGHT);
  assert.equal(await storage.get("tts:day"), MIDNIGHT);
});

test("TTS budget: the first prefixed chat take preserves legacy daily counters", async () => {
  const storage = budget.memoryStorage();
  const day = budget.dayStart(T0);
  await storage.put("day", day);
  await storage.put("global", 1);
  await storage.put("ip:a", 1);
  const limits = { global: 2, perIp: 1 };
  assert.equal((await budget.takeBudget(storage, "a", T0, limits)).scope, "ip_day");
  assert.equal(await storage.get("chat:global"), 1);
  assert.equal(await storage.get("chat:ip:a"), 1);
  assert.equal(await storage.get("chat:ip:b"), undefined);
  assert.deepEqual(await budget.takeBudget(storage, "b", T0, limits), { ok: true });
  assert.equal(await storage.get("chat:ip:b"), 1);
  assert.equal((await budget.takeBudget(storage, "c", T0, limits)).scope, "global_day");
});

test("TTS limits: defaults, environment overrides, and invalid values", () => {
  assert.deepEqual(limit.ttsLimitsFromEnv({}), {
    perMinute: 30,
    dailyGlobal: 10_000,
    dailyPerIp: 200,
  });
  assert.deepEqual(
    limit.ttsLimitsFromEnv({ TTS_DAILY_GLOBAL: "50", TTS_DAILY_PER_IP: "4" }),
    { perMinute: 30, dailyGlobal: 50, dailyPerIp: 4 },
  );
  assert.deepEqual(
    limit.ttsLimitsFromEnv({ TTS_DAILY_GLOBAL: "0", TTS_DAILY_PER_IP: "no" }),
    limit.DEFAULT_TTS_LIMITS,
  );
});

test("TTS burst: 30 requests per minute use a limiter separate from chat", async () => {
  const tts = limit.ttsLimiter({});
  const chat = limit.chatLimiter({});
  const key = "203.0.113.40";
  for (let index = 0; index < 30; index += 1) {
    assert.equal(await tts.burst(key, T0 + index), true);
  }
  assert.equal(await tts.burst(key, T0 + 30), false);
  assert.equal(await chat.burst(key, T0), true);
  assert.equal(await tts.burst(key, T0 + 60_000), true);
});

test("TTS check: burst refusal skips the daily budget and daily refusal uses tts: prefix", async () => {
  const never = async () => assert.fail("daily budget reached after burst refusal");
  assert.deepEqual(
    await limit.checkTtsLimit("a", T0, {
      burst: async () => false,
      budget: never,
      limits: limit.DEFAULT_TTS_LIMITS,
    }),
    { ok: false, retryAfter: 60, scope: "burst" },
  );
  const calls = [];
  const verdict = await limit.checkTtsLimit("a", T0, {
    burst: async () => true,
    budget: async (...args) => (calls.push(args), { ok: false, scope: "ip_day", retryAfter: 42 }),
    limits: { perMinute: 30, dailyGlobal: 10, dailyPerIp: 2 },
  });
  assert.deepEqual(verdict, { ok: false, retryAfter: 42, scope: "ip_day" });
  assert.deepEqual(calls, [["a", T0, { global: 10, perIp: 2 }, "tts:"]]);
});
