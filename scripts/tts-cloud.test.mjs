import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, beforeEach, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "rolldown";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".tts-cloud-test-"));
after(() => rmSync(tmp, { recursive: true, force: true }));

const bundle = await build({
  input: "tts-cloud-test-entry",
  cwd: root,
  write: false,
  platform: "node",
  resolve: { alias: { "@": join(root, "src") } },
  plugins: [
    {
      name: "tts-cloud-test-entry",
      resolveId: (id) => (id === "tts-cloud-test-entry" ? "\0tts-cloud-test-entry" : null),
      load: (id) =>
        id === "\0tts-cloud-test-entry"
          ? `export * as cloud from "@/lib/tts-cloud";`
          : null,
    },
  ],
  output: { format: "esm" },
});
const file = join(tmp, "entry.mjs");
writeFileSync(file, bundle.output[0].code);
const { cloud } = await import(pathToFileURL(file).href);

class MockAudio {
  static instances = [];
  constructor(url) {
    this.url = url;
    this.listeners = new Map();
    this.playbackRate = 1;
    this.preservesPitch = true;
    this.paused = false;
    this.ended = false;
    MockAudio.instances.push(this);
  }
  addEventListener(type, fn) {
    const rows = this.listeners.get(type) ?? [];
    rows.push(fn);
    this.listeners.set(type, rows);
  }
  removeEventListener(type, fn) {
    this.listeners.set(type, (this.listeners.get(type) ?? []).filter((row) => row !== fn));
  }
  fire(type) {
    if (type === "ended") this.ended = true;
    for (const fn of [...(this.listeners.get(type) ?? [])]) fn({});
  }
  play() {
    this.played = true;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
}

let nextUrl = 0;
const revoked = [];
Object.defineProperty(URL, "createObjectURL", {
  configurable: true,
  value: () => `blob:test-${++nextUrl}`,
});
Object.defineProperty(URL, "revokeObjectURL", {
  configurable: true,
  value: (url) => revoked.push(url),
});
globalThis.Audio = MockAudio;

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

async function finish(pending) {
  let audio;
  for (let index = 0; index < 10; index += 1) {
    audio = MockAudio.instances.at(-1);
    if (audio?.played && !audio.ended) break;
    await flush();
  }
  audio = MockAudio.instances.at(-1);
  assert.ok(audio?.played && !audio.ended, "cloud audio was created");
  audio.fire("ended");
  return pending;
}

beforeEach(() => {
  cloud.resetCloudTtsForTests();
  MockAudio.instances = [];
  revoked.length = 0;
  globalThis.fetch = async () => new Response(new Uint8Array([1, 2, 3]), { status: 200 });
});

test("cloud TTS: fetches speech and plays it at the requested rate without pitch preservation", async () => {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return new Response(new Uint8Array([1, 2, 3]), { status: 200 });
  };
  const pending = cloud.speakCloud(" Bom dia ", 0.5);
  const result = await finish(pending);
  assert.equal(result, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "/api/tts");
  assert.equal(calls[0].init.method, "POST");
  assert.deepEqual(JSON.parse(calls[0].init.body), { text: "Bom dia" });
  const audio = MockAudio.instances[0];
  assert.equal(audio.playbackRate, 0.5);
  assert.equal(audio.preservesPitch, false);
  assert.equal(audio.played, true);
});

test("cloud TTS: cache keys use text only and reuse audio across rates", async () => {
  let fetches = 0;
  globalThis.fetch = async () => {
    fetches += 1;
    return new Response(new Uint8Array([1]), { status: 200 });
  };
  assert.equal(await finish(cloud.speakCloud("Olá", 0.5)), true);
  assert.equal(await finish(cloud.speakCloud("Olá", 1)), true);
  assert.equal(fetches, 1);
  assert.equal(MockAudio.instances[0].url, MockAudio.instances[1].url);
  assert.equal(cloud.cloudCacheSizeForTests(), 1);
});

test("cloud TTS: LRU eviction revokes the least recently used object URL at 50 entries", async () => {
  let fetches = 0;
  globalThis.fetch = async () => {
    fetches += 1;
    return new Response(new Uint8Array([1]), { status: 200 });
  };
  for (let index = 0; index < 50; index += 1) {
    assert.equal(await finish(cloud.speakCloud(`text-${index}`, 1)), true);
  }
  assert.equal(cloud.cloudCacheSizeForTests(), 50);
  assert.equal(await finish(cloud.speakCloud("text-0", 1)), true);
  assert.equal(fetches, 50);
  assert.equal(await finish(cloud.speakCloud("text-50", 1)), true);
  assert.equal(cloud.cloudCacheSizeForTests(), 50);
  assert.deepEqual(revoked, [MockAudio.instances[1].url]);
  assert.equal(await finish(cloud.speakCloud("text-0", 1)), true);
  assert.equal(fetches, 51);
  assert.equal(await finish(cloud.speakCloud("text-1", 1)), true);
  assert.equal(fetches, 52);
});

test("cloud TTS: network and HTTP failures return false", async () => {
  for (const fetchImpl of [
    async () => {
      throw new Error("offline");
    },
    async () => new Response("no", { status: 429 }),
    async () => new Response("no", { status: 502 }),
  ]) {
    cloud.resetCloudTtsForTests();
    globalThis.fetch = fetchImpl;
    assert.equal(await cloud.speakCloud("Falha", 1), false);
  }
});

test("cloud TTS: stopCloudSpeaking aborts an in-flight fetch", async () => {
  let fetchSignal;
  globalThis.fetch = async (url, init) => {
    fetchSignal = init.signal;
    return new Promise((resolve, reject) => {
      init.signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), {
        once: true,
      });
    });
  };
  const pending = cloud.speakCloud("Stop", 1);
  await flush();
  cloud.stopCloudSpeaking();
  assert.equal(await pending, false);
  assert.equal(fetchSignal.aborted, true);
});

test("cloud TTS: an external AbortSignal aborts the fetch and returns false", async () => {
  let fetchSignal;
  globalThis.fetch = async (url, init) => {
    fetchSignal = init.signal;
    return new Promise((resolve, reject) => {
      init.signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), {
        once: true,
      });
    });
  };
  const controller = new AbortController();
  const pending = cloud.speakCloud("Stop", 1, controller.signal);
  await flush();
  controller.abort();
  assert.equal(await pending, false);
  assert.equal(fetchSignal.aborted, true);
});
