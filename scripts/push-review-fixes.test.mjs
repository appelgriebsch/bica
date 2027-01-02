import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, afterEach, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "rolldown";
import { setNavigator } from "./test-helpers.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const VALID_P256DH = `B${"A".repeat(86)}`;
const VALID_AUTH = "abcdefghijklmnopqrstuv";
const VALID_HASH = "a".repeat(64);
const ENDPOINT = "https://fcm.googleapis.com/fcm/send/subscription/123";

const tmp = mkdtempSync(join(root, ".push-review-fixes-test-"));
const bundle = await build({
  input: "push-review-fixes-entry",
  cwd: root,
  write: false,
  platform: "node",
  resolve: { alias: { "@": join(root, "src") } },
  external: ["web-push"],
  plugins: [
    {
      name: "push-review-fixes-entry",
      resolveId: (id) => (id === "push-review-fixes-entry" ? "\0entry" : null),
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

function fakeD1(rows = [], runResult = { meta: { changes: 1 } }) {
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
          if (/created_at < datetime/i.test(sql)) return { meta: { changes: 0 } };
          return runResult;
        },
        async all() {
          calls.push({ sql, params: this.params, method: "all" });
          let selected = [...rows];
          const cursor = this.params[3];
          if (/id > \?4/i.test(sql) && typeof cursor === "string") {
            selected = selected.filter((candidate) => candidate.id > cursor);
          }
          if (/ORDER BY id/i.test(sql)) {
            selected.sort((a, b) => a.id.localeCompare(b.id));
          }
          const limited = /LIMIT \?/i.test(sql);
          const limit = /LIMIT \?3/i.test(sql) ? this.params[2] : this.params.at(-1);
          const results = limited ? selected.slice(0, limit) : selected;
          return { results };
        },
      };
    },
  };
}

function subscriptionRequest(overrides = {}) {
  return new Request("https://bica.test/api/push/subscribe", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      endpoint: ENDPOINT,
      keys: { p256dh: VALID_P256DH, auth: VALID_AUTH },
      reminderUtc: "08:00",
      timeZone: "UTC",
      ...overrides,
    }),
  });
}

function row(id, timeZone = "UTC", lastSentDate = null) {
  return {
    id,
    endpoint: `${ENDPOINT}/${id}`,
    p256dh: VALID_P256DH,
    auth: VALID_AUTH,
    reminder_utc: "07:30",
    time_zone: timeZone,
    enabled: 1,
    last_sent_date: lastSentDate,
  };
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
    async unsubscribe() {
      return true;
    },
  };
}

test("#316 review: study suppression uses the subscriber local day across UTC midnight", async () => {
  const db = fakeD1([row(VALID_HASH, "America/New_York")]);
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
  const update = db.calls.find((call) => call.method === "run" && /UPDATE push_subscriptions/i.test(call.sql));
  assert.ok(update, "the study report updates the subscription");
  assert.deepEqual(update.params, ["2026-12-19", VALID_HASH, "2026-12-19"]);
});

test("#316 review: cron filters each candidate by its own local day", async () => {
  const newYork = { ...row("ny", "America/New_York", "2026-12-19"), reminder_utc: "01:00" };
  const nyDb = fakeD1([newYork]);
  const nySent = [];
  const nyResult = await modules.cron.runPushCron(
    { DB: nyDb },
    new Date("2026-12-20T01:00:00Z"),
    async (subscription) => nySent.push(subscription.id),
    { batchSize: 10, concurrency: 1, timeoutMs: 100 },
  );
  assert.deepEqual(nySent, []);
  assert.equal(nyResult.skipped, 1);

  const kiritimati = { ...row("ki", "Pacific/Kiritimati", "2026-12-20"), reminder_utc: "18:00" };
  const kiDb = fakeD1([kiritimati]);
  const kiSent = [];
  const kiResult = await modules.cron.runPushCron(
    { DB: kiDb },
    new Date("2026-12-20T18:00:00Z"),
    async (subscription) => kiSent.push(subscription.id),
    { batchSize: 10, concurrency: 1, timeoutMs: 100 },
  );
  assert.deepEqual(kiSent, ["ki"]);
  assert.equal(kiResult.sent, 1);
  const update = kiDb.calls.find((call) => call.method === "run" && /UPDATE push_subscriptions/i.test(call.sql));
  assert.deepEqual(update.params, ["2026-12-21", "ki", "2026-12-21"]);
});

