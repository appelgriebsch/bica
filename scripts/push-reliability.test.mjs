import assert from "node:assert/strict";
import { createECDH, randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, afterEach, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "rolldown";
import { generateVAPIDKeys } from "web-push";
import { setNavigator } from "./test-helpers.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const VALID_P256DH = `B${"A".repeat(86)}`;
const VALID_AUTH = "abcdefghijklmnopqrstuv";
const VALID_HASH = "a".repeat(64);
const ENDPOINT = "https://fcm.googleapis.com/fcm/send/subscription/123";
const tmp = mkdtempSync(join(root, ".push-reliability-test-"));

const bundle = await build({
  input: "push-reliability-entry",
  cwd: root,
  write: false,
  platform: "node",
  resolve: { alias: { "@": join(root, "src") } },
  external: ["web-push"],
  plugins: [
    {
      name: "push-reliability-entry",
      resolveId: (id) => (id === "push-reliability-entry" ? "\0entry" : null),
      load: (id) =>
        id === "\0entry"
          ? `export * as store from "@/lib/push-store";
             export * as api from "@/lib/push-api";
             export * as cron from "@/lib/push-cron";
             export * as reminder from "@/lib/reminder";`
          : null,
    },
  ],
  output: { format: "esm" },
});
const bundlePath = join(tmp, "modules.mjs");
writeFileSync(bundlePath, bundle.output[0].code);
const modules = await import(pathToFileURL(bundlePath).href);
after(() => rmSync(tmp, { recursive: true, force: true }));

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

function insertRow(sqlite, id = VALID_HASH, lastSentDate = null) {
  sqlite
    .prepare(
      `INSERT INTO push_subscriptions
       (id, endpoint, p256dh, auth, reminder_utc, time_zone, enabled, last_sent_date)
       VALUES (?, ?, ?, ?, '07:30', 'UTC', 1, ?)`,
    )
    .run(id, `${ENDPOINT}/${id}`, VALID_P256DH, VALID_AUTH, lastSentDate);
}

const globals = ["window", "Notification", "PushManager", "navigator", "fetch", "localStorage"].map(
  (name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)],
);
afterEach(() => {
  for (const [name, descriptor] of globals) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  }
});

function browserWith(subscription, fetchImpl) {
  const values = new Map();
  globalThis.window = globalThis;
  globalThis.Notification = { permission: "granted" };
  globalThis.PushManager = function PushManager() {};
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  globalThis.fetch = fetchImpl;
  setNavigator({
    serviceWorker: {
      ready: Promise.resolve({
        pushManager: {
          getSubscription: async () => subscription,
          subscribe: async () => subscription,
        },
      }),
    },
  });
  return values;
}

function browserSubscription() {
  return {
    endpoint: ENDPOINT,
    keys: { p256dh: VALID_P256DH, auth: VALID_AUTH },
    toJSON() {
      return { endpoint: this.endpoint, keys: this.keys };
    },
  };
}

test("#435: a delayed yesterday study report cannot rewind last_sent_date", async () => {
  const { db, sqlite } = sqliteD1();
  try {
    insertRow(sqlite, VALID_HASH, "2026-12-20");
    const response = await modules.api.handlePushStudied(
      new Request("https://bica.test/api/push/studied", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ endpointHash: VALID_HASH, studyDate: "2026-12-19" }),
      }),
      { DB: db },
      new Date("2026-12-20T01:00:00Z"),
    );
    assert.equal(response.status, 200);
    assert.equal(
      sqlite.prepare("SELECT last_sent_date FROM push_subscriptions WHERE id = ?").get(VALID_HASH)
        .last_sent_date,
      "2026-12-20",
    );
  } finally {
    sqlite.close();
  }
});

