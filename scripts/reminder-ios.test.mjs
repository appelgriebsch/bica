import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");

test("#316: Web Push infrastructure exists and local notifications remain as fallback", () => {
  const reminder = read("src/lib/reminder.ts");
  const component = read("src/components/daily-reminder.tsx");
  const sw = read("public/sw.js");

  assert.match(component, /window\.setTimeout/);
  assert.match(component, /visibilitychange/);
  assert.match(reminder, /showNotification|new Notification/);
  assert.match(reminder, /subscribeToPush|pushManager/);
  assert.match(component, /subscribeToPush/);
  assert.match(sw, /addEventListener\(["']push["']/);
  assert.match(sw, /showNotification\(/);

  const pkg = JSON.parse(read("package.json"));
  assert.match(pkg.dependencies["web-push"], /^\d+\.\d+\.\d+$/);
});

test("#316: server endpoints exist for push configuration, subscriptions and study reports", () => {
  const config = read("src/routes/api/push/config.ts");
  const subscribe = read("src/routes/api/push/subscribe.ts");
  const studied = read("src/routes/api/push/studied.ts");
  const cron = read("server/plugins/push-cron.ts");

  assert.match(config, /createFileRoute\("\/api\/push\/config"\)/);
  assert.match(config, /handlePushConfig/);
  assert.match(subscribe, /createFileRoute\("\/api\/push\/subscribe"\)/);
  assert.match(subscribe, /handlePushSubscribe/);
  assert.match(studied, /createFileRoute\("\/api\/push\/studied"\)/);
  assert.match(studied, /handlePushStudied/);
  assert.match(cron, /cloudflare:scheduled/);
  assert.match(cron, /runPushCron/);
});

test("#316: local scheduling remains while push and DST re-sync cover a suspended PWA", () => {
  const component = read("src/components/daily-reminder.tsx");
  const sw = read("public/sw.js");

  assert.match(component, /setTimeout/);
  assert.match(component, /visibilitychange/);
  assert.match(component, /syncPushTimeOnOpen/);
  assert.match(sw, /addEventListener\(["']push["']/);
});
