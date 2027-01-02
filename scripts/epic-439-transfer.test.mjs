import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const tmp = mkdtempSync(join(root, ".epic-439-transfer-test-"));
after(() => rmSync(tmp, { recursive: true, force: true }));
const compiled = new Map();
function compile(file) {
  if (compiled.has(file)) return compiled.get(file);
  const dest = join(tmp, file.replace(/\W/g, "_") + ".mjs");
  compiled.set(file, dest);
  const out = ts
    .transpileModule(read(file), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    })
    .outputText.replace(/from "(@\/|\.\.?\/)([^"]+)"/g, (_, lead, path) => {
      const base = lead === "@/" ? `src/${path}` : join(dirname(file), lead + path);
      const dep = [".ts", ".tsx"].map((ext) => base + ext).find((file) => existsSync(join(root, file)));
      return `from "${pathToFileURL(compile(dep)).href}"`;
    });
  writeFileSync(dest, out);
  return dest;
}
const load = (file) => import(pathToFileURL(compile(file)).href);

function storageMock() {
  const disk = new Map();
  return {
    disk,
    getItem: (key) => (disk.has(key) ? disk.get(key) : null),
    setItem: (key, value) => disk.set(key, String(value)),
    removeItem: (key) => disk.delete(key),
  };
}

test("#439 W36: a ReceiveSession snapshot restores parts, failures and its original expiry", async () => {
  const T = await load("src/lib/transfer.ts");
  const original = new T.ReceiveSession(1000);
  original.collection = { sid: "ABCD", n: 2, parts: ["PAYLOAD", undefined] };
  original.failures = 2;
  const restored = new T.ReceiveSession(9999, original.snapshot());
  assert.equal(restored.expiresAt, original.expiresAt);
  assert.equal(restored.failures, 2);
  assert.deepEqual(restored.collection, original.collection);
  assert.equal(restored.add("BQ1:ABCD:1/2:PAYLOAD"), "duplicate");
});

test("#439 W36: sender pairing round-trips and expires without leaving ciphertext behind", async () => {
  const sessionStorage = storageMock();
  globalThis.window = { sessionStorage };
  const resume = await load("src/lib/transfer-resume.ts");
  const value = {
    session: {
      frames: ["BQ1:ABCD:1/1:PAYLOAD"],
      code: "ABCDEFGH",
      summary: "1 lesson",
      expiresAt: 1000,
    },
    part: 0,
    paused: true,
  };
  resume.saveSendResume(value);
  assert.deepEqual(resume.loadSendResume(500), value);
  assert.equal(resume.loadSendResume(1000), "expired");
  assert.equal(sessionStorage.disk.size, 0);
  resume.saveSendResume({ ...value, part: 2 });
  assert.equal(resume.loadSendResume(500), null);
});

test("#439 W36: scanned parts and the transfer-code draft round-trip and expire", async () => {
  const sessionStorage = storageMock();
  globalThis.window = { sessionStorage };
  const resume = await load("src/lib/transfer-resume.ts");
  const value = {
    view: "code",
    paused: false,
    foreign: false,
    expiresAt: 1000,
    session: {
      collection: { sid: "ABCD", n: 1, parts: ["PAYLOAD"] },
      failures: 1,
      expiresAt: 1000,
    },
    remote: null,
    codeDraft: "ABCD-EFGH",
  };
  resume.saveReceiveResume(value);
  assert.deepEqual(resume.loadReceiveResume("2026-01-01", 500), value);
  assert.equal(resume.loadReceiveResume("2026-01-01", 1000), "expired");
  assert.equal(sessionStorage.disk.size, 0);
});

test("#439 W36: a restored merge review validates the remote snapshot", async () => {
  const sessionStorage = storageMock();
  globalThis.window = { sessionStorage };
  const resume = await load("src/lib/transfer-resume.ts");
  const remote = {
    completed: {},
    xp: 0,
    streak: 0,
    lastStudyDate: null,
    cards: {},
    savedWords: {},
    floor: "A1",
  };
  const value = {
    view: "review",
    paused: false,
    foreign: false,
    expiresAt: 1000,
    session: null,
    remote,
    codeDraft: "",
  };
  resume.saveReceiveResume(value);
  assert.deepEqual(resume.loadReceiveResume("2026-01-01", 500), value);
  resume.saveReceiveResume({ ...value, remote: { ...remote, floor: "BOGUS" } });
  assert.equal(resume.loadReceiveResume("2026-01-01", 500), null);
});

test("#439 W36: send and receive routes restore before creating new work and clear on reset", () => {
  const send = read("src/routes/me_.send.tsx");
  assert.match(send, /loadSendResume\(\)/);
  assert.match(send, /restored === "expired" \? "expired" : restored \? "showing" : "making"/);
  assert.match(send, /view === "making" && !session/);
  assert.match(send, /saveSendResume\(\{ session, part, paused \}\)/);
  // W#14: no unmount cleanup — the resume survives a reload or remount.
  assert.doesNotMatch(send, /useEffect\(\(\) => \(\) => clearSendResume\(\), \[\]\)/);

  const receive = read("src/routes/me_.receive.tsx");
  assert.match(receive, /loadReceiveResume\(todayKey\(\)\)/);
  assert.match(receive, /new ReceiveSession\(Date\.now\(\), restoredValue\.session\)/);
  assert.match(receive, /saveReceiveResume\(\{[\s\S]*?codeDraft/);
  assert.match(receive, /clearReceiveResume\(\)/);
  assert.match(receive, /value=\{codeDraft\}/);
  assert.match(receive, /onValueChange=\{setCodeDraft\}/);
});
