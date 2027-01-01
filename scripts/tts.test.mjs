import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, beforeEach, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";
import { setNavigator } from "./test-helpers.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
// Compile src/lib/tts.ts inside the repo so `react` resolves from node_modules.
const tmp = mkdtempSync(join(root, ".tts-test-"));
after(() => rmSync(tmp, { recursive: true, force: true }));
const src = readFileSync(join(root, "src/lib/tts.ts"), "utf8");
const out = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
writeFileSync(
  join(tmp, "utils.mjs"),
  ts.transpileModule(readFileSync(join(root, "src/lib/utils.ts"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText,
);
// Stand-in for @/lib/online: online = navigator.onLine, changes fired by the test.
globalThis.__onlineSubs = [];
writeFileSync(
  join(tmp, "online-stub.mjs"),
  `export const isOnline = () => globalThis.navigator?.onLine !== false;
   export const subscribeOnline = (fn) => globalThis.__onlineSubs.push(fn);`,
);
globalThis.__ttsEngine = "local";
globalThis.__cloudCalls = [];
globalThis.__cloudResult = true;
globalThis.__cloudImpl = null;
globalThis.__cloudStops = 0;
writeFileSync(
  join(tmp, "progress-store-stub.mjs"),
  `export const useProgress = { getState: () => ({ ttsEngine: globalThis.__ttsEngine }) };`,
);
writeFileSync(
  join(tmp, "tts-cloud-stub.mjs"),
  `export const speakCloud = (...args) => {
     globalThis.__cloudCalls.push(args);
     return globalThis.__cloudImpl ? globalThis.__cloudImpl(...args) : Promise.resolve(globalThis.__cloudResult);
   };
   export const stopCloudSpeaking = () => { globalThis.__cloudStops += 1; };`,
);
const compiled = out
  .replace('"@/lib/online"', '"./online-stub.mjs"')
  .replace('"@/lib/progress-store"', '"./progress-store-stub.mjs"')
  .replace('"@/lib/tts-cloud"', '"./tts-cloud-stub.mjs"')
  .replace('"@/lib/utils"', '"./utils.mjs"');
writeFileSync(join(tmp, "tts.mjs"), compiled);
const tts = await import(pathToFileURL(join(tmp, "tts.mjs")).href);

function voice(lang, name = lang, localService = true) {
  return { lang, name, localService };
}

/** Minimal speechSynthesis: `voices` can change, `fire()` sends voiceschanged. */
function mockSynth(voices) {
  const listeners = [];
  const spoken = [];
  const synth = {
    voices,
    getVoices: () => synth.voices,
    addEventListener: (type, fn) => type === "voiceschanged" && listeners.push(fn),
    fire: () => listeners.forEach((fn) => fn()),
    cancel() {},
    speak(u) {
      spoken.push(u);
      setTimeout(() => u.fire("end"), 0);
    },
    spoken,
  };
  const win = {};
  globalThis.window = {
    speechSynthesis: synth,
    addEventListener: (t, fn) => (win[t] = fn),
  };
  synth.win = win;
  return synth;
}

globalThis.SpeechSynthesisUtterance = class {
  constructor(text) {
    this.text = text;
    this.handlers = {};
  }
  addEventListener(type, fn) {
    this.handlers[type] = fn;
  }
  fire(type, event) {
    this.handlers[type]?.(event);
  }
};

beforeEach(() => {
  tts.resetPtVoiceForTests();
  globalThis.__ttsEngine = "local";
  globalThis.__cloudCalls = [];
  globalThis.__cloudResult = true;
  globalThis.__cloudImpl = null;
  globalThis.__cloudStops = 0;
  setNavigator({ onLine: true });
});

test("[pt-BR] only: no voice, never speaks, and reports failure", async () => {
  const s = mockSynth([voice("pt-BR")]);
  assert.equal(await tts.loadPtVoice(), null);
  assert.equal(tts.getPtVoiceStatus(), "none");
  assert.equal(await tts.speakPt("Olá"), "failed");
  assert.equal(s.spoken.length, 0);
});

test("[pt] generic: no voice", async () => {
  mockSynth([voice("pt")]);
  assert.equal(await tts.loadPtVoice(), null);
  assert.equal(tts.getPtVoiceStatus(), "none");
});

test("[pt_PT]: accepted after normalising", async () => {
  mockSynth([voice("pt_PT", "Joana")]);
  assert.equal((await tts.loadPtVoice())?.name, "Joana");
  assert.equal(tts.getPtVoiceStatus(), "ready");
});

test("[pt-BR, pt-PT]: pt-PT wins, local preferred, and it speaks with it", async () => {
  const s = mockSynth([
    voice("pt-BR", "Luciana"),
    voice("pt-PT", "Online PT", false),
    voice("PT-pt", "Joana", true),
  ]);
  assert.equal((await tts.loadPtVoice())?.name, "Joana");
  await tts.speakPt("Bom dia", 0.9);
  assert.equal(s.spoken[0].voice.name, "Joana");
  assert.equal(s.spoken[0].lang, "pt-PT");
  assert.equal(s.spoken[0].rate, 0.9);
});

test("empty list, then voiceschanged brings pt-PT", async () => {
  const s = mockSynth([]);
  const pending = tts.loadPtVoice();
  assert.equal(tts.getPtVoiceStatus(), "loading");
  s.voices = [voice("pt-PT", "Joana")];
  s.fire();
  assert.equal((await pending)?.name, "Joana");
  assert.equal(tts.getPtVoiceStatus(), "ready");
});

test("voiceschanged never fires: none after the timeout, late voice still enables", async () => {
  const s = mockSynth([]);
  const t0 = Date.now();
  assert.equal(await tts.loadPtVoice(), null);
  assert.ok(Date.now() - t0 >= tts.VOICE_TIMEOUT_MS - 50);
  assert.equal(tts.getPtVoiceStatus(), "none");
  s.voices = [voice("pt-PT", "Joana")];
  s.fire();
  assert.equal(tts.getPtVoiceStatus(), "ready");
  assert.equal((await tts.loadPtVoice())?.name, "Joana");
});

test("stopSpeaking resolves the pending utterance as stopped", async () => {
  const s = mockSynth([voice("pt-PT")]);
  s.speak = (u) => s.spoken.push(u); // never ends on its own
  const p = tts.speakPt("Olá");
  await new Promise((r) => setTimeout(r, 0));
  tts.stopSpeaking();
  assert.equal(await p, "stopped");
  assert.equal(s.spoken.length, 1);
});

// Guard (ADR 0006/0007/0008, epic #91): the tracked tree carries no xAI runtime
// call and no Grok platform chrome (M2 removed the chrome, ADR 0007; M3 swept
// the remaining UI/docs). The "Created with Grok" image attribution in
// THIRD-PARTY.md and about.tsx stays per ADR 0008 — these patterns do not match
// it. Allowlisted paths:
//   docs/adr/    ADR history mentions xAI/Grok (0001, 0006, 0007, 0008)
//   scripts/cloudflare-config.test.mjs  asserts the workflow has no secret names (regex literals)
const GUARD_EXCLUDE = [
  ".",
  ":!docs/adr/",
  ":!scripts/tts.test.mjs",
  ":!scripts/cloudflare-config.test.mjs",
];

function guardGrep(pattern, extraExcludes = []) {
  try {
    return execFileSync(
      "git",
      ["grep", "-n", "-I", "-E", pattern, "--", ...GUARD_EXCLUDE, ...extraExcludes],
      { cwd: root, encoding: "utf8" },
    );
  } catch (err) {
    if (err.status !== 1) throw err; // 1 = no match
    return "";
  }
}

test("no xAI runtime references (api.x.ai, XAI_API_KEY, xAI TTS) in the tracked tree", () => {
  assert.equal(guardGrep("api\\.x\\.ai|XAI_API_KEY|synthesizePt"), "");
});

test("no Grok platform chrome references outside docs/adr/", () => {
  assert.equal(guardGrep("og\\.grok\\.me|__grok|grokPwa|extensions\\.js|grok\\.com"), "");
});

test("offline: an online-only pt-PT voice counts as none; back online it is used", async () => {
  setNavigator({ onLine: false });
  const s = mockSynth([voice("pt-PT", "Online (Natural)", false)]);
  try {
    assert.equal(await tts.loadPtVoice(), null);
    assert.equal(tts.getPtVoiceStatus(), "none");
    await tts.speakPt("Olá");
    assert.equal(s.spoken.length, 0);
    globalThis.navigator.onLine = true;
    globalThis.__onlineSubs.forEach((fn) => fn());
    assert.equal(tts.getPtVoiceStatus(), "ready");
    // a local voice is fine offline
    globalThis.navigator.onLine = false;
    s.voices = [voice("pt-PT", "Joana", true)];
    s.fire();
    assert.equal(tts.getPtVoiceStatus(), "ready");
  } finally {
    delete globalThis.navigator;
  }
});

test("a speech error shows the notice (status none); cancel and not-allowed do not", async () => {
  const s = mockSynth([voice("pt-PT", "Joana")]);
  s.speak = (u) => {
    s.spoken.push(u);
    setTimeout(() => u.fire("error", { error: s.nextError }), 0);
  };
  s.nextError = "interrupted";
  await tts.speakPt("Olá");
  assert.equal(tts.getPtVoiceStatus(), "ready");
  s.nextError = "not-allowed"; // autoplay blocked before a gesture: not a missing voice
  await tts.speakPt("Olá");
  assert.equal(tts.getPtVoiceStatus(), "ready");
  s.nextError = "synthesis-failed";
  await tts.speakPt("Olá");
  assert.equal(tts.getPtVoiceStatus(), "none");
  s.fire(); // voices change → try again
  assert.equal(tts.getPtVoiceStatus(), "ready");
});

test("slow replay: speakPt with SLOW_RATE sets the utterance rate and keeps pt-PT voice/lang", async () => {
  const s = mockSynth([voice("pt-PT", "Joana")]);
  await tts.speakPt("Olá, tudo bem?", tts.SLOW_RATE);
  assert.equal(s.spoken.length, 1);
  assert.equal(s.spoken[0].rate, 0.5);
  assert.equal(s.spoken[0].rate, tts.SLOW_RATE);
  assert.equal(s.spoken[0].lang, "pt-PT");
  assert.equal(s.spoken[0].voice.name, "Joana");
});

test("rate pins (#122, ADR 0013): SLOW_RATE 0.5, /listen Slow 0.6, Windows SAPI steps", () => {
  assert.ok(tts.SLOW_RATE <= 0.5, `SLOW_RATE ${tts.SLOW_RATE} must be <= 0.5`);
  assert.ok(
    Math.trunc(10 * Math.log10(tts.SLOW_RATE)) <= -3,
    `SLOW_RATE must reach Windows SAPI step <= -3, got ${Math.trunc(10 * Math.log10(tts.SLOW_RATE))}`,
  );
  assert.equal(tts.LISTEN_SLOW_RATE, 0.6);
  assert.equal(Math.trunc(10 * Math.log10(tts.LISTEN_SLOW_RATE)), -2);
  assert.equal(tts.LISTEN_NATURAL_RATE, 0.96);
});

test("offline slow replay: a local pt-PT voice still speaks at SLOW_RATE with onLine=false", async () => {
  setNavigator({ onLine: false });
  const s = mockSynth([voice("pt-PT", "Joana", true)]);
  try {
    assert.equal((await tts.loadPtVoice())?.name, "Joana");
    await tts.speakPt("Olá", tts.SLOW_RATE);
    assert.equal(s.spoken.length, 1);
    assert.equal(s.spoken[0].rate, tts.SLOW_RATE);
    assert.equal(s.spoken[0].voice.localService, true);
  } finally {
    delete globalThis.navigator;
  }
});

test("cloud engine online: speakPt uses cloud audio instead of the local voice", async () => {
  globalThis.__ttsEngine = "cloud";
  const s = mockSynth([voice("pt-PT", "Joana")]);
  await tts.speakPt("Olá", 0.5);
  assert.equal(globalThis.__cloudCalls.length, 1);
  assert.equal(globalThis.__cloudCalls[0][0], "Olá");
  assert.equal(globalThis.__cloudCalls[0][1], 0.5);
  assert.ok(globalThis.__cloudCalls[0][2] instanceof AbortSignal);
  assert.equal(s.spoken.length, 0);
});

test("cloud engine offline: speakPt keeps the local Web Speech path", async () => {
  globalThis.__ttsEngine = "cloud";
  setNavigator({ onLine: false });
  const s = mockSynth([voice("pt-PT", "Joana", true)]);
  await tts.speakPt("Olá");
  assert.equal(globalThis.__cloudCalls.length, 0);
  assert.equal(s.spoken.length, 1);
});

test("cloud engine failure: speakPt falls back to the local voice", async () => {
  globalThis.__ttsEngine = "cloud";
  globalThis.__cloudResult = false;
  const s = mockSynth([voice("pt-PT", "Joana")]);
  assert.equal(await tts.speakPt("Olá"), "spoke");
  assert.equal(globalThis.__cloudCalls.length, 1);
  assert.equal(s.spoken.length, 1);
});

test("cloud engine failure without a local voice reports total failure", async () => {
  globalThis.__ttsEngine = "cloud";
  globalThis.__cloudResult = false;
  const s = mockSynth([voice("pt-BR")]);
  assert.equal(await tts.speakPt("Olá"), "failed");
  assert.equal(globalThis.__cloudCalls.length, 1);
  assert.equal(s.spoken.length, 0);
});

test("local engine: speakPt never calls the cloud endpoint", async () => {
  const s = mockSynth([voice("pt-PT", "Joana")]);
  assert.equal(await tts.speakPt("Olá"), "spoke");
  assert.equal(globalThis.__cloudCalls.length, 0);
  assert.equal(s.spoken.length, 1);
});

test("stopSpeaking: aborts cloud playback without starting a local fallback", async () => {
  globalThis.__ttsEngine = "cloud";
  const s = mockSynth([voice("pt-PT", "Joana")]);
  let resolveCloud;
  globalThis.__cloudImpl = (text, rate, signal) =>
    new Promise((resolve) => {
      resolveCloud = resolve;
      globalThis.__cloudSignal = signal;
    });
  const pending = tts.speakPt("Olá");
  await new Promise((resolve) => setTimeout(resolve, 0));
  tts.stopSpeaking();
  assert.equal(globalThis.__cloudSignal.aborted, true);
  resolveCloud(false);
  await pending;
  assert.equal(s.spoken.length, 0);
});

test("cloud chunking keeps short text and exact 500-character sentences intact", () => {
  assert.equal(tts.TTS_MAX_CHARS, 500);
  assert.deepEqual(tts.chunkTtsText("  Olá. Tudo bem?  "), ["Olá. Tudo bem?"]);
  assert.deepEqual(tts.chunkTtsText("   "), []);
  const first = `${"a".repeat(399)}.`;
  const exact = `${"b".repeat(98)}.`;
  const over = `${"c".repeat(99)}.`;
  assert.equal(first.length + 1 + exact.length, 500);
  assert.deepEqual(tts.chunkTtsText(`${first} ${exact}`), [`${first} ${exact}`]);
  assert.equal(first.length + 1 + over.length, 501);
  assert.deepEqual(tts.chunkTtsText(`${first} ${over}`), [first, over]);
});

test("cloud chunking wraps long sentences at whitespace without losing text", () => {
  const text = "palavra ".repeat(180).trim();
  const chunks = tts.chunkTtsText(text);
  assert.ok(chunks.length >= 3);
  assert.ok(chunks.every((chunk) => chunk.length > 0 && chunk.length <= 500));
  assert.equal(chunks.join(" "), text);
});

test("cloud chunking hard-caps an unbroken sentence", () => {
  assert.deepEqual(tts.chunkTtsText("x".repeat(1205)).map((chunk) => chunk.length), [500, 500, 205]);
});

test("cloud engine sends long text sequentially in chunks of at most 500 characters", async () => {
  globalThis.__ttsEngine = "cloud";
  const first = `${"a".repeat(499)}.`;
  const second = `${"b".repeat(499)}.`;
  const s = mockSynth([voice("pt-PT", "Joana")]);
  assert.equal(await tts.speakPt(`${first} ${second}`, 0.5), "spoke");
  assert.deepEqual(globalThis.__cloudCalls.map((call) => call[0]), [first, second]);
  assert.ok(globalThis.__cloudCalls.every((call) => call[0].length <= 500 && call[1] === 0.5));
  assert.equal(globalThis.__cloudCalls[0][2], globalThis.__cloudCalls[1][2]);
  assert.equal(s.spoken.length, 0);
});

test("cloud failure after a chunk falls back locally only for the remaining text", async () => {
  globalThis.__ttsEngine = "cloud";
  const first = `${"a".repeat(499)}.`;
  const second = `${"b".repeat(499)}.`;
  globalThis.__cloudImpl = () => Promise.resolve(globalThis.__cloudCalls.length === 1);
  const s = mockSynth([voice("pt-PT", "Joana")]);
  assert.equal(await tts.speakPt(`${first} ${second}`), "spoke");
  assert.equal(globalThis.__cloudCalls.length, 2);
  assert.equal(s.spoken.length, 1);
  assert.equal(s.spoken[0].text, second);
});

test("stopSpeaking between cloud chunks does not start a local fallback", async () => {
  globalThis.__ttsEngine = "cloud";
  const first = `${"a".repeat(499)}.`;
  const second = `${"b".repeat(499)}.`;
  const s = mockSynth([voice("pt-PT", "Joana")]);
  let resolveSecond;
  globalThis.__cloudImpl = (text, rate, signal) => {
    if (globalThis.__cloudCalls.length === 1) return Promise.resolve(true);
    return new Promise((resolve) => {
      resolveSecond = resolve;
      globalThis.__cloudSignal = signal;
    });
  };
  const pending = tts.speakPt(`${first} ${second}`);
  for (let index = 0; index < 10 && !resolveSecond; index += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  assert.ok(resolveSecond, "second chunk started");
  tts.stopSpeaking();
  resolveSecond(false);
  assert.equal(await pending, "stopped");
  assert.equal(s.spoken.length, 0);
});

test("local engine keeps long text in one utterance and never calls cloud", async () => {
  const text = `${"a".repeat(499)}. ${"b".repeat(499)}.`;
  const s = mockSynth([voice("pt-PT", "Joana")]);
  assert.equal(await tts.speakPt(text), "spoke");
  assert.equal(globalThis.__cloudCalls.length, 0);
  assert.equal(s.spoken.length, 1);
  assert.equal(s.spoken[0].text, text);
});
