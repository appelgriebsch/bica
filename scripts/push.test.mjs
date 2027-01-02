import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "rolldown";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const VALID_P256DH = `B${"A".repeat(86)}`;
const VALID_AUTH = "abcdefghijklmnopqrstuv";
const VALID_HASH = "a".repeat(64);

test("#312: migration creates only the anonymous push subscription table", () => {
  const sql =
    read("migrations/0005-push-subscriptions.sql") + read("migrations/0006-push-time-zone.sql");
  assert.match(sql, /CREATE TABLE IF NOT EXISTS push_subscriptions/i);
  for (const column of [
    "id",
    "endpoint",
    "p256dh",
    "auth",
    "reminder_utc",
    "time_zone",
    "enabled",
    "last_sent_date",
    "created_at",
  ]) {
    assert.match(sql, new RegExp(`\\b${column}\\b`, "i"), column);
  }
  assert.match(sql, /PRIMARY KEY\s*\(\s*id\s*\)/i);
  assert.doesNotMatch(sql, /user_id|progress|lesson|account/i);
});

test("#312/#398: local, production and the staging Preview bind D1; only production and local have cron", () => {
  const wrangler = read("wrangler.toml");
  const local = read("wrangler.local.toml");
  const top = wrangler.slice(0, wrangler.indexOf("[env.production]"));
  assert.doesNotMatch(top, /\[\[d1_databases\]\]|^\[triggers\]$/m);
  assert.match(local, /\[\[d1_databases\]\]\nbinding = "DB"\ndatabase_name = "bica-push-local"\ndatabase_id = "local"\nmigrations_dir = "migrations"/);
  assert.doesNotMatch(wrangler, /\[\[env\.staging\.d1_databases\]\]/);
  assert.match(wrangler, /\[\[env\.production\.previews\.d1_databases\]\]\nbinding = "DB"\ndatabase_name = "bica-push-staging"\ndatabase_id = "\$\{BICA_STAGING_PUSH_D1_ID\}"\nmigrations_dir = "migrations"/);
  assert.match(wrangler, /\[\[env\.production\.d1_databases\]\]\nbinding = "DB"\ndatabase_name = "bica-push-production"\ndatabase_id = "\$\{BICA_PRODUCTION_PUSH_D1_ID\}"\nmigrations_dir = "migrations"/);
  assert.equal(wrangler.match(/crons = \["0 \* \* \* \*"\]/g)?.length, 1);
  assert.equal(local.match(/crons = \["0 \* \* \* \*"\]/g)?.length, 1);
});

test("#312: web-push and its types are exact pins", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.match(pkg.dependencies["web-push"], /^\d+\.\d+\.\d+$/);
  assert.match(pkg.devDependencies["@types/web-push"], /^\d+\.\d+\.\d+$/);
  const bom = read("THIRD-PARTY.md");
  assert.match(bom, /\| web-push\s+\| \d+\.\d+\.\d+/);
  assert.match(bom, /\| @types\/web-push\s+\| \d+\.\d+\.\d+/);
});