test("#435: overlapping cron runs claim one row and send only once", async () => {
  const { db, sqlite } = sqliteD1();
  try {
    insertRow(sqlite);
    const attempted = [];
    const send = async (subscription) => {
      attempted.push(subscription.id);
      await new Promise((resolve) => setTimeout(resolve, 20));
    };
    const options = { batchSize: 10, concurrency: 1, timeoutMs: 100 };
    const now = new Date("2026-12-19T08:00:00Z");
    const results = await Promise.all([
      modules.cron.runPushCron({ DB: db }, now, send, options),
      modules.cron.runPushCron({ DB: db }, now, send, options),
    ]);
    assert.deepEqual(attempted, [VALID_HASH]);
    assert.equal(results.reduce((total, result) => total + result.sent, 0), 1);
  } finally {
    sqlite.close();
  }
});

test("#435: cron timeout aborts the in-flight sender", async () => {
  const { db, sqlite } = sqliteD1();
  try {
    insertRow(sqlite);
    let senderSignal;
    const result = await modules.cron.runPushCron(
      { DB: db },
      new Date("2026-12-19T08:00:00Z"),
      async (_subscription, _payload, signal) => {
        senderSignal = signal;
        await new Promise(() => {});
      },
      { batchSize: 10, concurrency: 1, timeoutMs: 10 },
    );
    assert.equal(result.failed, 1);
    assert.equal(result.errors.timeout, 1);
    assert.equal(senderSignal?.aborted, true);
  } finally {
    sqlite.close();
  }
});

test("#435: the Web Push fetch rejects when its signal aborts", async () => {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  const keys = generateVAPIDKeys();
  let fetchSignal;
  globalThis.fetch = async (_input, init = {}) => {
    fetchSignal = init.signal;
    return new Promise((_, reject) => {
      if (fetchSignal?.aborted) {
        reject(fetchSignal.reason);
        return;
      }
      fetchSignal?.addEventListener("abort", () => reject(fetchSignal.reason), { once: true });
    });
  };
  const sender = modules.cron.createWebPushSender({
    VAPID_PUBLIC_KEY: keys.publicKey,
    VAPID_PRIVATE_KEY: keys.privateKey,
  });
  const controller = new AbortController();
  const pending = sender(
    {
      id: VALID_HASH,
      endpoint: ENDPOINT,
      p256dh: ecdh.getPublicKey().toString("base64url"),
      auth: randomBytes(16).toString("base64url"),
      reminderUtc: "07:30",
      timeZone: "UTC",
      enabled: true,
      lastSentDate: null,
      occurrenceUtc: null,
    },
    { title: "Bica", body: "A bica is waiting." },
    controller.signal,
  );
  const rejection = assert.rejects(pending, /stop/);
  controller.abort(new Error("stop"));
  await rejection;
  assert.equal(fetchSignal?.aborted, true);
});

test("#435: one malformed row does not abort valid deliveries", async () => {
  const rows = [
    {
      id: "bad",
      endpoint: `${ENDPOINT}/bad`,
      p256dh: VALID_P256DH,
      auth: VALID_AUTH,
      reminder_utc: "07:30",
      time_zone: "UTC",
      enabled: 1,
      last_sent_date: null,
      occurrence_utc: "not-a-date",
    },
    {
      id: "good",
      endpoint: `${ENDPOINT}/good`,
      p256dh: VALID_P256DH,
      auth: VALID_AUTH,
      reminder_utc: "07:30",
      time_zone: "UTC",
      enabled: 1,
      last_sent_date: null,
      occurrence_utc: "2026-12-19 07:30",
    },
  ];
  const db = {
    prepare(_sql) {
      return {
        params: [],
        bind(...params) {
          this.params = params;
          return this;
        },
        async run() {
          return { meta: { changes: 1 } };
        },
        async all() {
          return { results: rows };
        },
      };
    },
  };
  const attempted = [];
  const result = await modules.cron.runPushCron(
    { DB: db },
    new Date("2026-12-19T08:00:00Z"),
    async (subscription) => attempted.push(subscription.id),
    { batchSize: 10, concurrency: 1, timeoutMs: 100 },
  );
  assert.deepEqual(attempted, ["good"]);
  assert.equal(result.sent, 1);
  assert.equal(result.failed, 1);
  assert.equal(result.errors.row, 1);
});

