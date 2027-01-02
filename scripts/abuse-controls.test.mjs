import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "rolldown";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const tmp = mkdtempSync(join(root, ".abuse-controls-test-"));
const bundle = await build({
  input: "abuse-controls-test-entry",
  cwd: root,
  write: false,
  platform: "node",
  resolve: { alias: { "@": join(root, "src") } },
  external: ["zod", "web-push"],
  plugins: [
    {
      name: "abuse-controls-test-entry",
      resolveId: (id) => (id === "abuse-controls-test-entry" ? "\0entry" : null),
      load: (id) =>
        id === "\0entry"
          ? `export * as api from "@/lib/push-api";
             export * as store from "@/lib/push-store";
             export * as cron from "@/lib/push-cron";
             export * as limit from "@/lib/chat-limit";`
          : null,
    },
  ],
  output: { format: "esm" },
});
const file = join(tmp, "entry.mjs");
writeFileSync(file, bundle.output[0].code);
const modules = await import(pathToFileURL(file).href);
after(() => {
  delete globalThis.__env__;
  rmSync(tmp, { recursive: true, force: true });
});

const VALID_P256DH = `B${"A".repeat(86)}`;
const VALID_AUTH = "abcdefghijklmnopqrstuv";
const VALID_HASH = "a".repeat(64);
const ENDPOINT = "https://fcm.googleapis.com/fcm/send/subscription/123";

function fakeD1(rows = []) {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      return {
        params: [],
        bind(...params) {
          this.params = params;
          return this;
        },
        async run() {
          calls.push({ sql, params: this.params, method: "run" });
          return { meta: { changes: 1 } };
        },
        async all() {
          calls.push({ sql, params: this.params, method: "all" });
          return { results: rows };
        },
      };
    },
  };
}

function subscribeRequest(endpoint, ip) {
  return new Request("https://bica.test/api/push/subscribe", {
    method: "POST",
    headers: { "content-type": "application/json", "cf-connecting-ip": ip },
    body: JSON.stringify({
      endpoint,
      keys: { p256dh: VALID_P256DH, auth: VALID_AUTH },
      reminderUtc: "08:00",
      timeZone: "UTC",
    }),
  });
}

function sqliteD1() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(read("migrations/0005-push-subscriptions.sql"));
  sqlite.exec(read("migrations/0006-push-time-zone.sql"));
  const db = {
    prepare(sql) {
      return {
        params: [],
        bind(...params) {
          this.params = params;
          return this;
        },
        async run() {
          const result = sqlite.prepare(sql).run(...this.params);
          return { meta: { changes: Number(result.changes) } };
        },
        async all() {
          return { results: sqlite.prepare(sql).all(...this.params) };
        },
      };
    },
  };
  return { db, sqlite };
}

test("#434: anonymous subscribe has a per-IP daily creation cap", async () => {
  const db = fakeD1();
  const env = { DB: db, CHAT_RATE: { limit: async () => ({ success: true }) } };
  const ip = "198.51.100.60";
  const statuses = [];
  for (let index = 0; index < 21; index += 1) {
    const response = await modules.api.handlePushSubscribe(
      subscribeRequest(`https://fcm.googleapis.com/fcm/send/daily-${index}`, ip),
      env,
      Date.UTC(2026, 11, 19, 12, 0, 0) + index,
    );
    statuses.push(response.status);
  }
  assert.deepEqual(statuses.slice(0, 20), Array(20).fill(200));
  assert.equal(statuses[20], 429);
});

test("#434: study reports use the push rate-limit binding before database work", async () => {
  const db = fakeD1([
    {
      id: VALID_HASH,
      endpoint: ENDPOINT,
      p256dh: VALID_P256DH,
      auth: VALID_AUTH,
      reminder_utc: "07:30",
      time_zone: "UTC",
      enabled: 1,
      last_sent_date: null,
    },
  ]);
  const keys = [];
  const response = await modules.api.handlePushStudied(
    new Request("https://bica.test/api/push/studied", {
      method: "POST",
      headers: { "content-type": "application/json", "cf-connecting-ip": "203.0.113.61" },
      body: JSON.stringify({ endpointHash: VALID_HASH, studyDate: "2026-12-20" }),
    }),
    {
      DB: db,
      PUSH_RATE: {
        limit: async ({ key }) => {
          keys.push(key);
          return { success: false };
        },
      },
    },
    new Date("2026-12-20T01:00:00Z"),
  );
  assert.equal(response.status, 429);
  assert.deepEqual(keys, ["push:studied:203.0.113.61"]);
  assert.equal(db.calls.length, 0);
});

test("#434: cron deletes expired unused rows before selecting deliveries", async () => {
  const { db, sqlite } = sqliteD1();
  try {
    const insert = sqlite.prepare(
      `INSERT INTO push_subscriptions
       (id, endpoint, p256dh, auth, reminder_utc, time_zone, enabled, last_sent_date, created_at)
       VALUES (?, ?, ?, ?, '07:30', 'UTC', 1, NULL, ?)`,
    );
    insert.run("old", `${ENDPOINT}/old`, VALID_P256DH, VALID_AUTH, "2026-01-01 00:00:00");
    insert.run(
      "recent",
      `${ENDPOINT}/recent`,
      VALID_P256DH,
      VALID_AUTH,
      "2026-12-19 00:00:00",
    );
    const attempted = [];
    const result = await modules.cron.runPushCron(
      { DB: db },
      new Date("2026-12-20T08:00:00Z"),
      async (subscription) => attempted.push(subscription.id),
      { batchSize: 10, concurrency: 1, timeoutMs: 100 },
    );
    assert.deepEqual(attempted, ["recent"]);
    assert.equal(result.sent, 1);
    assert.equal(result.deleted, 1);
    assert.equal(
      sqlite.prepare("SELECT COUNT(*) AS count FROM push_subscriptions WHERE id = 'old'").get()
        .count,
      0,
    );
  } finally {
    sqlite.close();
  }
});

test("#434: TTS burst uses its Cloudflare Rate Limiting binding", async () => {
  const keys = [];
  globalThis.__env__ = {
    TTS_RATE: {
      limit: async ({ key }) => {
        keys.push(key);
        return { success: false };
      },
    },
  };
  try {
    const limiter = modules.limit.ttsLimiter({});
    assert.equal(await limiter.burst("203.0.113.62", Date.UTC(2026, 11, 19)), false);
    assert.deepEqual(keys, ["tts:burst:203.0.113.62"]);
  } finally {
    delete globalThis.__env__;
  }
});

test("#434: production and preview bind session, TTS and push rate limiters", () => {
  const toml = read("wrangler.toml");
  assert.ok([...toml.matchAll(/name = "CHAT_SESSION"/g)].length >= 3);
  assert.ok([...toml.matchAll(/name = "TTS_RATE"/g)].length >= 2);
  assert.ok([...toml.matchAll(/name = "PUSH_RATE"/g)].length >= 2);
});