test("#312: the service worker shows a notification for a push event", () => {
  const sw = read("public/sw.js");
  assert.match(sw, /addEventListener\(["']push["']/);
  assert.match(sw, /showNotification\(/);
});

test("#312: deploy provisions the push D1 and applies its migration before deploy", () => {
  const deploy = read(".github/workflows/deploy.yml");
  assert.match(deploy, /scripts\/push-d1-provision\.mjs --preview/);
  assert.match(deploy, /scripts\/push-d1-provision\.mjs --env production/);
  assert.match(deploy, /d1 migrations apply PREVIEW_DB/);
  assert.match(deploy, /d1 migrations apply bica-push-production/);
  assert.match(deploy, /tar -czf .* \.output wrangler\.toml migrations/);
  assert.match(read(".gitignore"), /^wrangler\.preview\.ci\.toml$/m);
});

test("#312: D1 provisioning reuses a named database and injects only its environment marker", async () => {
  const { findDatabase, injectId, STAGING_MARKER, PRODUCTION_MARKER } = await import(
    "./push-d1-provision.mjs"
  );
  const list = JSON.stringify([
    { name: "bica-push-staging", uuid: "11111111-1111-4111-8111-111111111111" },
  ]);
  assert.equal(findDatabase(list, "bica-push-staging"), "11111111-1111-4111-8111-111111111111");
  assert.equal(findDatabase(list, "bica-push-production"), undefined);
  assert.throws(() => findDatabase("not json", "bica-push-staging"), /did not return a list/);

  const source = [
    "[[env.production.previews.d1_databases]]",
    'binding = "DB"',
    `database_id = "${STAGING_MARKER}"`,
    "",
    "[[env.production.d1_databases]]",
    'binding = "DB"',
    `database_id = "${PRODUCTION_MARKER}"`,
    "",
  ].join("\n");
  const output = injectId(
    source,
    "production.previews",
    STAGING_MARKER,
    "11111111-1111-4111-8111-111111111111",
  );
  assert.match(output, /database_id = "11111111-1111-4111-8111-111111111111"/);
  assert.ok(output.includes(`database_id = "${PRODUCTION_MARKER}"`));
  assert.throws(
    () => injectId(source, "production.previews", STAGING_MARKER, "not-a-uuid"),
    /not a D1 uuid/,
  );
});

test("#398: the provisioning CLI requires an explicit environment or --preview", () => {
  const run = (args) =>
    spawnSync(process.execPath, ["scripts/push-d1-provision.mjs", ...args], {
      cwd: root,
      encoding: "utf8",
      env: {},
    });
  const noFlags = run([]);
  assert.equal(noFlags.status, 1);
  assert.match(noFlags.stderr, /specify --env production or --preview/);
  // --preview without --env still takes the Preview path: it gets past the
  // argument guard and fails later on the missing Cloudflare credentials.
  const preview = run(["--preview"]);
  assert.equal(preview.status, 1);
  assert.match(preview.stderr, /CLOUDFLARE_API_TOKEN is empty/);
  assert.doesNotMatch(preview.stderr, /specify --env production or --preview/);
});

const tmp = mkdtempSync(join(root, ".push-test-"));
let modulesPromise;
let moduleVersion = 0;
after(() => rmSync(tmp, { recursive: true, force: true }));

function loadModules() {
  modulesPromise ??= (async () => {
    const bundle = await build({
      input: "push-test-entry",
      cwd: root,
      write: false,
      platform: "node",
      resolve: { alias: { "@": join(root, "src") } },
      external: ["web-push"],
      plugins: [
        {
          name: "push-test-entry",
          resolveId: (id) => (id === "push-test-entry" ? "\0push-test-entry" : null),
          load: (id) =>
            id === "\0push-test-entry"
              ? `export * as store from "@/lib/push-store";
                 export * as api from "@/lib/push-api";
                 export * as cron from "@/lib/push-cron";
                 export * as shared from "@/lib/push-shared";`
              : null,
        },
      ],
      output: { format: "esm" },
    });
    const file = join(tmp, `modules-${++moduleVersion}.mjs`);
    writeFileSync(file, bundle.output[0].code);
    return import(pathToFileURL(file).href);
  })();
  return modulesPromise;
}

function fakeD1(rows = []) {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      return {
        sql,
        params: [],
        bind(...params) {
          this.params = params;
          return this;
        },
        async run() {
          calls.push({ sql, params: this.params, method: "run" });
          const expired = /created_at < datetime/i.test(sql);
          return { success: true, meta: { changes: expired ? 0 : 1 } };
        },
        async all() {
          calls.push({ sql, params: this.params, method: "all" });
          return { results: rows };
        },
      };
    },
  };
}

test("#312: push-store inserts, queries due rows, marks sent and deletes", async () => {
  const { store } = await loadModules();
  const db = fakeD1([
    {
      id: "hash-1",
      endpoint: "https://fcm.googleapis.com/fcm/send/1",
      p256dh: "key-1",
      auth: "auth-1",
      reminder_utc: "07:30",
      time_zone: "UTC",
      enabled: 1,
      last_sent_date: null,
    },
  ]);
  await store.insertSubscription(db, {
    id: "hash-1",
    endpoint: "https://fcm.googleapis.com/fcm/send/1",
    p256dh: "key-1",
    auth: "auth-1",
    reminderUtc: "07:30",
    timeZone: "UTC",
  });
  const inserted = db.calls[0];
  assert.match(inserted.sql, /INSERT INTO push_subscriptions/i);
  assert.match(inserted.sql, /ON CONFLICT\s*\(id\)\s*DO UPDATE/i);
  assert.deepEqual(inserted.params, [
    "hash-1",
    "https://fcm.googleapis.com/fcm/send/1",
    "key-1",
    "auth-1",
    "07:30",
    "UTC",
    "hash-1",
    10000,
  ]);

  const due = await store.queryDue(db, "08:00", "2026-12-19");
  const queried = db.calls[1];
  assert.match(queried.sql, /enabled = 1/i);
  assert.match(queried.sql, /reminder_utc <= \?/i);
  assert.match(queried.sql, /last_sent_date IS NULL OR last_sent_date < \?/i);
  assert.deepEqual(queried.params, ["08:00", "2026-12-19", 100]);
  assert.equal(due[0].reminderUtc, "07:30");
  assert.equal(due[0].p256dh, "key-1");

  await store.markSent(db, "hash-1", "2026-12-19");
  assert.match(db.calls[2].sql, /UPDATE push_subscriptions SET last_sent_date = \?/i);
  assert.deepEqual(db.calls[2].params, ["2026-12-19", "hash-1", "2026-12-19"]);
  await store.deleteSubscription(db, "hash-1");
  assert.match(db.calls[3].sql, /DELETE FROM push_subscriptions WHERE id = \?/i);
  assert.deepEqual(db.calls[3].params, ["hash-1"]);
});

test("#312: endpoint hashing is SHA-256 of the exact endpoint URL", async () => {
  const { shared } = await loadModules();
  const endpoint = "https://fcm.googleapis.com/fcm/send/subscription/123";
  const expected = createHash("sha256").update(endpoint).digest("hex");
  assert.equal(await shared.endpointHash(endpoint), expected);
});

test("#312: config returns only the public key and subscribe stores the subscription", async () => {
  const { api, shared } = await loadModules();
  const db = fakeD1();
  const env = { DB: db, VAPID_PUBLIC_KEY: "public-test-key", VAPID_PRIVATE_KEY: "private" };
  const config = await api.handlePushConfig(env);
  assert.equal(config.status, 200);
  const configBody = await config.text();
  assert.deepEqual(JSON.parse(configBody), { publicKey: "public-test-key" });
  assert.doesNotMatch(configBody, /private/);

  const endpoint = "https://fcm.googleapis.com/fcm/send/subscription/123";
  const response = await api.handlePushSubscribe(
    new Request("https://bica.test/api/push/subscribe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        endpoint,
        keys: { p256dh: VALID_P256DH, auth: VALID_AUTH },
        reminderUtc: "08:00",
        timeZone: "UTC",
      }),
    }),
    env,
  );
  assert.equal(response.status, 200);
  const hash = await shared.endpointHash(endpoint);
  assert.deepEqual(await response.json(), { ok: true, endpointHash: hash });
  assert.equal(db.calls.length, 2);
  assert.equal(db.calls[0].method, "all");
  assert.deepEqual(db.calls[0].params, [hash]);
  assert.equal(db.calls[1].params[0], hash);
  assert.equal(db.calls[1].params[1], endpoint);

  const missing = await api.handlePushConfig({ DB: db });
  assert.equal(missing.status, 503);
  assert.deepEqual(await missing.json(), { error: "push_unavailable" });
});

