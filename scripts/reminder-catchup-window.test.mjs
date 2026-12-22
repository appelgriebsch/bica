/**
 * Verification tests for the reported bug: setting a daily reminder in the
 * evening for an early-morning time shows — and fires — a same-evening
 * trigger at the next hourly cron instead of waiting for the next morning.
 *
 * Reporter scenario: at 22:20 local (Europe/Lisbon), set the reminder to
 * 08:00. The You label reads "Expected around 23:00" the same evening.
 *
 * Root cause under test: the same-day catch-up window is bounded only by the
 * UTC DAY of subscription creation, with no recency threshold.
 * - Server: queryDue (src/lib/push-store.ts) guards with
 *   `date(occurrence_utc) >= date(created_at)`, which is day-granular, so an
 *   occurrence hours before creation on the same UTC day stays due at the
 *   next hourly cron and runPushCron sends the push.
 * - Client: expectedPushDelivery (src/lib/reminder.ts) mirrors the same
 *   day-granular guard, so the label shows the same-evening cron instant.
 *
 * Expected correct behavior (reporter): at 22:20, a reminder set for 08:00
 * means tomorrow 08:00. The next-hour trigger should only apply when the
 * chosen time is close to now (reporter's guess: within the current hour).
 *
 * Run with `node --test scripts/reminder-catchup-window.test.mjs`.
 * The two repro tests are expected to FAIL on current code until the fix lands.
 */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "rolldown";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const VALID_P256DH = `B${"A".repeat(86)}`;
const VALID_AUTH = "abcdefghijklmnopqrstuv";
const ENDPOINT = "https://fcm.googleapis.com/fcm/send/subscription/123";

const tmp = mkdtempSync(join(root, ".reminder-catchup-window-test-"));
const bundle = await build({
  input: "reminder-catchup-window-entry",
  cwd: root,
  write: false,
  platform: "node",
  resolve: { alias: { "@": join(root, "src") } },
  external: ["web-push"],
  plugins: [
    {
      name: "reminder-catchup-window-entry",
      resolveId: (id) => (id === "reminder-catchup-window-entry" ? "\0entry" : null),
      load: (id) =>
        id === "\0entry"
          ? `export * as store from "@/lib/push-store";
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

/** Real SQL behind the D1-shaped interface, as in scripts/push-review-fixes.test.mjs. */
function sqlDb() {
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
  const insert = (id, reminderUtc, createdAt, timeZone = "Europe/Lisbon") => {
    sqlite
      .prepare(
        `INSERT INTO push_subscriptions
        (id, endpoint, p256dh, auth, reminder_utc, time_zone, enabled, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
      )
      .run(id, `${ENDPOINT}/${id}`, VALID_P256DH, VALID_AUTH, reminderUtc, timeZone, createdAt);
  };
  return { db, insert, close: () => sqlite.close() };
}

test("repro server: an evening setup for 08:00 must not be due at the 23:00 cron", async () => {
  const { db, insert, close } = sqlDb();
  try {
    // Created 22:20 UTC (Lisbon is UTC+0 in winter), reminder 08:00 UTC.
    insert("evening", "08:00", "2026-12-22T22:20:00Z");
    // The hourly cron at 23:00 UTC on the same day (runPushCron passes
    // reminderUtc = current UTC HH:MM and maxLocalDay = utcDay + 1).
    const due = await modules.store.queryDue(db, "23:00", "2026-12-23", 100);
    assert.deepEqual(
      due.map((subscription) => subscription.id),
      [],
      "BUG REPRODUCED: the 08:00 reminder created at 22:20 is due at the 23:00 cron — " +
        "the push fires the same evening instead of waiting for the next morning",
    );
  } finally {
    close();
  }
});

test("guard server: the next-morning occurrence still delivers at its cron", async () => {
  const { db, insert, close } = sqlDb();
  try {
    insert("evening", "08:00", "2026-12-22T22:20:00Z");
    // The hourly cron at 08:00 UTC on the next day.
    const due = await modules.store.queryDue(db, "08:00", "2026-12-24", 100);
    assert.deepEqual(
      due.map((subscription) => subscription.id),
      ["evening"],
      "the 08:00 occurrence on the next day must stay due",
    );
  } finally {
    close();
  }
});

test("repro label: expectedPushDelivery must point at the next morning, not 23:00 today", () => {
  process.env.TZ = "Europe/Lisbon";
  const result = modules.reminder.expectedPushDelivery("08:00", new Date("2026-12-22T22:20:00Z"));
  assert.ok(
    result.toISOString() >= "2026-12-23T08:00:00.000Z" &&
      result.toISOString() < "2026-12-24T00:00:00.000Z",
    `BUG REPRODUCED: the label expects ${result.toISOString()} (23:00 the same evening) ` +
      "instead of the next morning around 08:00",
  );
});

test("guard label: a within-the-hour setting still catches up at the next cron", () => {
  process.env.TZ = "Europe/Berlin";
  // ADR 0048 case: a 16:00 reminder enabled at 16:05 local (15:05Z) may be
  // delivered around 17:00 local (the 16:00Z cron). The reporter's proposed
  // boundary (within the current hour) keeps this case.
  assert.equal(
    modules.reminder.expectedPushDelivery("16:00", new Date("2026-12-20T15:05:00Z")).toISOString(),
    "2026-12-20T16:00:00.000Z",
  );
});