test("#316 review: subscribe rejects unapproved and local endpoint hosts", async () => {
  for (const endpoint of [
    "https://example.com/push",
    "https://localhost/push",
    "https://127.0.0.1/push",
    "https://169.254.169.254/latest/meta-data",
  ]) {
    const db = fakeD1();
    const response = await modules.api.handlePushSubscribe(subscriptionRequest({ endpoint }), { DB: db }, 1000);
    assert.equal(response.status, 400, endpoint);
    assert.equal(db.calls.length, 0, endpoint);
  }
  const validDb = fakeD1();
  const valid = await modules.api.handlePushSubscribe(subscriptionRequest(), { DB: validDb }, 1000);
  assert.equal(valid.status, 200);
});

test("#316 review: subscribe accepts only the exact official Helium autopush host", async () => {
  const validDb = fakeD1();
  const valid = await modules.api.handlePushSubscribe(
    subscriptionRequest({
      endpoint: "https://push.helium.computer/wpush/v2/subscription/123",
      reminderUtc: "15:00",
      timeZone: "Europe/Berlin",
    }),
    { DB: validDb },
    1000,
  );
  assert.equal(valid.status, 200);
  assert.equal(validDb.calls.length, 2);

  const lookalikeDb = fakeD1();
  const lookalike = await modules.api.handlePushSubscribe(
    subscriptionRequest({
      endpoint: "https://push.helium.computer.example.com/wpush/v2/subscription/123",
    }),
    { DB: lookalikeDb },
    1000,
  );
  assert.equal(lookalike.status, 400);
  assert.equal(lookalikeDb.calls.length, 0);
});

