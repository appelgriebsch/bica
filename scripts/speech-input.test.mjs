/**
 * #83 (ADR 0020): spoken Conversas answers. Unit tests for the pt-PT
 * SpeechRecognition wrapper in src/lib/speech-input.ts (compiled with the
 * repo's typescript, like tts.test.mjs) plus source-level checks that the
 * /speak/$id composer keeps the typed input next to the mic button.
 */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, beforeEach, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".speech-input-test-"));
after(() => rmSync(tmp, { recursive: true, force: true }));
const src = readFileSync(join(root, "src/lib/speech-input.ts"), "utf8");
const out = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
writeFileSync(join(tmp, "speech-input.mjs"), out);
const si = await import(pathToFileURL(join(tmp, "speech-input.mjs")).href);

// ------------------------------------------------------------- mock browser

class MockRecognition {
  static instances = [];
  static startError = null;
  constructor() {
    this.lang = "";
    this.continuous = true;
    this.interimResults = false;
    this.maxAlternatives = 0;
    this.processLocally = false; // browsers default to false; #222 forces true
    this.onresult = null;
    this.onerror = null;
    this.onend = null;
    this.started = false;
    this.stopped = false;
    this.aborted = false;
    MockRecognition.instances.push(this);
  }
  start() {
    if (MockRecognition.startError) throw MockRecognition.startError;
    this.started = true;
  }
  stop() {
    if (this.stopped) return; // like the browser: a second stop is a no-op
    this.stopped = true;
    queueMicrotask(() => this.onend?.());
  }
  abort() {
    if (this.aborted) return;
    this.aborted = true;
    queueMicrotask(() => this.onend?.());
  }
  fireResult(resultIndex, results) {
    this.onresult?.({ resultIndex, results: { length: results.length, item: (i) => results[i] } });
  }
  fireError(code) {
    this.onerror?.({ error: code });
  }
  fireEnd() {
    this.onend?.();
  }
}

const res = (transcript, isFinal) => ({
  isFinal,
  length: 1,
  item: () => ({ transcript }),
  0: { transcript },
});

// No static available()/install() on this mock: the synchronous prototype
// rule decides support, so the mock must carry processLocally on its prototype.
MockRecognition.prototype.processLocally = false;

beforeEach(() => {
  MockRecognition.instances = [];
  MockRecognition.startError = null;
  si.resetSpeechInputForTests();
  globalThis.window = { SpeechRecognition: MockRecognition };
});

const tick = () => new Promise((r) => setTimeout(r, 0));

// ------------------------------------------------------------------ support

test("no SpeechRecognition on the device: unsupported, startSpeechInput refuses", async () => {
  delete globalThis.window;
  assert.equal(si.getSpeechInputSupport(), "unsupported");
  const r = await si.startSpeechInput({ onTranscript() {}, onError() {}, onEnd() {} });
  assert.equal(r.kind, "unsupported");
});

test("webkitSpeechRecognition (Safari) is accepted as the constructor", async () => {
  globalThis.window = { webkitSpeechRecognition: MockRecognition };
  assert.equal(si.getSpeechInputSupport(), "supported");
  const r = await si.startSpeechInput({ onTranscript() {}, onError() {}, onEnd() {} });
  assert.equal(r.kind, "session");
  r.session.stop();
});

// ------------------------------------------------------------------ session

test("a session pins pt-PT, on-device only, interim results, single-utterance, one alternative, and starts", async () => {
  const r = await si.startSpeechInput({ onTranscript() {}, onError() {}, onEnd() {} });
  assert.equal(r.kind, "session");
  const rec = MockRecognition.instances[0];
  assert.equal(rec.lang, "pt-PT");
  assert.equal(rec.lang, si.RECOGNITION_LANG);
  assert.equal(rec.processLocally, true, "#222: recognition must run on the device");
  assert.equal(rec.interimResults, true);
  assert.equal(rec.continuous, false);
  assert.equal(rec.maxAlternatives, 1);
  assert.equal(rec.started, true);
  r.session.stop();
});