test("#312: cron claims each due subscription before sending", async () => {
  const { cron } = await loadModules();
  const db = fakeD1([
    {
      id: "hash-1",
      endpoint: "https://fcm.googleapis.com/fcm/send/1",
      p256dh: "key-1",
      auth: "auth-1",
      reminder_utc: "07:30",
      time_zone: "UTC",
      enabled: 1,
      last_sent_date: null,
    },
  ]);
  const sent = [];
  let callsAtSend = 0;
  const result = await cron.runPushCron(
    { DB: db, VAPID_PUBLIC_KEY: "public", VAPID_PRIVATE_KEY: "private" },
    new Date("2026-12-19T08:00:00Z"),
    async (subscription, payload) => {
      callsAtSend = db.calls.length;
      sent.push({ subscription, payload });
    },
  );
  assert.match(db.calls[0].sql, /created_at < datetime/i);
  assert.deepEqual(db.calls[0].params, ["2026-12-19T08:00:00.000Z"]);
  assert.deepEqual(db.calls[1].params, ["08:00", "2026-12-20", 100, null]);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].subscription.endpoint, "https://fcm.googleapis.com/fcm/send/1");
  assert.equal(sent[0].payload.title, "Bica");
  assert.equal(callsAtSend, 3);
  assert.equal(result.sent, 1);
  assert.equal(result.deleted, 0);
  assert.equal(db.calls[2].method, "run");
  assert.match(db.calls[2].sql, /last_sent_date < \?/i);
  assert.deepEqual(db.calls[2].params, ["2026-12-19", "hash-1", "2026-12-19"]);
});

