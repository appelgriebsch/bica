import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, afterEach, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "rolldown";
import { setNavigator } from "./test-helpers.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".reminder-push-test-"));
const bundle = await build({
  input: "reminder-push-test-entry",
  cwd: root,
  write: false,
  platform: "node",
  resolve: { alias: { "@": join(root, "src") } },
  plugins: [
    {
      name: "reminder-push-test-entry",
      resolveId: (id) => (id === "reminder-push-test-entry" ? "\0entry" : null),
      load: (id) => (id === "\0entry" ? 'export * from "@/lib/reminder";' : null),
    },
  ],
  output: { format: "esm" },
});
const bundlePath = join(tmp, "reminder.mjs");
writeFileSync(bundlePath, bundle.output[0].code);
const reminder = await import(pathToFileURL(bundlePath).href);

const globals = ["window", "Notification", "PushManager", "navigator", "fetch"].map((name) => [
  name,
  Object.getOwnPropertyDescriptor(globalThis, name),
]);
afterEach(() => {
  for (const [name, descriptor] of globals) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  }
});
after(() => rmSync(tmp, { recursive: true, force: true }));

function fakeSubscription(events = []) {
  return {
    endpoint: "https://push.example/subscription/123",
    keys: { p256dh: "browser-key", auth: "browser-auth" },
    toJSON() {
      return { endpoint: this.endpoint, keys: this.keys };
    },
    async unsubscribe() {
      events.push("local:unsubscribe");
      return true;
    },
  };
}

function browserWith(subscription, events = []) {
  globalThis.window = globalThis;
  globalThis.Notification = { permission: "granted" };
  globalThis.PushManager = function PushManager() {};
  const pushManager = {
    async getSubscription() {
      return subscription;
    },
    async subscribe(options) {
      events.push({ type: "pushManager.subscribe", options });
      return fakeSubscription(events);
    },
  };
  const registration = { pushManager };
  setNavigator({ serviceWorker: { ready: Promise.resolve(registration) } });
  return { pushManager, registration };
}

test("#313: subscribeToPush fetches the VAPID key before subscribing and stores the subscription", async () => {
  const events = [];
  browserWith(null, events);
  globalThis.fetch = async (url, options = {}) => {
    events.push({ type: "fetch", url, options });
    if (url === "/api/push/config") return Response.json({ publicKey: "AQIDBA" });
    if (url === "/api/push/subscribe") return Response.json({ ok: true, endpointHash: "hash" });
    throw new Error(`unexpected URL: ${url}`);
  };

  const subscription = await reminder.subscribeToPush("08:00");
  assert.equal(subscription.endpoint, "https://push.example/subscription/123");
  assert.deepEqual(
    events.map((event) => event.type),
    ["fetch", "pushManager.subscribe", "fetch"],
  );
  const subscribeCall = events[1];
  assert.equal(subscribeCall.options.userVisibleOnly, true);
  assert.deepEqual(Array.from(subscribeCall.options.applicationServerKey), [1, 2, 3, 4]);
  const storeCall = events[2];
  assert.equal(storeCall.options.method, "POST");
  const body = JSON.parse(storeCall.options.body);
  assert.equal(body.endpoint, "https://push.example/subscription/123");
  assert.deepEqual(body.keys, { p256dh: "browser-key", auth: "browser-auth" });
  assert.equal(body.reminderUtc, "08:00");
});

test("#313: updatePushTime reuses the existing subscription", async () => {
  const events = [];
  const existing = fakeSubscription(events);
  const { pushManager } = browserWith(existing, events);
  let subscribeCalls = 0;
  pushManager.subscribe = async () => {
    subscribeCalls += 1;
    return existing;
  };
  const requests = [];
  globalThis.fetch = async (url, options = {}) => {
    requests.push({ url, options });
    return Response.json({ ok: true, endpointHash: "hash" });
  };

  await reminder.updatePushTime("09:30");
  assert.equal(subscribeCalls, 0);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, "/api/push/subscribe");
  assert.equal(requests[0].options.method, "POST");
  assert.equal(JSON.parse(requests[0].options.body).reminderUtc, "09:30");
});

test("#313: unsubscribeFromPush deletes the server row and the browser subscription", async () => {
  const events = [];
  const existing = fakeSubscription(events);
  browserWith(existing, events);
  const requests = [];
  globalThis.fetch = async (url, options = {}) => {
    requests.push({ url, options });
    events.push("fetch:delete");
    return Response.json({ ok: true });
  };

  assert.equal(await reminder.unsubscribeFromPush(), true);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, "/api/push/subscribe");
  assert.equal(requests[0].options.method, "DELETE");
  const expectedHash = createHash("sha256")
    .update("https://push.example/subscription/123")
    .digest("hex");
  assert.deepEqual(JSON.parse(requests[0].options.body), { endpointHash: expectedHash });
  assert.deepEqual(events, ["fetch:delete", "local:unsubscribe"]);
});

test("#313: pushSupported separates Web Push from the local notification fallback", () => {
  globalThis.window = globalThis;
  globalThis.Notification = { permission: "granted" };
  setNavigator({ serviceWorker: {} });
  assert.equal(reminder.pushSupported(), false);
  globalThis.PushManager = function PushManager() {};
  assert.equal(reminder.pushSupported(), true);
});

test("#313: subscribe failures reject so the component can offer retry", async () => {
  browserWith(null);
  globalThis.fetch = async (url) => {
    if (url === "/api/push/config") return Response.json({ publicKey: "AQIDBA" });
    return new Response("no", { status: 500 });
  };
  await assert.rejects(reminder.subscribeToPush("08:00"), /push_subscribe_failed/);
});

test("#314: reportStudied is a no-op without a browser push subscription", async () => {
  browserWith(null);
  globalThis.fetch = async () => assert.fail("fetch should not be called");
  assert.equal(await reminder.reportStudied(), false);
});

test("#313: the component wires subscription actions and accessible states", () => {
  const component = readFileSync(join(root, "src/components/daily-reminder.tsx"), "utf8");
  assert.match(component, /subscribeToPush/);
  assert.match(component, /unsubscribeFromPush/);
  assert.match(component, /updatePushTime/);
  assert.match(component, /aria-busy=\{busy\}/);
  assert.match(component, /Notifications work while Bica is open/);
  assert.match(component, /role="alert"/);
  assert.match(component, /Retry/);
  assert.match(component, /if \(!standalone \|\| !prefs\.enabled \|\| pushAvailable\) return;/);
});
