/**
 * Verifies the root cause of the iOS notification reliability issue.
 *
 * The daily reminder uses setTimeout (page-context JS) to schedule notifications.
 * On iOS, Safari suspends or kills the JS context when the PWA is backgrounded.
 * There is no Push API subscription, no service worker "push" event handler,
 * and no server-side push infrastructure. Notifications therefore only fire
 * when the app was recently opened.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

test("root cause: reminder scheduling relies on page-context setTimeout, not Push API", () => {
  const reminder = readFileSync(join(root, "src/lib/reminder.ts"), "utf8");
  const component = readFileSync(join(root, "src/components/daily-reminder.tsx"), "utf8");
  const sw = readFileSync(join(root, "public/sw.js"), "utf8");

  // 1. The component schedules notifications with setTimeout (page context).
  assert.match(
    component,
    /window\.setTimeout/,
    "daily-reminder.tsx must use window.setTimeout for scheduling",
  );

  // 2. The component also relies on visibilitychange (only fires when app is open).
  assert.match(
    component,
    /visibilitychange/,
    "daily-reminder.tsx must listen for visibilitychange",
  );

  // 3. showDailyNudge uses the Notification API / service worker showNotification.
  //    This is a LOCAL notification triggered from page JS, not a push message.
  assert.match(
    reminder,
    /showNotification|new Notification/,
    "reminder.ts must use local Notification API",
  );

  // 4. CRITICAL: The service worker has NO "push" event listener.
  //    Without this, the SW cannot receive push messages from a server.
  assert.doesNotMatch(
    sw,
    /addEventListener\(["']push["']/,
    "sw.js must NOT have a push event handler (confirming no Push API integration)",
  );

  // 5. CRITICAL: No pushManager.subscribe() anywhere in the codebase.
  //    The client never registers for push notifications.
  assert.doesNotMatch(
    reminder,
    /pushManager|pushSubscription|applicationServerKey/,
    "reminder.ts must NOT reference Push API (confirming no push subscription)",
  );
  assert.doesNotMatch(
    component,
    /pushManager|pushSubscription|applicationServerKey/,
    "daily-reminder.tsx must NOT reference Push API",
  );

  // 6. CRITICAL: No VAPID keys or web-push library in dependencies.
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };
  assert.equal(
    Object.keys(allDeps).some((d) => /web-push|vapid/i.test(d)),
    false,
    "package.json must NOT include web-push or vapid libraries",
  );
});

test("root cause: no server endpoint exists for push subscription management", async () => {
  const fs = await import("node:fs");
  const apiDir = join(root, "src/routes/api");
  const files = fs.readdirSync(apiDir);
  const pushRelated = files.filter((f) => /push|subscription|notify/i.test(f));
  assert.deepEqual(
    pushRelated,
    [],
    "No API route should handle push subscriptions (confirming no server infrastructure)",
  );
});

test("impact: setTimeout callbacks do not fire when iOS suspends the PWA", () => {
  // This test documents the expected behavior gap.
  // On iOS, when a PWA is backgrounded:
  // - JavaScript timers (setTimeout) are frozen or killed
  // - The visibilitychange event only fires when the user returns to the app
  // - Without Push API, there is no mechanism to wake the app
  //
  // The current implementation can only notify when:
  // 1. The app is in the foreground (setTimeout fires normally)
  // 2. The app was recently backgrounded and iOS hasn't killed it yet
  // 3. The user opens the app (visibilitychange handler runs)
  //
  // This matches the user report: "Notifications only trigger when app was opened before."

  const component = readFileSync(join(root, "src/components/daily-reminder.tsx"), "utf8");

  // The only scheduling mechanism is setTimeout + visibilitychange
  const hasSetTimeout = /setTimeout/.test(component);
  const hasVisibilityChange = /visibilitychange/.test(component);
  const hasPush = /pushManager|PushManager|pushsubscription/i.test(component);

  assert.equal(hasSetTimeout, true, "Component uses setTimeout for scheduling");
  assert.equal(hasVisibilityChange, true, "Component uses visibilitychange as fallback");
  assert.equal(hasPush, false, "Component has NO Push API — confirming root cause");
});