test("#312: API routes and the Nitro plugin wire config, subscribe and scheduled delivery", () => {
  const config = read("src/routes/api/push/config.ts");
  const subscribe = read("src/routes/api/push/subscribe.ts");
  const plugin = read("server/plugins/push-cron.ts");
  assert.match(config, /createFileRoute\("\/api\/push\/config"\)/);
  assert.match(config, /handlePushConfig/);
  assert.match(subscribe, /createFileRoute\("\/api\/push\/subscribe"\)/);
  assert.match(subscribe, /handlePushSubscribe/);
  assert.match(plugin, /cloudflare:scheduled/);
  assert.match(plugin, /runPushCron/);
});

test("#313: unsubscribe deletes the row identified by the endpoint hash", async () => {
  const { api } = await loadModules();
  const db = fakeD1();
  const response = await api.handlePushUnsubscribe(
    new Request("https://bica.test/api/push/subscribe", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ endpointHash: VALID_HASH }),
    }),
    { DB: db },
  );
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal(db.calls.length, 1);
  assert.match(db.calls[0].sql, /DELETE FROM push_subscriptions WHERE id = \?/i);
  assert.deepEqual(db.calls[0].params, [VALID_HASH]);

  const invalid = await api.handlePushUnsubscribe(
    new Request("https://bica.test/api/push/subscribe", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    }),
    { DB: db },
  );
  assert.equal(invalid.status, 400);
  assert.equal(db.calls.length, 1);
  assert.match(read("src/routes/api/push/subscribe.ts"), /DELETE:.*handlePushUnsubscribe/);
});

