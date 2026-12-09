/**
 * Staging API, asset, and health-split checks. No application code is modified.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { CHAT_TURN, REVIEW_SCENE, SEND_CHAT } from "/agent/repos/bica/scripts/chat-smoke.mjs";
import { ORIGIN, ROOT, SHA, VERSION, request, textOf } from "./lib.mjs";

mkdirSync(`${ROOT}/evidence`, { recursive: true });

const results = [];

function add(id, title, status, expected, actual, evidence) {
  results.push({ id, title, status, expected, actual, evidence });
  console.log(`${status} ${id} ${title}`);
}

async function healthSample(id, n = 30) {
  const rows = [];
  for (let i = 0; i < n; i++) {
    const res = await request("/api/health");
    let json = null;
    try {
      json = JSON.parse(textOf(res));
    } catch {
      json = { parseError: true };
    }
    rows.push({
      i,
      status: res.status,
      ms: Math.round(res.ms * 100) / 100,
      sha: json?.sha ?? null,
      version: json?.version ?? null,
      stage: json?.stage ?? null,
      ok: json?.ok ?? null,
      cacheControl: res.headers["cache-control"] ?? null,
      bytes: res.body.length,
      serverTiming: res.headers["server-timing"] ?? null,
      cfRay: res.headers["cf-ray"] ?? null,
    });
  }
  const counts = {};
  for (const r of rows) {
    const k = `${r.sha}|${r.version}`;
    counts[k] = (counts[k] || 0) + 1;
  }
  const bad = rows.filter(
    (r) =>
      r.status !== 200 ||
      r.ok !== true ||
      r.stage !== "staging" ||
      r.sha !== SHA ||
      r.version !== VERSION ||
      r.cacheControl !== "no-store",
  );
  const file = `${ROOT}/evidence/${id}-health.json`;
  writeFileSync(file, JSON.stringify({ counts, bad: bad.length, rows }, null, 2));
  const settled = bad.length === 0;
  add(
    id,
    id === "D01" ? "Health split, start" : "Health split, end",
    settled ? "PASS" : "FAIL",
    `30/30 sha ${SHA} version ${VERSION} stage staging cache-control no-store`,
    `counts ${JSON.stringify(counts)}; mismatches ${bad.length}`,
    `evidence/${id}-health.json`,
  );
  return settled;
}

function headerHas(res, name) {
  return Object.prototype.hasOwnProperty.call(res.headers, name);
}

async function apiSuite() {
  const pingGet = await request("/api/ping");
  const pingHead = await request("/api/ping", { method: "HEAD" });
  const healthPost = await request("/api/health", { method: "POST", body: "" });
  const pingPost = await request("/api/ping", { method: "POST", body: "" });
  const r07ok =
    pingGet.status === 204 &&
    pingGet.headers["cache-control"] === "no-store" &&
    pingGet.body.length === 0 &&
    pingHead.status === 204 &&
    pingHead.headers["cache-control"] === "no-store" &&
    healthPost.status === 405 &&
    (healthPost.headers.allow || "").includes("GET") &&
    (healthPost.headers.allow || "").includes("HEAD") &&
    healthPost.body.length === 0 &&
    pingPost.status === 405 &&
    pingPost.body.length === 0;
  add(
    "R07",
    "Health method and ping",
    r07ok ? "PASS" : "FAIL",
    "GET/HEAD /api/ping 204 no-store; POST /api/health and POST /api/ping 405 allow GET, HEAD, empty body",
    `ping GET ${pingGet.status} cc=${pingGet.headers["cache-control"]} bytes=${pingGet.body.length}; HEAD ${pingHead.status}; POST health ${healthPost.status} allow=${healthPost.headers.allow} bytes=${healthPost.body.length}; POST ping ${pingPost.status} allow=${pingPost.headers.allow}`,
    "evidence/R07.json",
  );
  writeFileSync(
    `${ROOT}/evidence/R07.json`,
    JSON.stringify(
      {
        pingGet: { status: pingGet.status, cc: pingGet.headers["cache-control"], bytes: pingGet.body.length },
        pingHead: { status: pingHead.status, cc: pingHead.headers["cache-control"] },
        healthPost: { status: healthPost.status, allow: healthPost.headers.allow, body: textOf(healthPost) },
        pingPost: { status: pingPost.status, allow: pingPost.headers.allow, body: textOf(pingPost) },
      },
      null,
      2,
    ),
  );

  const cspGet = await request("/api/csp-report");
  const cspPost = await request("/api/csp-report", {
    method: "POST",
    body: JSON.stringify({ "csp-report": { "document-uri": ORIGIN + "/", "violated-directive": "script-src" } }),
    headers: { "content-type": "application/csp-report" },
  });
  const big = "x".repeat(8193);
  const cspBig = await request("/api/csp-report", {
    method: "POST",
    body: big,
    headers: { "content-type": "application/csp-report" },
  });
  const r08ok =
    cspGet.status === 405 &&
    (cspGet.headers.allow || "").includes("POST") &&
    cspPost.status === 204 &&
    cspPost.headers["cache-control"] === "no-store" &&
    cspBig.status === 413;
  add(
    "R08",
    "CSP report",
    r08ok ? "PASS" : "FAIL",
    "GET 405 allow POST; small POST 204 no-store; 8193-byte POST 413",
    `GET ${cspGet.status} allow=${cspGet.headers.allow}; POST ${cspPost.status} cc=${cspPost.headers["cache-control"]}; big ${cspBig.status}`,
    "evidence/R08.json",
  );
  writeFileSync(
    `${ROOT}/evidence/R08.json`,
    JSON.stringify(
      {
        get: { status: cspGet.status, allow: cspGet.headers.allow, body: textOf(cspGet).slice(0, 200) },
        post: { status: cspPost.status, cc: cspPost.headers["cache-control"], body: textOf(cspPost).slice(0, 200) },
        big: { status: cspBig.status, bytes: cspBig.body.length },
      },
      null,
      2,
    ),
  );

  const unknown = await request("/api/does-not-exist");
  const unknownText = textOf(unknown);
  const r09ok = !unknownText.includes('"ok":true') && unknownText.includes("Page not found");
  add(
    "R09",
    "Unknown API path",
    r09ok ? "PASS" : "FAIL",
    "Not a health JSON ok:true body; body contains Page not found",
    `status ${unknown.status} hasPage=${unknownText.includes("Page not found")} hasOk=${unknownText.includes('"ok":true')}`,
    "evidence/R09.txt",
  );
  writeFileSync(`${ROOT}/evidence/R09.txt`, `status ${unknown.status}\n${unknownText.slice(0, 1500)}`);

  const gateHeaders = {
    "content-type": "application/json",
    "x-tsr-serverfn": "true",
    "sec-fetch-site": "same-origin",
    origin: ORIGIN,
  };
  const chat = await request(`/_serverFn/${SEND_CHAT}`, { method: "POST", body: CHAT_TURN, headers: gateHeaders });
  const review = await request(`/_serverFn/${REVIEW_SCENE}`, { method: "POST", body: CHAT_TURN, headers: gateHeaders });
  const r10ok =
    chat.status === 403 &&
    textOf(chat).includes("challenge_required") &&
    review.status === 403 &&
    textOf(review).includes("challenge_required");
  add(
    "R10",
    "Chat and review gates",
    r10ok ? "PASS" : "FAIL",
    "Both no-token POSTs are 403 and contain challenge_required",
    `chat ${chat.status} ${textOf(chat).slice(0, 180)}; review ${review.status} ${textOf(review).slice(0, 180)}`,
    "evidence/R10.json",
  );
  writeFileSync(
    `${ROOT}/evidence/R10.json`,
    JSON.stringify(
      {
        sendChat: SEND_CHAT,
        reviewScene: REVIEW_SCENE,
        chat: { status: chat.status, body: textOf(chat).slice(0, 500) },
        review: { status: review.status, body: textOf(review).slice(0, 500) },
      },
      null,
      2,
    ),
  );

  const sw = await request("/sw.js");
  const swText = textOf(sw);
  const manifest = await request("/manifest.webmanifest");
  let manifestJson = null;
  try {
    manifestJson = JSON.parse(textOf(manifest));
  } catch {
    manifestJson = null;
  }
  const r11ok =
    sw.status === 200 &&
    /javascript/.test(sw.headers["content-type"] || "") &&
    swText.includes("precache") &&
    manifest.status === 200 &&
    manifestJson &&
    typeof manifestJson.name === "string" &&
    Array.isArray(manifestJson.icons);
  add(
    "R11",
    "PWA shell assets",
    r11ok ? "PASS" : "FAIL",
    "sw.js 200 javascript containing precache; manifest 200 JSON with name and icons",
    `sw ${sw.status} ${sw.headers["content-type"]} precache=${swText.includes("precache")} bytes=${sw.body.length}; manifest ${manifest.status} name=${manifestJson?.name}`,
    "evidence/R11.json",
  );
  writeFileSync(
    `${ROOT}/evidence/R11.json`,
    JSON.stringify(
      {
        sw: {
          status: sw.status,
          type: sw.headers["content-type"],
          precache: swText.includes("precache"),
          bytes: sw.body.length,
          mentionsNewBulletin: swText.includes("radio-tempo-a2"),
          mentionsCiple: swText.includes("/ciple"),
        },
        manifest: { status: manifest.status, name: manifestJson?.name, icons: manifestJson?.icons?.length ?? null },
      },
      null,
      2,
    ),
  );

  const pages = {};
  let r13ok = true;
  for (const path of ["/", "/me", "/ciple"]) {
    const res = await request(path);
    const need = [
      "strict-transport-security",
      "x-frame-options",
      "x-content-type-options",
      "referrer-policy",
      "permissions-policy",
      "cross-origin-opener-policy",
      "content-security-policy",
    ];
    const missing = need.filter((h) => !headerHas(res, h));
    const csp = res.headers["content-security-policy"] || "";
    const xfo = res.headers["x-frame-options"] || "";
    const nosniff = (res.headers["x-content-type-options"] || "") === "nosniff";
    const nonce = csp.includes("nonce-");
    const frame = csp.includes("frame-src https://challenges.cloudflare.com");
    const ok = res.status === 200 && missing.length === 0 && xfo === "DENY" && nosniff && nonce && frame;
    if (!ok) r13ok = false;
    pages[path] = { status: res.status, missing, xfo, nosniff, nonce, frame };
  }
  add(
    "R13",
    "Security headers",
    r13ok ? "PASS" : "FAIL",
    "GET /, /me, and /ciple include HSTS, DENY, nosniff, referrer, permissions, COOP, nonce CSP with Turnstile frame-src",
    JSON.stringify(pages),
    "evidence/R13.json",
  );
  writeFileSync(`${ROOT}/evidence/R13.json`, JSON.stringify(pages, null, 2));

  const existing = ["/scenes/phone.jpg", "/scenes/street.jpg", "/scenes/padaria.jpg", "/scenes/terrace.jpg"];
  const existingRows = [];
  let r14ok = true;
  for (const path of existing) {
    const res = await request(path);
    const ok = res.status === 200 && (res.headers["content-type"] || "").startsWith("image/");
    if (!ok) r14ok = false;
    existingRows.push({ path, status: res.status, type: res.headers["content-type"], bytes: res.body.length });
  }
  add("R14", "Existing scene images", r14ok ? "PASS" : "FAIL", "Four existing scene jpgs are 200 image", JSON.stringify(existingRows), "evidence/R14.json");
  writeFileSync(`${ROOT}/evidence/R14.json`, JSON.stringify(existingRows, null, 2));

  const novel = ["texting.jpg", "phone-call.jpg", "centro-saude.jpg", "shared-table.jpg"];
  const novelRows = [];
  let p19ok = true;
  for (const name of novel) {
    const local = readFileSync(`/agent/repos/bica/public/scenes/${name}`);
    const res = await request(`/scenes/${name}`);
    const remoteHash = createHash("sha256").update(res.body).digest("hex");
    const localHash = createHash("sha256").update(local).digest("hex");
    const ok = res.status === 200 && (res.headers["content-type"] || "").startsWith("image/") && remoteHash === localHash;
    if (!ok) p19ok = false;
    novelRows.push({ name, status: res.status, type: res.headers["content-type"], bytes: res.body.length, match: remoteHash === localHash, sha256: remoteHash });
  }
  add(
    "P19",
    "Split scene images match checkout",
    p19ok ? "PASS" : "FAIL",
    "texting, phone-call, centro-saude, shared-table are 200 image and SHA-256 equals public/scenes",
    JSON.stringify(novelRows),
    "evidence/P19.json",
  );
  writeFileSync(`${ROOT}/evidence/P19.json`, JSON.stringify(novelRows, null, 2));

  const routes = [
    ["/ciple", 200],
    ["/ciple/listening", 200],
    ["/listen/radio-tempo-a2", 200],
    ["/listen/radio-noticias-a2", 200],
    ["/listen/radio-aviso-a2", 200],
    ["/listen/radio-tempo-b1", 200],
    ["/listen/radio-noticias-b1", 200],
    ["/listen/radio-cultura-b1", 200],
    ["/speak/escrita-mensagem", 200],
    ["/speak/escrita-email", 200],
    ["/speak/exame-identificacao", 200],
    ["/speak/exame-simulacao", 200],
    ["/speak/exame-atualidade", 200],
    ["/read/read-tarefa-postal", 200],
    ["/read/read-tarefa-mensagem", 200],
    ["/review", 200],
    ["/grammar/gram-b2-se-tivesse", 200],
    ["/grammar/gram-b2-condicional-composto", 200],
    ["/listen/does-not-exist", null],
  ];
  const routeRows = [];
  let routesOk = true;
  for (const [path, expect] of routes) {
    const res = await request(path);
    const body = textOf(res);
    const row = { path, status: res.status, bytes: res.body.length, serverTiming: res.headers["server-timing"] ?? null };
    if (path === "/listen/does-not-exist") {
      row.hasBulletin = body.includes("Bulletin not found");
      if (!row.hasBulletin) routesOk = false;
    } else if (res.status !== expect) routesOk = false;
    routeRows.push(row);
  }
  add(
    "P32a",
    "New routes respond",
    routesOk ? "PASS" : "FAIL",
    "New CIPLE, listen, speak, read, review, and grammar routes are HTTP 200. Unknown bulletin body contains Bulletin not found.",
    JSON.stringify(routeRows),
    "evidence/P32a.json",
  );
  writeFileSync(`${ROOT}/evidence/P32a.json`, JSON.stringify(routeRows, null, 2));

  async function scanBundles(needles, id, title) {
    const home = await request("/");
    const homeHtml = textOf(home);
    const entrySrcs = [...homeHtml.matchAll(/src="(\/assets\/[^"]+\.js)"/g)].map((m) => m[1]);
    const srcs = [...entrySrcs];
    const found = {};
    const seen = new Set();
    for (let i = 0; i < srcs.length; i++) {
      const src = srcs[i];
      if (seen.has(src)) continue;
      seen.add(src);
      const js = await request(src);
      const t = textOf(js);
      for (const n of needles) if (t.includes(n)) found[n] = src;
      if (i < entrySrcs.length) {
        for (const rel of t.match(/assets\/[A-Za-z0-9_.-]+\.js/g) || []) {
          const abs = `/${rel}`;
          if (!srcs.includes(abs)) srcs.push(abs);
        }
      }
    }
    const missing = needles.filter((n) => !found[n]);
    add(id, title, missing.length === 0 ? "PASS" : "FAIL", `JS referenced by / contains ${needles.join(", ")}`, `chunks ${srcs.length}; missing ${missing.join(", ") || "none"}`, `evidence/${id}.json`);
    writeFileSync(`${ROOT}/evidence/${id}.json`, JSON.stringify({ entrySrcs, chunks: srcs.length, missing, found }, null, 2));
  }

  await scanBundles(
    ["gram-a2-pronomes", "gram-b1-diminutivos", "gram-b2-mesoclase", "gram-c1-tempos-compostos", "a1-rotina", "read-bula", "service-pedir-nif", "b2-negociar", "Progress by Level"],
    "P25",
    "Deployed bundle still has the previous ids",
  );
  await scanBundles(
    ["radio-tempo-a2", "radio-cultura-b1", "escrita-mensagem", "escrita-email", "exame-identificacao", "exame-simulacao", "exame-atualidade", "read-tarefa-postal", "ciple-a2-listening", "Start with", "Ditado"],
    "P42",
    "Deployed bundle ids for this delta",
  );

  const stripComments = (html) => html.replace(/<!--[\s\S]*?-->/g, "");
  const written = await request("/ciple");
  const writtenBody = stripComments(textOf(written));
  const p43a =
    written.status === 200 &&
    writtenBody.includes("CIPLE A2 practice") &&
    writtenBody.includes("Locked until Level A2 is complete.") &&
    !writtenBody.includes("CIPLE A2 listening practice");
  add(
    "P43a",
    "SSR written set",
    p43a ? "PASS" : "FAIL",
    "GET /ciple 200 contains CIPLE A2 practice and the A2 lock, and does not contain CIPLE A2 listening practice",
    `status ${written.status} written=${writtenBody.includes("CIPLE A2 practice")} lock=${writtenBody.includes("Locked until Level A2 is complete.")} listeningHeading=${writtenBody.includes("CIPLE A2 listening practice")} bytes=${written.body.length}`,
    "evidence/P43.json",
  );

  const listening = await request("/ciple/listening");
  const listeningBody = stripComments(textOf(listening));
  const p43b =
    listening.status === 200 &&
    listeningBody.includes("CIPLE A2 listening practice") &&
    listeningBody.includes("Prática, não é o exame oficial") &&
    listeningBody.includes("Locked until Level A2 is complete.") &&
    !listeningBody.includes("CIPLE A2 practice");
  add(
    "P43b",
    "SSR listening set",
    p43b ? "PASS" : "FAIL",
    "GET /ciple/listening 200 contains the listening heading, the practice label, and the A2 lock, and does not contain CIPLE A2 practice",
    `status ${listening.status} listening=${listeningBody.includes("CIPLE A2 listening practice")} label=${listeningBody.includes("Prática, não é o exame oficial")} lock=${listeningBody.includes("Locked until Level A2 is complete.")} writtenHeading=${listeningBody.includes("CIPLE A2 practice")} bytes=${listening.body.length}`,
    "evidence/P43.json",
  );

  const unknownChild = await request("/ciple/not-a-set");
  const unknownChildBody = textOf(unknownChild);
  const p43c =
    unknownChildBody.includes("Page not found") &&
    !unknownChildBody.includes("CIPLE A2 listening practice") &&
    !unknownChildBody.includes("O talho");
  add(
    "P43c",
    "Unknown child under /ciple",
    p43c ? "PASS" : "FAIL",
    "GET /ciple/not-a-set contains Page not found and neither set (status may be 404)",
    `status ${unknownChild.status} notFound=${unknownChildBody.includes("Page not found")} listening=${unknownChildBody.includes("CIPLE A2 listening practice")} talho=${unknownChildBody.includes("O talho")}`,
    "evidence/P43.json",
  );

  const slash = await request("/ciple/");
  const slashBody = textOf(slash);
  const slashLoc = slash.headers.location || "";
  const p43d =
    (slash.status === 200 && slashBody.includes("CIPLE A2 practice") && !slashBody.includes("CIPLE A2 listening practice")) ||
    ((slash.status === 301 || slash.status === 302 || slash.status === 307 || slash.status === 308) &&
      (slashLoc === "/ciple" || slashLoc.endsWith("/ciple")));
  add(
    "P43d",
    "Index trailing slash",
    p43d ? "PASS" : "FAIL",
    "GET /ciple/ is 200 with the written heading, or a redirect to /ciple",
    `status ${slash.status} location=${slashLoc || "-"} written=${slashBody.includes("CIPLE A2 practice")} listening=${slashBody.includes("CIPLE A2 listening practice")}`,
    "evidence/P43.json",
  );

  const needHeaders = [
    "strict-transport-security",
    "x-frame-options",
    "x-content-type-options",
    "referrer-policy",
    "permissions-policy",
    "cross-origin-opener-policy",
    "content-security-policy",
  ];
  const listenMissing = needHeaders.filter((h) => !headerHas(listening, h));
  const listenCsp = listening.headers["content-security-policy"] || "";
  const p43e =
    listening.status === 200 &&
    listenMissing.length === 0 &&
    listening.headers["x-frame-options"] === "DENY" &&
    listening.headers["x-content-type-options"] === "nosniff" &&
    listenCsp.includes("nonce-") &&
    listenCsp.includes("frame-src https://challenges.cloudflare.com");
  add(
    "P43e",
    "Listening security headers",
    p43e ? "PASS" : "FAIL",
    "GET /ciple/listening has HSTS, DENY, nosniff, referrer, permissions, COOP, and a nonce CSP with Turnstile frame-src",
    `missing ${listenMissing.join(",") || "none"} xfo=${listening.headers["x-frame-options"]} nonce=${listenCsp.includes("nonce-")} frame=${listenCsp.includes("frame-src https://challenges.cloudflare.com")}`,
    "evidence/P43.json",
  );
  writeFileSync(
    `${ROOT}/evidence/P43.json`,
    JSON.stringify(
      {
        written: { status: written.status, bytes: written.body.length },
        listening: { status: listening.status, bytes: listening.body.length, missingHeaders: listenMissing },
        unknownChild: { status: unknownChild.status, snippet: unknownChildBody.slice(0, 400) },
        slash: { status: slash.status, location: slashLoc },
      },
      null,
      2,
    ),
  );

  const sql = await request("/migrations/0001_auth.sql");
  const sqlText = textOf(sql);
  const p26ok = !(sql.status === 200 && sqlText.includes("CREATE TABLE"));
  add("P26", "Deleted SQL is not an asset", p26ok ? "PASS" : "FAIL", "GET /migrations/0001_auth.sql is not 200 with CREATE TABLE", `status ${sql.status} create=${sqlText.includes("CREATE TABLE")}`, "evidence/P26.txt");
  writeFileSync(`${ROOT}/evidence/P26.txt`, `status ${sql.status}\n${sqlText.slice(0, 800)}`);

  const vid = "5bd844a8-4f81-4eda-a955-2739a929d3ce";
  const prevSha = "b7ee30d387bcfa88cde83d5841821996034b7b68";
  const hosts = [
    `https://${vid}-bica-staging.appelgriebsch.workers.dev/api/health`,
    `https://5bd844a8-bica-staging.appelgriebsch.workers.dev/api/health`,
    `https://bica-staging-5bd844a8.appelgriebsch.workers.dev/api/health`,
    `https://b7ee30d-bica-staging.appelgriebsch.workers.dev/api/health`,
  ];
  const hostRows = [];
  for (const url of hosts) {
    try {
      const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0", accept: "application/json" }, redirect: "manual" });
      const body = (await res.text()).slice(0, 180);
      hostRows.push({ url, status: res.status, body });
    } catch (err) {
      hostRows.push({ url, error: String(err.message || err) });
    }
  }
  const override = await request("/api/health", {
    headers: { "Cloudflare-Workers-Version-Overrides": `bica-staging="${vid}"` },
  });
  let overrideSha = null;
  try {
    overrideSha = JSON.parse(textOf(override)).sha;
  } catch {
    overrideSha = null;
  }
  const overrideOk = overrideSha === SHA;
  const hostsNotOld = hostRows.every((h) => h.status === 404 || !(h.body || "").includes(prevSha));
  add(
    "D03",
    "Previous version unreachable",
    overrideOk && hostsNotOld ? "PASS" : "FAIL",
    "Preview hosts do not serve b7ee30d; version override does not change the live sha away from 767b26e. Fact, not a product defect.",
    `override sha ${overrideSha}; hosts ${hostRows.map((h) => h.status || h.error).join(",")}`,
    "evidence/D03.json",
  );
  writeFileSync(`${ROOT}/evidence/D03.json`, JSON.stringify({ versionId: vid, hosts: hostRows, overrideSha, overrideStatus: override.status }, null, 2));
}

const cmd = process.argv[2] || "all";
if (cmd === "health-start") await healthSample("D01");
else if (cmd === "health-end") await healthSample("D02");
else if (cmd === "api") await apiSuite();
else {
  const ok = await healthSample("D01");
  if (!ok) {
    writeFileSync(`${ROOT}/evidence/api-results.json`, JSON.stringify(results, null, 2));
    console.error("BLOCKED: health did not settle on 767b26e");
    process.exit(2);
  }
  await apiSuite();
}
writeFileSync(`${ROOT}/evidence/api-results.json`, JSON.stringify(results, null, 2));
const failed = results.filter((r) => r.status === "FAIL");
if (failed.length) {
  console.error(`API failures: ${failed.map((f) => f.id).join(", ")}`);
  process.exitCode = 1;
}
