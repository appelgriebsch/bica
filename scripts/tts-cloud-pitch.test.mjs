import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, beforeEach, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "rolldown";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".tts-cloud-pitch-test-"));
after(() => rmSync(tmp, { recursive: true, force: true }));

const bundle = await build({
  input: "tts-cloud-pitch-test-entry",
  cwd: root,
  write: false,
  platform: "node",
  resolve: { alias: { "@": join(root, "src") } },
  plugins: [
    {
      name: "tts-cloud-pitch-test-entry",
      resolveId: (id) => (id === "tts-cloud-pitch-test-entry" ? "\0tts-cloud-pitch-test-entry" : null),
      load: (id) =>
        id === "\0tts-cloud-pitch-test-entry"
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
Object.defineProperty(URL, "createObjectURL", {
  configurable: true,
  value: () => `blob:pitch-test-${++nextUrl}`,
});
Object.defineProperty(URL, "revokeObjectURL", {
  configurable: true,
  value: () => {},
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
  globalThis.fetch = async () => new Response(new Uint8Array([1, 2, 3]), { status: 200 });
});

test("cloud TTS slow playback preserves pitch so the voice does not shift down an octave", async () => {
  const pending = cloud.speakCloud("Bom dia", 0.5);
  const result = await finish(pending);
  assert.equal(result, true);
  const audio = MockAudio.instances[0];
  assert.equal(audio.playbackRate, 0.5);
  assert.equal(
    audio.preservesPitch,
    true,
    "slowed cloud audio must keep its natural pitch (preservesPitch = true)",
  );
});

test("cloud TTS normal-rate playback also preserves pitch", async () => {
  const pending = cloud.speakCloud("Boa tarde", 0.88);
  const result = await finish(pending);
  assert.equal(result, true);
  const audio = MockAudio.instances[0];
  assert.equal(audio.playbackRate, 0.88);
  assert.equal(
    audio.preservesPitch,
    true,
    "cloud audio played below rate 1 must keep its natural pitch (preservesPitch = true)",
  );
});