test("#314: studied marks the endpoint as suppressed for the subscriber local day", async () => {
  const { api, store } = await loadModules();
  const db = fakeD1([
    {
      id: VALID_HASH,
      endpoint: "https://fcm.googleapis.com/fcm/send/subscription/123",
      p256dh: VALID_P256DH,
      auth: VALID_AUTH,
      reminder_utc: "01:00",
      time_zone: "America/New_York",
      enabled: 1,
      last_sent_date: null,
    },
  ]);
  const response = await api.handlePushStudied(
    new Request("https://bica.test/api/push/studied", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ endpointHash: VALID_HASH, studyDate: "2026-12-19" }),
    }),
    { DB: db },
    new Date("2026-12-20T01:00:00Z"),
  );
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal(db.calls.length, 2);
  assert.match(db.calls[1].sql, /UPDATE push_subscriptions SET last_sent_date = \?/i);
  assert.deepEqual(db.calls[1].params, ["2026-12-19", VALID_HASH, "2026-12-19"]);

  await store.queryDue(db, "08:00", "2026-12-19");
  assert.match(db.calls[2].sql, /last_sent_date IS NULL OR last_sent_date < \?/i);
  assert.deepEqual(db.calls[2].params, ["08:00", "2026-12-19", 100]);

  const invalid = await api.handlePushStudied(
    new Request("https://bica.test/api/push/studied", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    }),
    { DB: db },
  );
  assert.equal(invalid.status, 400);
  assert.equal(db.calls.length, 3);
  const route = read("src/routes/api/push/studied.ts");
  assert.match(route, /createFileRoute\("\/api\/push\/studied"\)/);
  assert.match(route, /POST:.*handlePushStudied/);
});

function subscriptionRequest(overrides = {}, headers = {}) {
  return new Request("https://bica.test/api/push/subscribe", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify({
      endpoint: "https://fcm.googleapis.com/fcm/send/subscription/123",
      keys: { p256dh: VALID_P256DH, auth: VALID_AUTH },
      reminderUtc: "08:00",
      timeZone: "UTC",
      ...overrides,
    }),
  });
}

test("#316: subscribe validates endpoint URL, key bytes, time and content type", async () => {
  const { api } = await loadModules();
  const cases = [
    ["insecure endpoint", { endpoint: "http://push.example/subscription/123" }],
    ["invalid endpoint", { endpoint: "not a URL" }],
    ["endpoint credentials", { endpoint: "https://user:pass@push.example/123" }],
    ["long endpoint", { endpoint: `https://fcm.googleapis.com/fcm/send/${"a".repeat(2049)}` }],
    ["short p256dh", { keys: { p256dh: "short", auth: VALID_AUTH } }],
    ["short auth", { keys: { p256dh: VALID_P256DH, auth: "short" } }],
    ["invalid time", { reminderUtc: "24:00" }],
  ];
  for (const [name, overrides] of cases) {
    const db = fakeD1();
    const response = await api.handlePushSubscribe(subscriptionRequest(overrides), { DB: db }, 1000);
    assert.equal(response.status, 400, name);
    assert.equal(db.calls.length, 0, name);
  }

  const wrongTypeDb = fakeD1();
  const wrongType = await api.handlePushSubscribe(
    subscriptionRequest({}, { "content-type": "text/plain" }),
    { DB: wrongTypeDb },
    1000,
  );
  assert.equal(wrongType.status, 400);
  assert.equal(wrongTypeDb.calls.length, 0);

  const validDb = fakeD1();
  const valid = await api.handlePushSubscribe(subscriptionRequest(), { DB: validDb }, 1000);
  assert.equal(valid.status, 200);
  assert.equal(validDb.calls.length, 2);
});

test("#316: unsubscribe and studied require a SHA-256 endpoint hash", async () => {
  const { api } = await loadModules();
  for (const handler of [api.handlePushUnsubscribe, api.handlePushStudied]) {
    const db = fakeD1();
    const response = await handler(
      new Request("https://bica.test/api/push/studied", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ endpointHash: "not-a-hash" }),
      }),
      { DB: db },
    );
    assert.equal(response.status, 400);
    assert.equal(db.calls.length, 0);
  }
});