test("a synchronous start exception is recoverable and a later tap can retry", async () => {
  MockRecognition.startError = new DOMException("denied", "NotAllowedError");
  const errors = [];
  const first = await si.startSpeechInput({
    onTranscript() {},
    onError: (code) => errors.push(code),
    onEnd() {},
  });
  assert.equal(first.kind, "start-failed");
  assert.deepEqual(errors, ["not-allowed"]);
  MockRecognition.startError = null;
  const second = await si.startSpeechInput({ onTranscript() {}, onError() {}, onEnd() {} });
  assert.equal(second.kind, "session");
  second.session.stop();
});

test("#222: a constructor without the processLocally attribute can never run on-device: unsupported synchronously, start refuses", async () => {
  globalThis.window = {
    SpeechRecognition: class {
      constructor() {
        this.lang = "";
        this.onresult = null;
        this.onerror = null;
        this.onend = null;
      }
      start() {}
      stop() {}
      abort() {}
    },
  };
  assert.equal(
    si.getSpeechInputSupport(),
    "unsupported",
    "no processLocally on the prototype: unsupported on first render, no tap",
  );
  const r = await si.startSpeechInput({ onTranscript() {}, onError() {}, onEnd() {} });
  assert.equal(r.kind, "unsupported", "no on-device recognition: no session, no audio anywhere");
});

test("#222: every start sets processLocally = true in the source, and the rule is commented", () => {
  assert.match(src, /rec\.processLocally = true/);
  assert.match(src, /processLocally/);
  assert.match(src, /on-device/i, "code comment states the on-device rule");
});

test("interim streams live; finals accumulate and replace the interim", async () => {
  const seen = [];
  const r = await si.startSpeechInput({
    onTranscript: (f, i) => seen.push([f, i]),
    onError() {},
    onEnd() {},
  });
  const rec = MockRecognition.instances[0];
  rec.fireResult(0, [res("ol", false)]);
  rec.fireResult(0, [res("olá ", false)]);
  rec.fireResult(0, [res("olá ", true)]);
  rec.fireResult(0, [res("olá ", true), res("tudo", false)]);
  rec.fireResult(0, [res("olá ", true), res("tudo bem?", true)]);
  assert.deepEqual(seen, [
    ["", "ol"],
    ["", "olá "],
    ["olá ", ""],
    ["olá ", "tudo"],
    ["olá tudo bem?", ""],
  ]);
  r.session.stop();
});

test("stop() stops recognition and ends the session exactly once", async () => {
  let ends = 0;
  const r = await si.startSpeechInput({ onTranscript() {}, onError() {}, onEnd: () => ends++ });
  const rec = MockRecognition.instances[0];
  r.session.stop();
  r.session.stop(); // idempotent: a second stop must not end anything twice
  assert.equal(rec.stopped, true);
  await tick();
  assert.equal(ends, 1);
});

test("starting a second session aborts the first", async () => {
  const r1 = await si.startSpeechInput({ onTranscript() {}, onError() {}, onEnd() {} });
  await si.startSpeechInput({ onTranscript() {}, onError() {}, onEnd() {} });
  assert.equal(MockRecognition.instances[0].aborted, true);
  assert.equal(MockRecognition.instances[1].started, true);
  r1.session.stop();
  await tick();
});

// ------------------------------------------------------------------- errors

test("language-not-supported: error surfaces and support flips to unsupported (sticky)", async () => {
  const errors = [];
  await si.startSpeechInput({ onTranscript() {}, onError: (c) => errors.push(c), onEnd() {} });
  const rec = MockRecognition.instances[0];
  assert.equal(si.getSpeechInputSupport(), "supported");
  rec.fireError("language-not-supported");
  assert.deepEqual(errors, ["language-not-supported"]);
  assert.equal(si.getSpeechInputSupport(), "unsupported");
  si.resetSpeechInputForTests();
  assert.equal(si.getSpeechInputSupport(), "supported");
});

test("service-not-allowed is also fatal; not-allowed is not", async () => {
  const errors = [];
  await si.startSpeechInput({ onTranscript() {}, onError: (c) => errors.push(c), onEnd() {} });
  MockRecognition.instances[0].fireError("not-allowed");
  assert.deepEqual(errors, ["not-allowed"]);
  assert.equal(si.getSpeechInputSupport(), "supported");
  MockRecognition.instances[0].fireError("service-not-allowed");
  assert.equal(si.getSpeechInputSupport(), "unsupported");
});

