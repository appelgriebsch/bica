/**
 * PR #305 (issue #293) against the repo encoder/decoder and staging UI.
 * Expectations are in test-run/test-plan.md (Q01–Q14). Application code is not modified.
 */
import { createRequire } from "node:module";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";
import jsQR from "jsqr";
import { ORIGIN, ROOT, UA } from "./lib.mjs";

const { chromium } = createRequire(import.meta.url)("/agent/repos/bica/node_modules/playwright/index.js");
const repo = "/agent/repos/bica";
const SHOTS = `${ROOT}/screenshots`;
mkdirSync(SHOTS, { recursive: true });
mkdirSync(`${ROOT}/evidence`, { recursive: true });

const results = [];
function add(id, title, status, expected, actual, evidence) {
  results.push({ id, title, type: "PR-focused", status, expected, actual, evidence });
  console.log(`${status} ${id} ${title}`);
}

const tmp = mkdtempSync(join(repo, "test-run/.compile-"));
const compiled = new Map();
function compile(file) {
  if (compiled.has(file)) return compiled.get(file);
  const dest = join(tmp, file.replace(/\W/g, "_") + ".mjs");
  compiled.set(file, dest);
  const out = ts
    .transpileModule(readFileSync(join(repo, file), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    })
    .outputText.replace(/from "(@\/|\.\.?\/)([^"]+)"/g, (_, lead, p) => {
      const base = lead === "@/" ? `src/${p}` : join(dirname(file), lead + p);
      const dep = [".ts", ".tsx"].map((e) => base + e).find((f) => existsSync(join(repo, f)));
      return `from "${pathToFileURL(compile(dep)).href}"`;
    });
  writeFileSync(dest, out);
  return dest;
}
const load = (file) => import(pathToFileURL(compile(file)).href);

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(list, seed) {
  const rand = mulberry32(seed);
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const CODE = "K7QM2X9A";
const enc = new TextEncoder();
const bytesOf = (value) => enc.encode(JSON.stringify(value));
const sameBytes = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

function payloadOf(frame) {
  return payloadOf.impl(frame);
}
payloadOf.impl = (frame) => frame.slice(frame.indexOf(":") + 1);

function assertFrames(name, frames) {
  const notes = [];
  let ok = true;
  frames.forEach((frame, i) => {
    const payload = payloadOf(frame);
    const header = frame.slice(0, frame.length - payload.length);
    if (payload.length > 520) {
      ok = false;
      notes.push(`${name} frame ${i + 1} payload ${payload.length}`);
    }
    if (frame.length > 535) {
      ok = false;
      notes.push(`${name} frame ${i + 1} total ${frame.length}`);
    }
    if (!payload.length) {
      ok = false;
      notes.push(`${name} frame ${i + 1} empty`);
    }
    if (i < frames.length - 1 && payload.length !== 520) {
      ok = false;
      notes.push(`${name} frame ${i + 1} payload ${payload.length} expected 520`);
    }
    if (!header.startsWith("BQ1:")) {
      ok = false;
      notes.push(`${name} bad header`);
    }
  });
  return { ok, notes, payloads: frames.map(payloadOf) };
}

async function roundTrip(T, payload, order) {
  const frames = await T.encodeTransfer(payload, CODE, "QR05");
  const session = new T.ReceiveSession();
  const adds = [];
  for (const frame of order(frames)) adds.push(session.add(frame));
  const joined = T.joined(session.collection);
  const concat = frames.map(payloadOf).join("");
  const decoded = await session.unlock(CODE);
  const original = bytesOf(payload);
  const back = bytesOf(decoded);
  return {
    frames,
    adds,
    joinedOk: joined === concat,
    byteOk: sameBytes(original, back),
    originalBytes: original.length,
    decodedBytes: back.length,
  };
}

const CHROME = "/usr/bin/google-chrome";

function cameraScript(avail) {
  return `(() => {
    window.__gum = [];
    window.__gumError = null;
    const avail = ${JSON.stringify(avail)};
    const md = navigator.mediaDevices || (navigator.mediaDevices = {});
    md.getUserMedia = async (constraints) => {
      let recorded;
      try { recorded = JSON.parse(JSON.stringify(constraints)); } catch (e) { recorded = String(e); }
      window.__gum.push(recorded);
      const video = (constraints && constraints.video) || {};
      const width = video.width || {};
      const height = video.height || {};
      const tooWide = (width.exact && width.exact > avail.width) || (width.min && width.min > avail.width);
      const tooTall = (height.exact && height.exact > avail.height) || (height.min && height.min > avail.height);
      if (tooWide || tooTall) {
        const err = new Error("Overconstrained");
        err.name = "OverconstrainedError";
        window.__gumError = err.name;
        throw err;
      }
      const w = Math.min(avail.width, width.max || avail.width);
      const h = Math.min(avail.height, height.max || avail.height);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
      const stream = canvas.captureStream(5);
      window.__gumStream = { w, h, tracks: stream.getVideoTracks().length };
      return stream;
    };
  })();`;
}

async function main() {
  const T = await load("src/lib/transfer.ts");
  payloadOf.impl = (frame) => {
    const parsed = T.parseFrame(frame);
    if (!parsed || parsed === "version") throw new Error(`unparsed frame ${frame.slice(0, 40)}`);
    return parsed.payload;
  };
  const Q = await load("src/lib/qr-scan.ts");
  const data = await load("src/data/curriculum.ts");
  const schema = await load("src/lib/transfer-schema.ts");
  const { todayKey } = await load("src/lib/utils.ts");
  const today = todayKey();

  const lessons = data.lessons;
  const smallSnap = {
    completed: {
      "a1-ola": { quizScore: 3, quizTotal: 4, xp: 14, completedAt: "2026-12-01T12:00:00.000Z" },
    },
    xp: 14,
    streak: 1,
    lastStudyDate: today,
    cards: {},
    floor: "A1",
    floorUpdatedAt: null,
  };
  const typicalSnap = {
    completed: {},
    xp: 80,
    streak: 4,
    lastStudyDate: today,
    cards: {},
    floor: "A2",
    floorUpdatedAt: null,
  };
  lessons.slice(0, 8).forEach((item, i) => {
    typicalSnap.completed[item.id] = {
      quizScore: 1,
      quizTotal: 4,
      xp: 10,
      completedAt: "2026-12-02T12:00:00.000Z",
    };
    void i;
  });
  data.catalogVocab().slice(0, 40).forEach((v, i) => {
    typicalSnap.cards[v.id] = { interval: 1, ease: 2, due: today, reps: 1, lapses: 0, lastGraded: today };
    void i;
  });
  const heavySnap = { completed: {}, xp: 98765, streak: 321, lastStudyDate: today, cards: {}, floor: "B2", floorUpdatedAt: "2026-12-01T00:00:00.000Z" };
  [...data.lessons, ...data.grammarDrills, ...data.radioBulletins, ...data.readingPieces, ...data.verbDesks].forEach((item, i) => {
    heavySnap.completed[item.id] = {
      quizScore: i % 5,
      quizTotal: 5,
      xp: 8 + (i % 5) * 2,
      completedAt: new Date(Date.UTC(2026, 0, 1 + (i % 300), i % 24, i % 60, 7, i % 1000)).toISOString(),
    };
  });
  data.catalogVocab().forEach((v, i) => {
    heavySnap.cards[v.id] = {
      interval: [1, 3, 7, 14, 30][i % 5],
      ease: 1 + (i % 5),
      due: schema.addDayKey(today, i % 31),
      reps: i % 40,
      lapses: i % 7,
    };
  });

  const small = { v: 1, snapshot: smallSnap };
  const typical = { v: 1, snapshot: typicalSnap };
  const heavy = { v: 1, snapshot: heavySnap };

  const smallTrip = await roundTrip(T, small, (frames) => frames.slice().reverse());
  const typicalTrip = await roundTrip(T, typical, (frames) => shuffle(frames, 305));
  const heavyFrames = await T.encodeTransfer(heavy, CODE, "HVY1");
  const heavyPerm = shuffle(heavyFrames, 293);
  const heavySession = new T.ReceiveSession();
  const heavyAdds = heavyPerm.map((frame) => heavySession.add(frame));
  const heavyJoined = T.joined(heavySession.collection) === heavyFrames.map(payloadOf).join("");
  const heavyDecoded = await heavySession.unlock(CODE);
  const heavyByte = sameBytes(bytesOf(heavy), bytesOf(heavyDecoded));

  const packs = {
    small: assertFrames("small", smallTrip.frames),
    typical: assertFrames("typical", typicalTrip.frames),
    heavy: assertFrames("heavy", heavyFrames),
  };
  const q01ok = T.PAYLOAD_CHARS === 520 && packs.small.ok && packs.typical.ok && packs.heavy.ok;
  add(
    "Q01",
    "Each frame payload is at most 520 characters",
    q01ok ? "PASS" : "FAIL",
    "PAYLOAD_CHARS is 520. Every payload is <= 520 and every frame is <= 535. Non-final frames are exactly 520.",
    JSON.stringify({
      payloadChars: T.PAYLOAD_CHARS,
      small: smallTrip.frames.map((f) => f.length),
      typical: typicalTrip.frames.map((f) => payloadOf(f).length),
      heavyPayloads: heavyFrames.map((f) => payloadOf(f).length),
      heavyTotals: heavyFrames.map((f) => f.length),
      notes: [...packs.small.notes, ...packs.typical.notes, ...packs.heavy.notes],
    }),
    "evidence/Q01.json",
  );

  const ids = heavyFrames.map((f) => T.parseFrame(f));
  const q02ok = heavyFrames.length === 28 && ids.every((f, i) => f && f.i === i + 1 && f.n === 28 && f.sid === ids[0].sid);
  add(
    "Q02",
    "Heaviest profile is exactly 28 frames",
    q02ok ? "PASS" : "FAIL",
    "encodeTransfer returns exactly 28 frames, indexes 1..28, one session id.",
    `frames ${heavyFrames.length}; sid ${ids[0]?.sid}; n ${ids[0]?.n}`,
    "evidence/Q02.json",
  );

  add(
    "Q03",
    "Small profile round trip",
    smallTrip.joinedOk && smallTrip.byteOk ? "PASS" : "FAIL",
    "Reassembled payload matches, and unlock JSON bytes match the original.",
    `frames ${smallTrip.frames.length}; joined ${smallTrip.joinedOk}; bytes ${smallTrip.originalBytes}=${smallTrip.decodedBytes} equal ${smallTrip.byteOk}`,
    "evidence/Q03.json",
  );
  add(
    "Q04",
    "Typical profile round trip",
    typicalTrip.joinedOk && typicalTrip.byteOk ? "PASS" : "FAIL",
    "Out-of-order typical profile unlocks to the same JSON bytes.",
    `frames ${typicalTrip.frames.length}; joined ${typicalTrip.joinedOk}; equal ${typicalTrip.byteOk}; adds ${typicalTrip.adds.join(",")}`,
    "evidence/Q04.json",
  );
  add(
    "Q05",
    "Heaviest profile round trip",
    heavyJoined && heavyByte && heavyFrames.length === 28 ? "PASS" : "FAIL",
    "Out-of-order heaviest profile, 28 frames, byte-exact unlock.",
    `frames ${heavyFrames.length}; joined ${heavyJoined}; equal ${heavyByte}; adds ${heavyAdds.filter((a, i, arr) => arr.indexOf(a) === i).join(",")}`,
    "evidence/Q05.json",
  );

  const q10ok = heavyAdds.every((a) => a === "new") && new Set(heavyPerm).size === heavyPerm.length && heavyJoined && heavyByte;
  add(
    "Q10",
    "Out-of-order frames reassemble",
    q10ok ? "PASS" : "FAIL",
    "Shuffled heaviest frames are all new, none repeated, joined payload matches, unlock bytes match.",
    `adds ${heavyAdds.join(",")}; unique ${new Set(heavyPerm).size}/${heavyPerm.length}; joined ${heavyJoined}; bytes ${heavyByte}`,
    "evidence/Q10.json",
  );

  const dupSession = new T.ReceiveSession();
  const dupAdds = [];
  for (const frame of smallTrip.frames) {
    dupAdds.push(dupSession.add(frame));
    dupAdds.push(dupSession.add(frame));
  }
  const held = dupSession.collection.parts.slice();
  const mutated = smallTrip.frames[0].slice(0, -1) + (smallTrip.frames[0].endsWith("A") ? "B" : "A");
  const conflict = dupSession.add(mutated);
  const unchanged = dupSession.collection.parts[0] === held[0];
  const dupDecoded = await dupSession.unlock(CODE);
  const dupByte = sameBytes(bytesOf(small), bytesOf(dupDecoded));
  const pairsOk = smallTrip.frames.every((_, i) => dupAdds[i * 2] === "new" && dupAdds[i * 2 + 1] === "duplicate");
  add(
    "Q11",
    "Duplicate frames do not corrupt the payload",
    pairsOk && conflict === "conflict" && unchanged && dupByte ? "PASS" : "FAIL",
    "Second copy is duplicate. A different payload is conflict and is not stored. Unlock bytes match.",
    `adds ${dupAdds.join(",")}; conflict ${conflict}; unchanged ${unchanged}; bytes ${dupByte}`,
    "evidence/Q11.json",
  );

  add(
    "Q12",
    "Scanning distance needs a two-phone test",
    "FLAGGED",
    "FLAGGED / manual. Do not judge whether about 10–20 cm is the right distance.",
    `HOLD_DISTANCE=${JSON.stringify(Q.HOLD_DISTANCE)}. No second phone was used. The distance is not judged.`,
    "evidence/Q12.json",
  );

  writeFileSync(
    `${ROOT}/evidence/Q01.json`,
    JSON.stringify({ payloadChars: T.PAYLOAD_CHARS, packs, counts: { small: smallTrip.frames.length, typical: typicalTrip.frames.length, heavy: heavyFrames.length } }, null, 2),
  );
  writeFileSync(`${ROOT}/evidence/Q02.json`, JSON.stringify({ count: heavyFrames.length, first: ids[0], last: ids.at(-1) }, null, 2));
  writeFileSync(`${ROOT}/evidence/Q03.json`, JSON.stringify({ frames: smallTrip.frames.length, joined: smallTrip.joinedOk, byteOk: smallTrip.byteOk }, null, 2));
  writeFileSync(`${ROOT}/evidence/Q04.json`, JSON.stringify({ frames: typicalTrip.frames.length, joined: typicalTrip.joinedOk, byteOk: typicalTrip.byteOk, adds: typicalTrip.adds }, null, 2));
  writeFileSync(`${ROOT}/evidence/Q05.json`, JSON.stringify({ frames: heavyFrames.length, joined: heavyJoined, byteOk: heavyByte }, null, 2));
  writeFileSync(`${ROOT}/evidence/Q10.json`, JSON.stringify({ adds: heavyAdds, unique: new Set(heavyPerm).size }, null, 2));
  writeFileSync(`${ROOT}/evidence/Q11.json`, JSON.stringify({ adds: dupAdds, conflict, unchanged, dupByte }, null, 2));
  writeFileSync(`${ROOT}/evidence/Q12.json`, JSON.stringify({ holdDistance: Q.HOLD_DISTANCE, judged: false }, null, 2));

  const { renderSVG } = await import("uqr");
  const imageFrames = [
    { name: "small", text: smallTrip.frames[0] },
    { name: "typical", text: typicalTrip.frames[Math.min(1, typicalTrip.frames.length - 1)] },
    { name: "heavy", text: heavyFrames.reduce((a, b) => (a.length >= b.length ? a : b)) },
  ];

  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-fake-ui-for-media-stream"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, userAgent: UA });
    const decoded = [];
    for (const item of imageFrames) {
      const svg = renderSVG(item.text, { border: 4, boostEcc: false, pixelSize: 8 });
      const result = await page.evaluate(async ({ svg, text }) => {
        const img = new Image();
        img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
        await img.decode();
        const scene = document.createElement("canvas");
        scene.width = 1920;
        scene.height = 1080;
        const sctx = scene.getContext("2d");
        sctx.fillStyle = "#fff";
        sctx.fillRect(0, 0, 1920, 1080);
        const qr = 800;
        sctx.imageSmoothingEnabled = false;
        sctx.drawImage(img, (1920 - qr) / 2, (1080 - qr) / 2, qr, qr);
        const w = scene.width;
        const h = scene.height;
        const crop = Math.min(w, h);
        const side = Math.min(960, crop);
        const out = document.createElement("canvas");
        out.width = out.height = side;
        const ctx = out.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(scene, (w - crop) / 2, (h - crop) / 2, crop, crop, 0, 0, side, side);
        const image = ctx.getImageData(0, 0, side, side);
        let bin = "";
        const chunk = 0x8000;
        for (let i = 0; i < image.data.length; i += chunk) {
          bin += String.fromCharCode.apply(null, image.data.subarray(i, i + chunk));
        }
        return { side, png: out.toDataURL("image/png"), b64: btoa(bin), width: side, height: side, textLength: text.length };
      }, { svg, text: item.text });
      const raw = Uint8ClampedArray.from(Buffer.from(result.b64, "base64"));
      const code = jsQR(raw, result.width, result.height, { inversionAttempts: "dontInvert" });
      const pngPath = `${SHOTS}/q06-${item.name}.png`;
      writeFileSync(pngPath, Buffer.from(result.png.split(",")[1], "base64"));
      decoded.push({
        name: item.name,
        side: result.side,
        match: code?.data === item.text,
        decodedLength: code?.data?.length ?? 0,
        expectedLength: item.text.length,
        png: `screenshots/q06-${item.name}.png`,
      });
    }
    const q06ok = decoded.every((d) => d.match && d.side === 960);
    add(
      "Q06",
      "Rendered QR decodes after a 960px-side downscale",
      q06ok ? "PASS" : "FAIL",
      "Small, typical, and longest heavy frames decode to the exact string after a 960px-side downscale.",
      JSON.stringify(decoded),
      decoded.map((d) => d.png).join(" "),
    );
    writeFileSync(`${ROOT}/evidence/Q06.json`, JSON.stringify(decoded, null, 2));

    async function cameraCase(id, title, avail, expected) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: UA });
      await context.addInitScript(cameraScript(avail));
      const cam = await context.newPage();
      const errors = [];
      cam.on("pageerror", (err) => errors.push(String(err.message || err)));
      await cam.goto(ORIGIN + "/me/receive", { waitUntil: "domcontentloaded", timeout: 45000 });
      await cam.getByRole("button", { name: "Allow camera" }).click({ timeout: 20000 });
      await cam.waitForTimeout(800);
      const state = await cam.evaluate(() => ({
        gum: window.__gum,
        err: window.__gumError,
        stream: window.__gumStream || null,
        text: document.body.innerText,
      }));
      const shot = `${SHOTS}/${id.toLowerCase()}.png`;
      await cam.screenshot({ path: shot });
      await context.close();
      return { state, errors, shot: `screenshots/${id.toLowerCase()}.png` };
    }

    const q07 = await cameraCase("Q07", "constraints", { width: 1920, height: 1080 });
    const call = q07.state.gum?.[0];
    const q07ok =
      q07.state.gum?.length === 1 &&
      call?.audio === false &&
      call?.video?.facingMode?.ideal === "environment" &&
      call?.video?.width?.ideal === 1280 &&
      call?.video?.width?.max === 1920 &&
      call?.video?.height?.ideal === 720 &&
      call?.video?.height?.max === 1080 &&
      q07.state.text.includes("The parts repeat in a loop.") &&
      q07.errors.length === 0;
    add(
      "Q07",
      "Camera constraints requested by Receive progress",
      q07ok ? "PASS" : "FAIL",
      "getUserMedia audio false, facingMode ideal environment, width ideal 1280 max 1920, height ideal 720 max 1080. Scanning opens.",
      JSON.stringify({ call, stream: q07.state.stream, errors: q07.errors, hasLoop: q07.state.text.includes("The parts repeat in a loop.") }),
      q07.shot,
    );

    async function fallback(id, title, avail) {
      const got = await cameraCase(id, title, avail);
      const blocked = /Camera scanning isn't available|Can't use the camera|camera was blocked/i.test(got.state.text);
      const ok = got.state.gum?.length === 1 && got.state.stream && !got.state.err && got.state.text.includes("Scanning") && !blocked && got.errors.length === 0;
      add(
        id,
        title,
        ok ? "PASS" : "FAIL",
        "getUserMedia resolves at the lower resolution and the scanning screen opens.",
        JSON.stringify({ stream: got.state.stream, err: got.state.err, blocked, errors: got.errors, heading: got.state.text.includes("Scanning") }),
        got.shot,
      );
      return got;
    }
    const q08 = await fallback("Q08", "Camera falls back when only 1280×720 is available", { width: 1280, height: 720 });
    const q09 = await fallback("Q09", "Camera falls back when only 640×480 is available", { width: 640, height: 480 });
    writeFileSync(`${ROOT}/evidence/Q07.json`, JSON.stringify({ call, errors: q07.errors }, null, 2));
    writeFileSync(`${ROOT}/evidence/Q08.json`, JSON.stringify(q08.state.stream, null, 2));
    writeFileSync(`${ROOT}/evidence/Q09.json`, JSON.stringify(q09.state.stream, null, 2));

    const sendContext = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: UA });
    const send = await sendContext.newPage();
    const sendErrors = [];
    send.on("pageerror", (err) => sendErrors.push(String(err.message || err)));
    await send.goto(ORIGIN + "/me/send", { waitUntil: "domcontentloaded", timeout: 45000 });
    let sendText = "";
    try {
      await send.getByText("about 10–20 cm").waitFor({ timeout: 60000 });
      sendText = await send.evaluate(() => document.body.innerText);
    } catch (err) {
      sendText = await send.evaluate(() => document.body.innerText);
      sendErrors.push(String(err.message || err));
    }
    await send.screenshot({ path: `${SHOTS}/q13-send.png` });
    const q13ok = sendText.includes("about 10\u201320 cm") && !/\d+ QR parts/.test(sendText) && sendErrors.filter((e) => !e.includes("Timeout")).length === 0;
    add(
      "Q13",
      "Distance sentence is on the send screen",
      q13ok ? "PASS" : "FAIL",
      "Visible text contains about 10–20 cm and not an N QR parts sentence.",
      JSON.stringify({ hasDistance: sendText.includes("about 10\u201320 cm"), errors: sendErrors, snippet: sendText.slice(0, 400) }),
      "screenshots/q13-send.png",
    );
    await sendContext.close();

    const q14text = q07.state.text;
    const scripts = await page.evaluate(async (origin) => {
      const urls = [...document.querySelectorAll("script[src]")].map((s) => s.src).filter((u) => u.startsWith(origin));
      const bodies = [];
      for (const url of urls) {
        const res = await fetch(url);
        bodies.push(await res.text());
      }
      return { urls: urls.length, joined: bodies.join("\n") };
    }, ORIGIN);
    // The receive page was a different document. Fetch its scripts from a fresh navigation already closed.
    const recv = await browser.newPage({ viewport: { width: 390, height: 844 }, userAgent: UA });
    await recv.goto(ORIGIN + "/me/receive", { waitUntil: "domcontentloaded", timeout: 45000 });
    const bundle = await recv.evaluate(async () => {
      const origin = location.origin;
      const hrefs = new Set(
        [...document.querySelectorAll("script[src], link[rel=modulepreload][href], link[href$='.js']")].map((el) => el.src || el.href),
      );
      let joined = document.documentElement.outerHTML;
      const queue = [...hrefs].filter((u) => u && u.startsWith(origin));
      const seen = new Set();
      while (queue.length && seen.size < 40) {
        const url = queue.shift();
        if (seen.has(url)) continue;
        seen.add(url);
        const body = await (await fetch(url)).text();
        joined += "\n" + body;
        for (const match of body.matchAll(/\/assets\/[A-Za-z0-9._-]+\.js/g)) {
          const next = origin + match[0];
          if (!seen.has(next)) queue.push(next);
        }
      }
      return {
        urls: seen.size,
        hasOther: joined.includes("shown on the other phone"),
        hasUnder: joined.includes("shown under the QR"),
      };
    });
    const q14ok =
      q14text.includes("The parts repeat in a loop.") &&
      !q14text.includes("shown under the QR") &&
      !q14text.includes("Still need parts") &&
      bundle.hasOther &&
      !bundle.hasUnder &&
      q07.errors.length === 0;
    add(
      "Q14",
      "Receive copy for the loop and the other phone",
      q14ok ? "PASS" : "FAIL",
      "Scanning shows the loop sentence, not Still need parts, and the bundle says shown on the other phone, never shown under the QR.",
      JSON.stringify({
        loop: q14text.includes("The parts repeat in a loop."),
        still: q14text.includes("Still need parts"),
        underOnScreen: q14text.includes("shown under the QR"),
        bundle,
      }),
      q07.shot,
    );
    writeFileSync(`${ROOT}/evidence/Q13.json`, JSON.stringify({ hasDistance: sendText.includes("about 10\u201320 cm"), errors: sendErrors }, null, 2));
    writeFileSync(`${ROOT}/evidence/Q14.json`, JSON.stringify({ bundle, loop: q14text.includes("The parts repeat in a loop.") }, null, 2));
    void scripts;
    await recv.close();
    await page.close();
  } finally {
    await browser.close();
  }
}

try {
  await main();
} catch (err) {
  add("Q99", "PR #305 harness aborted", "FAIL", "The QR harness finishes", String(err?.stack || err), "");
} finally {
  rmSync(tmp, { recursive: true, force: true });
  writeFileSync(`${ROOT}/evidence/pr305-results.json`, JSON.stringify(results, null, 2));
  const failed = results.filter((r) => r.status === "FAIL");
  if (failed.length) process.exitCode = 1;
}