test("#435: a malformed full batch does not hide later valid pages", async () => {
  const row = (id, occurrenceUtc) => ({
    id,
    endpoint: `${ENDPOINT}/${id}`,
    p256dh: VALID_P256DH,
    auth: VALID_AUTH,
    reminder_utc: "07:30",
    time_zone: "UTC",
    enabled: 1,
    last_sent_date: null,
    occurrence_utc: occurrenceUtc,
  });
  const rows = [
    row("a-good", "2026-12-19 07:30"),
    row("z-bad", "not-a-date"),
    row("zz-bad-a", "not-a-date"),
    row("zz-bad-b", "not-a-date"),
    row("zzz-good", "2026-12-19 07:30"),
  ];
  const db = {
    prepare(_sql) {
      return {
        params: [],
        bind(...params) {
          this.params = params;
          return this;
        },
        async run() {
          return { meta: { changes: 1 } };
        },
        async all() {
          const cursor = this.params[3];
          const start = cursor ? rows.findIndex((row) => row.id === cursor) + 1 : 0;
          return { results: rows.slice(start, start + this.params[2]) };
        },
      };
    },
  };
  const attempted = [];
  const result = await modules.cron.runPushCron(
    { DB: db },
    new Date("2026-12-19T08:00:00Z"),
    async (subscription) => attempted.push(subscription.id),
    { batchSize: 2, concurrency: 1, timeoutMs: 100 },
  );
  assert.deepEqual(attempted, ["a-good", "zzz-good"]);
  assert.equal(result.sent, 2);
  assert.equal(result.failed, 3);
  assert.equal(result.errors.row, 3);
});

test("#435: the scheduled plugin contains a final structured-error barrier", () => {
  const plugin = read("server/plugins/push-cron.ts");
  assert.match(plugin, /try\s*\{/);
  assert.match(plugin, /catch\s*\{/);
  assert.match(plugin, /formatPushCronLog/);
  assert.match(read("wrangler.toml"), /limits\s*=\s*\{[^}]*subrequests\s*=\s*1000/s);
});

test("#435: onboarding enables the reminder after permission and subscription", async () => {
  const requests = [];
  const values = browserWith(browserSubscription(), async (url, options = {}) => {
    requests.push({ url, options });
    if (url === "/api/push/config") return Response.json({ publicKey: "AQIDBA" });
    return Response.json({ ok: true, endpointHash: VALID_HASH });
  });
  const enabled = await modules.reminder.enableOnboardingReminder(
    "09:15",
    true,
    new Date("2026-12-19T12:00:00Z"),
  );
  assert.equal(enabled, true);
  const prefs = JSON.parse(values.get("bica.reminder.v1"));
  assert.equal(prefs.enabled, true);
  assert.equal(prefs.time, "09:15");
  assert.equal(requests.at(-1).url, "/api/push/subscribe");
});

test("#435: onboarding saves the time but leaves the nudge off when permission is denied", async () => {
  const requests = [];
  const values = browserWith(browserSubscription(), async (url, options = {}) => {
    requests.push({ url, options });
    return Response.json({ ok: true });
  });
  globalThis.Notification.permission = "denied";
  const enabled = await modules.reminder.enableOnboardingReminder(
    "09:15",
    true,
    new Date("2026-12-19T12:00:00Z"),
  );
  assert.equal(enabled, false);
  const prefs = JSON.parse(values.get("bica.reminder.v1"));
  assert.equal(prefs.enabled, false);
  assert.equal(prefs.time, "09:15");
  assert.equal(requests.length, 0);
  assert.match(read("src/routes/onboarding.tsx"), /enableOnboardingReminder/);
  assert.match(read("src/routes/onboarding.tsx"), /nudge stays off until You/);
});