test("no-speech and aborted end the session quietly (no error callback)", async () => {
  const errors = [];
  let ends = 0;
  await si.startSpeechInput({
    onTranscript() {},
    onError: (c) => errors.push(c),
    onEnd: () => ends++,
  });
  const rec = MockRecognition.instances[0];
  rec.fireError("no-speech");
  rec.fireEnd();
  rec.fireError("aborted");
  assert.deepEqual(errors, []);
  assert.equal(ends, 1);
});

test("network / audio-capture errors surface without flipping support", async () => {
  const errors = [];
  await si.startSpeechInput({ onTranscript() {}, onError: (c) => errors.push(c), onEnd() {} });
  const rec = MockRecognition.instances[0];
  rec.fireError("network");
  rec.fireError("audio-capture");
  assert.deepEqual(errors, ["network", "audio-capture"]);
  assert.equal(si.getSpeechInputSupport(), "supported");
});

// ------------------------------------------------- source-level wiring (#83)

const read = (f) => readFileSync(join(root, f), "utf8");

test("the /speak/$id composer keeps the typed input and adds the mic button beside it", () => {
  const page = read("src/routes/speak/$id.tsx");
  assert.match(
    page,
    /import \{ MicButton, NO_SPEECH_NOTE[^}]*\} from "@\/components\/mic-button";/,
  );
  assert.match(page, /<input[\s\S]{0,200}?id="line"/, "typed input must stay");
  assert.match(page, /<MicButton[\s\S]{0,200}?onChange=\{setDraft\}/, "mic streams into the draft");
  const start = page.indexOf('id="line"');
  const input = page.slice(start, page.indexOf("/>", start)).replace(/\s+/g, " ");
  assert.match(
    input,
    /placeholder=\{ phase === "preparing" \? "Preparing speech…" : phase === "ready" \? "Tap the mic to speak" : listening \? "A ouvir…" : "Write in Portuguese…" \}/,
  );
  // the mic is not inside the online-only send button: recognition is a local capability
  const form = page.slice(page.indexOf("<form"));
  assert.ok(
    form.indexOf("<MicButton") < form.indexOf("<OnlineOnly"),
    "mic before the OnlineOnly gate",
  );
});

test("mic-button.tsx follows the no-on-device-recognition pattern (#222): mic hidden, one-line reason, typing stays", () => {
  const btn = read("src/components/mic-button.tsx");
  assert.match(btn, /export const NO_SPEECH_NOTE =/);
  assert.match(
    btn,
    /if \(unsupported\) return null/,
    "no on-device pt-PT: the microphone is hidden",
  );
  assert.match(btn, /on-device/i, "the reason says why (on-device)");
  assert.match(btn, /aria-pressed=\{listening \|\| undefined\}/);
  assert.match(btn, /announce\("Listening…"\)/);
  // a superseded (aborted) session's onEnd must not end the live one (#149 review)
  assert.match(btn, /if \(session\.current !== s\) return;/);
  // #309 review: a gen-bumped (superseded) start releases the pending lock, so
  // the mic can never be left permanently inert
  assert.match(btn, /if \(myGen !== gen\.current\) \{\s*(?:if \(result\.kind === "session"\) result\.session\.stop\(\);\s*)?return;/);
  assert.match(btn, /finally\s*\{[\s\S]*?pending\.current = false;/);
  assert.match(btn, /result\.kind === "start-failed"/);
});

test("#222: the composer shows the one-line reason and the You page states the on-device rule", () => {
  const page = read("src/routes/speak/$id.tsx");
  assert.match(
    page,
    /import \{ MicButton, NO_SPEECH_NOTE[^}]*\} from "@\/components\/mic-button";/,
  );
  assert.match(page, /useSpeechInputSupport/);
  assert.match(
    page,
    /NO_SPEECH_NOTE/,
    "one-line reason next to the composer when the mic is hidden",
  );
  const me = read("src/routes/me.tsx");
  assert.match(me, /on this device only/i, "You page states the on-device speech rule");
  assert.match(me, /no audio/i);
});