test("#316: subscribe uses the CHAT_RATE binding and returns a safe 429", async () => {
  const { api } = await loadModules();
  const db = fakeD1();
  const keys = [];
  const response = await api.handlePushSubscribe(
    subscriptionRequest({}, {
      "cf-connecting-ip": "203.0.113.10",
      "x-forwarded-for": "198.51.100.99",
    }),
    {
      DB: db,
      CHAT_RATE: {
        limit: async ({ key }) => {
          keys.push(key);
          return { success: false };
        },
      },
    },
    1000,
  );
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("retry-after"), "60");
  assert.deepEqual(await response.json(), { error: "rate_limited" });
  assert.deepEqual(keys, ["push:subscribe:203.0.113.10"]);
  assert.equal(db.calls.length, 0);
});

test("#316: the in-memory fallback limits repeated subscriptions", async () => {
  const { api } = await loadModules();
  const db = fakeD1();
  const statuses = [];
  for (let attempt = 0; attempt < 7; attempt += 1) {
    const response = await api.handlePushSubscribe(
      subscriptionRequest({}, { "cf-connecting-ip": "198.51.100.77" }),
      { DB: db },
      1000,
    );
    statuses.push(response.status);
  }
  assert.deepEqual(statuses, [200, 200, 200, 200, 200, 200, 429]);
  assert.equal(db.calls.length, 12);
});

function unsubscribeRequest(headers = {}) {
  return new Request("https://bica.test/api/push/subscribe", {
    method: "DELETE",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify({ endpointHash: VALID_HASH }),
  });
}

test("#383: unsubscribe uses the CHAT_RATE binding and returns a safe 429", async () => {
  const { api } = await loadModules();
  const db = fakeD1();
  const keys = [];
  const response = await api.handlePushUnsubscribe(
    unsubscribeRequest({
      "cf-connecting-ip": "203.0.113.10",
      "x-forwarded-for": "198.51.100.99",
    }),
    {
      DB: db,
      CHAT_RATE: {
        limit: async ({ key }) => {
          keys.push(key);
          return { success: false };
        },
      },
    },
    1000,
  );
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("retry-after"), "60");
  assert.deepEqual(await response.json(), { error: "rate_limited" });
  assert.deepEqual(keys, ["push:unsubscribe:203.0.113.10"]);
  assert.equal(db.calls.length, 0);
});

test("#383: the in-memory fallback limits repeated unsubscribes", async () => {
  const { api } = await loadModules();
  const db = fakeD1();
  const statuses = [];
  for (let attempt = 0; attempt < 7; attempt += 1) {
    const response = await api.handlePushUnsubscribe(
      unsubscribeRequest({ "cf-connecting-ip": "198.51.100.88" }),
      { DB: db },
      1000,
    );
    statuses.push(response.status);
  }
  assert.deepEqual(statuses, [200, 200, 200, 200, 200, 200, 429]);
  assert.equal(db.calls.length, 6);
});

test("#316: cron deletes 410 rows, claims each delivery and continues after failures", async () => {
  const { cron } = await loadModules();
  const row = (id) => ({
    id,
    endpoint: `https://fcm.googleapis.com/fcm/send/${id}`,
    p256dh: VALID_P256DH,
    auth: VALID_AUTH,
    reminder_utc: "07:30",
    time_zone: "UTC",
    enabled: 1,
    last_sent_date: null,
  });
  const db = fakeD1([row("gone"), row("sent"), row("failed")]);
  const attempted = [];
  const result = await cron.runPushCron(
    { DB: db, VAPID_PUBLIC_KEY: "public", VAPID_PRIVATE_KEY: "private" },
    new Date("2026-12-19T08:00:00Z"),
    async (subscription) => {
      attempted.push(subscription.id);
      if (subscription.id === "gone") throw { statusCode: 410 };
      if (subscription.id === "failed") throw { statusCode: 500 };
    },
  );
  assert.deepEqual(attempted, ["gone", "sent", "failed"]);
  assert.deepEqual(result, {
    sent: 1,
    deleted: 1,
    failed: 1,
    skipped: 0,
    hasMore: false,
    errors: { "5xx": 1 },
  });
  // 1 deleteExpired + 1 queryDuePage + 3 claimSent + 1 deleteSubscription + 1 unclaimSent
  assert.equal(db.calls.length, 7);
  const deletion = db.calls.find((call) =>
    /DELETE FROM push_subscriptions WHERE id = \?/i.test(call.sql),
  );
  assert.deepEqual(deletion.params, ["gone"]);
  const claims = db.calls.filter((call) =>
    /UPDATE push_subscriptions SET last_sent_date = \?/i.test(call.sql),
  );
  assert.deepEqual(
    claims.map((call) => call.params),
    [
      ["2026-12-19", "gone", "2026-12-19"],
      ["2026-12-19", "sent", "2026-12-19"],
      ["2026-12-19", "failed", "2026-12-19"],
    ],
  );
  // W#3: the failed send's claim is cleared so the local day is not consumed.
  const unclaim = db.calls.find((call) =>
    /UPDATE push_subscriptions SET last_sent_date = NULL/i.test(call.sql),
  );
  assert.deepEqual(unclaim.params, ["failed", "2026-12-19"]);
});