test("#339/#380: queryDue handles UTC rollover and the 60-minute catch-up window", async () => {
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
  const insert = (id, reminderUtc, createdAt) => {
    sqlite
      .prepare(
        `INSERT INTO push_subscriptions
        (id, endpoint, p256dh, auth, reminder_utc, time_zone, enabled, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
      )
      .run(
        id,
        `${ENDPOINT}/${id}`,
        VALID_P256DH,
        VALID_AUTH,
        reminderUtc,
        "Europe/Berlin",
        createdAt,
      );
  };

  try {
    insert("midnight", "23:30", "2026-12-20T12:00:00Z");
    insert("created-later", "23:30", "2026-12-21T12:00:00Z");
    insert("same-day", "16:00", "2026-12-20T15:00:00Z");

    // Cron at 2026-12-20 23:00 UTC. The same-day 16:00 occurrence is 7 h
    // before the cron — outside the 60-minute window (ADR 0052). Nothing due.
    const before = await modules.store.queryDue(db, "23:00", "2026-12-21", 100);
    assert.deepEqual(
      before.map((subscription) => subscription.id),
      [],
    );

    // Cron at 2026-12-21 00:00 UTC. The 23:30 occurrence is 30 min before
    // the cron — inside the window. The 16:00 occurrence is 8 h before — out.
    // created-later appears here because all rows are inserted before any
    // query; in production the row would not exist at this cron instant.
    const after = await modules.store.queryDue(db, "00:00", "2026-12-22", 100);
    assert.deepEqual(
      after.map((subscription) => subscription.id),
      ["midnight", "created-later"],
    );

    // Cron at 2026-12-20 17:00 UTC. The 16:00 occurrence is exactly 60 min
    // before the cron — the inclusive boundary still catches up (ADR 0048).
    const catchUp = await modules.store.queryDue(db, "17:00", "2026-12-21", 100);
    assert.deepEqual(
      catchUp.map((subscription) => subscription.id),
      ["same-day"],
    );
  } finally {
    sqlite.close();
  }
});

test("#339: cron marks the occurrence local day for late catch-up", async () => {
  const db = fakeD1([
    {
      ...row("late", "Europe/Berlin"),
      reminder_utc: "23:30",
      created_at: "2026-12-20T12:00:00Z",
      occurrenceUtc: "2026-12-21T23:30:00.000Z",
      occurrence_utc: "2026-12-21 23:30",
    },
  ]);
  const sent = [];
  const result = await modules.cron.runPushCron(
    { DB: db },
    new Date("2026-12-22T23:00:00Z"),
    async (subscription) => sent.push(subscription.id),
    { batchSize: 10, concurrency: 1, timeoutMs: 100 },
  );

  assert.deepEqual(sent, ["late"]);
  assert.equal(result.sent, 1);
  const update = db.calls.find(
    (call) => call.method === "run" && /UPDATE push_subscriptions/i.test(call.sql),
  );
  assert.deepEqual(update.params, ["2026-12-22", "late", "2026-12-22"]);
});

test("#383: occurrenceToIso parses D1 datetime formats defensively", async () => {
  // The SQL query computes occurrence_utc as "YYYY-MM-DD HH:MM" (space
  // separator, no seconds). The parser must also tolerate "T" separators
  // and explicit seconds, and reject garbage with a clear error.
  const cases = [
    { input: "2026-12-21 23:30", expected: "2026-12-21T23:30:00.000Z" },
    { input: "2026-12-21 23:30:45", expected: "2026-12-21T23:30:45.000Z" },
    { input: "2026-12-21T23:30", expected: "2026-12-21T23:30:00.000Z" },
    { input: "2026-12-21T23:30:45", expected: "2026-12-21T23:30:45.000Z" },
  ];
  for (const { input, expected } of cases) {
    const db = fakeD1([
      { ...row("fmt", "UTC"), occurrence_utc: input },
    ]);
    const result = await modules.store.queryDue(db, "23:30", "2026-12-22", 100);
    assert.equal(result[0]?.occurrenceUtc, expected, `input: ${input}`);
  }

  // Garbage input must throw, not silently produce Invalid Date.
  const db = fakeD1([{ ...row("bad", "UTC"), occurrence_utc: "not-a-date" }]);
  await assert.rejects(
    () => modules.store.queryDue(db, "23:30", "2026-12-22", 100),
    /invalid occurrence_utc/,
  );
});

test("#316 review: cron refuses an unapproved endpoint already stored in D1", async () => {
  const db = fakeD1([{ ...row("bad"), endpoint: "https://example.com/push" }]);
  const attempted = [];
  const result = await modules.cron.runPushCron(
    { DB: db },
    new Date("2026-12-19T08:00:00Z"),
    async (subscription) => attempted.push(subscription.id),
    { batchSize: 10, concurrency: 1, timeoutMs: 100 },
  );
  assert.deepEqual(attempted, []);
  assert.equal(result.errors.endpoint, 1);
  assert.ok(db.calls.some((call) => call.method === "run" && /DELETE FROM push_subscriptions/i.test(call.sql)));
});

test("#316 review: subscribe requires a valid IANA time zone", async () => {
  for (const timeZone of [undefined, "Mars/Olympus_Mons", "UTC" + "x".repeat(100)]) {
    const db = fakeD1();
    const response = await modules.api.handlePushSubscribe(subscriptionRequest({ timeZone }), { DB: db }, 1000);
    assert.equal(response.status, 400, String(timeZone));
    assert.equal(db.calls.length, 0);
  }
});

test("#316 review: the D1 write enforces the global quota and still updates existing rows", async () => {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(read("migrations/0005-push-subscriptions.sql"));
  if (existsSync(join(root, "migrations/0006-push-time-zone.sql"))) {
    sqlite.exec(read("migrations/0006-push-time-zone.sql"));
  }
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
  const subscription = (id) => ({
    id,
    endpoint: `${ENDPOINT}/${id}`,
    p256dh: VALID_P256DH,
    auth: VALID_AUTH,
    reminderUtc: "08:00",
    timeZone: "UTC",
  });
  assert.equal(await modules.store.insertSubscription(db, subscription("one"), 2), true);
  assert.equal(await modules.store.insertSubscription(db, subscription("two"), 2), true);
  assert.equal(await modules.store.insertSubscription(db, subscription("three"), 2), false);
  assert.equal(
    await modules.store.insertSubscription(db, { ...subscription("one"), reminderUtc: "09:00" }, 2),
    true,
  );
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM push_subscriptions").get().count, 2);
  assert.equal(
    sqlite.prepare("SELECT reminder_utc FROM push_subscriptions WHERE id = 'one'").get().reminder_utc,
    "09:00",
  );
  sqlite.close();
});

test("#316 review: the API maps the atomic quota refusal to 429", async () => {
  const db = fakeD1([], { meta: { changes: 0 } });
  const response = await modules.api.handlePushSubscribe(subscriptionRequest(), { DB: db }, 1000);
  assert.equal(response.status, 429);
  assert.deepEqual(await response.json(), { error: "push_quota_reached" });
});

test("#316 review: a failed study report stays pending and retries without new study", async () => {
  const requests = [];
  browserWith(browserSubscription(), async (url, options = {}) => {
    requests.push({ url, options });
    return requests.length === 1 ? new Response("no", { status: 500 }) : Response.json({ ok: true });
  });
  assert.equal(await modules.reminder.reportStudied("2026-12-19"), false);
  assert.equal(await modules.reminder.retryStudyReport(), true);
  assert.equal(await modules.reminder.retryStudyReport(), true);
  assert.equal(requests.length, 2);
  for (const request of requests) {
    assert.equal(JSON.parse(request.options.body).studyDate, "2026-12-19");
  }
});

test("#316 review: app open reensures an unchanged subscription", async () => {
  const requests = [];
  browserWith(browserSubscription(), async (url, options = {}) => {
    requests.push({ url, options });
    if (url === "/api/push/config") return Response.json({ publicKey: "AQIDBA" });
    return Response.json({ ok: true, endpointHash: VALID_HASH });
  });
  const now = new Date("2026-12-19T12:00:00Z");
  const prefs = {
    enabled: true,
    time: "08:00",
    lastNotifiedDate: null,
    utcOffset: now.getTimezoneOffset(),
  };
  assert.equal(await modules.reminder.syncPushTimeOnOpen(prefs, now), null);
  assert.equal(requests.length, 2);
  assert.equal(requests[1].url, "/api/push/subscribe");
  assert.equal(typeof JSON.parse(requests[1].options.body).timeZone, "string");
});

test("#316 review: subscription rotation notifies the client for recovery", () => {
  assert.match(read("public/sw.js"), /addEventListener\(["']pushsubscriptionchange["']/);
  assert.match(read("public/sw.js"), /PUSH_SUBSCRIPTION_CHANGED/);
  assert.match(read("src/components/daily-reminder.tsx"), /PUSH_SUBSCRIPTION_CHANGED/);
  assert.match(read("src/components/daily-reminder.tsx"), /retryStudyReport/);
});

test("#316 review: cron fails a stalled send at the configured timeout", async () => {
  const db = fakeD1([row("stalled")]);
  const result = await Promise.race([
    modules.cron.runPushCron({ DB: db }, new Date("2026-12-19T08:00:00Z"), async () => new Promise(() => {}), {
      batchSize: 10,
      concurrency: 1,
      timeoutMs: 10,
    }),
    new Promise((resolve) => setTimeout(() => resolve("outer timeout"), 100)),
  ]);
  assert.notEqual(result, "outer timeout");
  assert.equal(result.failed, 1);
  assert.equal(result.errors.timeout, 1);
});

test("Daily reminder drains bounded batches with bounded concurrency", async () => {
  const db = fakeD1([row("one"), row("two"), row("three")]);
  let active = 0;
  let maximum = 0;
  const attempted = [];
  const result = await modules.cron.runPushCron(
    { DB: db },
    new Date("2026-12-19T08:00:00Z"),
    async (subscription) => {
      attempted.push(subscription.id);
      active += 1;
      maximum = Math.max(maximum, active);
      await new Promise((resolve) => setTimeout(resolve, 20));
      active -= 1;
    },
    { batchSize: 2, concurrency: 2, timeoutMs: 100 },
  );
  assert.deepEqual(new Set(attempted), new Set(["one", "two", "three"]));
  assert.equal(attempted.length, 3);
  assert.equal(maximum, 2);
  assert.equal(result.sent, 3);
  assert.equal(result.hasMore, false);
  const query = db.calls.find((call) => /LIMIT \?/i.test(call.sql));
  assert.match(query.sql, /ORDER BY id/i);
  assert.equal(query.params[2], 2);
});

test("Daily reminder processes 101 due subscribers across batches", async () => {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(read("migrations/0005-push-subscriptions.sql"));
  sqlite.exec(read("migrations/0006-push-time-zone.sql"));
  const calls = [];
  const db = {
    prepare(sql) {
      return {
        params: [],
        bind(...params) {
          this.params = params;
          return this;
        },
        async run() {
          calls.push({ sql, params: this.params, method: "run" });
          const result = sqlite.prepare(sql).run(...this.params);
          return { meta: { changes: Number(result.changes) } };
        },
        async all() {
          calls.push({ sql, params: this.params, method: "all" });
          return { results: sqlite.prepare(sql).all(...this.params) };
        },
      };
    },
  };
  try {
    const insert = sqlite.prepare(
      `INSERT INTO push_subscriptions
      (id, endpoint, p256dh, auth, reminder_utc, time_zone, enabled, created_at)
      VALUES (?, ?, ?, ?, '07:30', 'UTC', 1, '2026-12-19T00:00:00Z')`,
    );
    for (let index = 0; index < 101; index += 1) {
      const id = String(index).padStart(3, "0");
      insert.run(id, `${ENDPOINT}/${id}`, VALID_P256DH, VALID_AUTH);
    }
    const attempted = [];
    const result = await modules.cron.runPushCron(
      { DB: db },
      new Date("2026-12-19T08:00:00Z"),
      async (subscription) => attempted.push(subscription.id),
      { batchSize: 100, concurrency: 5, timeoutMs: 100 },
    );
    assert.equal(attempted.length, 101);
    assert.equal(new Set(attempted).size, 101);
    assert.equal(result.sent, 101);
    assert.equal(result.failed, 0);
    assert.equal(result.hasMore, false);
    assert.ok(calls.filter((call) => call.method === "all").length >= 2);
    const unsent = sqlite
      .prepare("SELECT COUNT(*) AS count FROM push_subscriptions WHERE last_sent_date IS NULL")
      .get();
    assert.equal(Number(unsent.count), 0);
    const nextHour = await modules.store.queryDue(db, "09:00", "2026-12-20", 100);
    assert.deepEqual(nextHour, []);
  } finally {
    sqlite.close();
  }
});

test("#316 review: the final tip guard precedes every remote deploy mutation", () => {
  const deploy = read(".github/workflows/deploy.yml");
  for (const environment of ["staging", "production"]) {
    const start = deploy.indexOf(`  ${environment}:`);
    assert.ok(start >= 0, environment);
    const rest = deploy.slice(start + 1);
    const relativeEnd = rest.search(/^ {2}\S/m);
    const job = deploy.slice(start, relativeEnd < 0 ? undefined : start + 1 + relativeEnd);
    const install = job.indexOf("Install wrangler from the lockfile");
    const guard = job.indexOf("Refuse a stale release before remote changes");
    const provision = job.indexOf("scripts/push-d1-provision.mjs");
    const migrate = job.indexOf("d1 migrations apply");
    const publishCmd = environment === "staging" ? 'wrangler.js" preview' : 'wrangler.js" deploy';
    const publish = job.indexOf(publishCmd);
    assert.ok(install >= 0 && install < guard, environment);
    assert.ok(guard < provision && provision < migrate && migrate < publish, environment);
    if (environment === "production") {
      const record = job.indexOf("Record live version");
      assert.ok(migrate < record && record < publish, environment);
    }
  }
});

test("#316 review: the deploy config has no top-level push D1 or cron", () => {
  const wrangler = read("wrangler.toml");
  const top = wrangler.slice(0, wrangler.indexOf("[env.production]"));
  assert.doesNotMatch(top, /\[\[d1_databases\]\]/);
  assert.doesNotMatch(top, /^\[triggers\]$/m);
  assert.ok(existsSync(join(root, "wrangler.local.toml")), "local-only Wrangler config exists");
  const local = read("wrangler.local.toml");
  assert.match(local, /\[\[d1_databases\]\]/);
  assert.match(local, /^\[triggers\]$/m);
});

test("#316 review: cron emits structured counts and bounded error categories", () => {
  assert.equal(typeof modules.cron.formatPushCronLog, "function");
  const line = modules.cron.formatPushCronLog({
    sent: 1,
    deleted: 0,
    failed: 2,
    skipped: 3,
    hasMore: true,
    errors: { timeout: 1, "5xx": 1 },
  });
  const parsed = JSON.parse(line);
  assert.equal(parsed.event, "push_cron_complete");
  assert.equal(parsed.failed, 2);
  assert.equal(parsed.errors.timeout, 1);
  assert.doesNotMatch(line, /endpoint|p256dh|auth|private/i);
  assert.match(read("server/plugins/push-cron.ts"), /console\.error/);
});

test("#316 review: Vite is at least the release that fixes the critical advisory", () => {
  const installed = JSON.parse(read("node_modules/vite/package.json")).version;
  const parts = installed.split(".").map(Number);
  assert.ok(parts[0] > 8 || (parts[0] === 8 && (parts[1] > 3 || (parts[1] === 3 && parts[2] >= 7))), installed);
  assert.doesNotMatch(read("THIRD-PARTY.md"), /\| vite\s+\| 8\.3\.4\s/);
});

test("#316 review: cross-spawn and ws include their critical and high fixes", () => {
  const crossSpawn = JSON.parse(read("node_modules/cross-spawn/package.json")).version;
  const ws = JSON.parse(read("node_modules/ws/package.json")).version;
  assert.ok(crossSpawn === "7.1.1" || crossSpawn.localeCompare("7.1.1", undefined, { numeric: true }) > 0, crossSpawn);
  assert.ok(ws === "8.23.0" || ws.localeCompare("8.23.0", undefined, { numeric: true }) > 0, ws);
});