test("#316: API failures never return internal error details", async () => {
  const { api } = await loadModules();
  const env = {
    DB: {
      prepare() {
        throw new Error("private database details");
      },
    },
    CHAT_RATE: { limit: async () => ({ success: true }) },
  };
  const responses = [
    await api.handlePushSubscribe(subscriptionRequest(), env, 1000),
    await api.handlePushUnsubscribe(
      new Request("https://bica.test/api/push/subscribe", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ endpointHash: VALID_HASH }),
      }),
      env,
    ),
    await api.handlePushStudied(
      new Request("https://bica.test/api/push/studied", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ endpointHash: VALID_HASH, studyDate: "2026-12-19" }),
      }),
      env,
    ),
  ];
  for (const response of responses) {
    assert.equal(response.status, 503);
    const body = await response.text();
    assert.deepEqual(JSON.parse(body), { error: "push_unavailable" });
    assert.doesNotMatch(body, /private|database details|secret/i);
  }
});

function oversizedRequest(url, method, payload, declaredLength) {
  return new Request(url, {
    method,
    headers: { "content-type": "application/json", "content-length": String(declaredLength) },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(payload));
        controller.close();
      },
    }),
    duplex: "half",
  });
}

test("push subscribe rejects declared and chunked oversized bodies before limits or writes", async () => {
  const { api } = await loadModules();
  const payload = JSON.stringify({
    endpoint: "https://fcm.googleapis.com/fcm/send/subscription/123",
    keys: { p256dh: VALID_P256DH, auth: VALID_AUTH },
    reminderUtc: "08:00",
    timeZone: "UTC",
    padding: "x".repeat(20_000),
  });
  for (const declaredLength of [payload.length, 10]) {
    const db = fakeD1();
    let limits = 0;
    const response = await api.handlePushSubscribe(
      oversizedRequest("https://bica.test/api/push/subscribe", "POST", payload, declaredLength),
      { DB: db, CHAT_RATE: { limit: async () => (limits += 1, { success: true }) } },
      1000,
    );
    assert.equal(response.status, 413);
    assert.equal(limits, 0);
    assert.equal(db.calls.length, 0);
  }
});

test("push unsubscribe and studied reject oversized bodies before database work", async () => {
  const { api } = await loadModules();
  const cases = [
    [api.handlePushUnsubscribe, "https://bica.test/api/push/subscribe", "DELETE", { endpointHash: VALID_HASH }],
    [api.handlePushStudied, "https://bica.test/api/push/studied", "POST", { endpointHash: VALID_HASH, studyDate: "2026-12-19" }],
  ];
  for (const [handler, url, method, value] of cases) {
    const payload = JSON.stringify({ ...value, padding: "x".repeat(20_000) });
    const db = fakeD1();
    const response = await handler(oversizedRequest(url, method, payload, 10), { DB: db }, new Date("2026-12-20T01:00:00Z"));
    assert.equal(response.status, 413);
    assert.equal(db.calls.length, 0);
  }
});
