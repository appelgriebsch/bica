/**
 * #28 against the built Worker (`bun run build:cf`, then BICA_BUILT=1): runs
 * it under `wrangler dev` (local workerd, no account) and probes over HTTP.
 * Security headers + nonce CSP on HTML, manifest name, server-function status
 * codes, the CSP report sink, and `/` rendering the home page (not Not Found).
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { request as httpRequest } from "node:http";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { SONNER_STYLE_HASHES, STATIC_SECURITY_HEADERS } from "../src/lib/security-headers.mjs";
import { buildOutput } from "./build-output.mjs";
import { resolveBuildShaFull } from "./build-sha.mjs";
import { CHAT_TURN, REVIEW_SCENE, REVIEW_TURN, SEND_CHAT } from "./chat-smoke.mjs";

const skip = !process.env.BICA_BUILT && "set BICA_BUILT=1 after bun run build:cf";
const root = fileURLToPath(new URL("..", import.meta.url));
const HOST = "staging-bica.appelgriebsch.workers.dev";
const PROD_HOST = "bica.appelgriebsch.org";
// What the TanStack client (seroval) sends for `{ data: undefined }`.
const NO_DATA = '{"t":{"t":10,"i":0,"p":{"k":["data"],"v":[{"t":2,"s":1}]},"o":0},"f":127,"m":[]}';

let base, proc, state, prodBase, prodProc, prodState;

const freePort = () =>
  new Promise((resolve) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });

function spawnWorker(port, inspectorPort, dir, extraVars) {
  return spawn(
    "node_modules/.bin/wrangler",
    [
      "dev",
      "--config",
      "wrangler.local.toml",
      "--ip",
      "127.0.0.1",
      "--port",
      String(port),
      // CI probes only 9229. Two dev servers started together both take it.
      "--inspector-port",
      String(inspectorPort),
      "--persist-to",
      dir,
      "--show-interactive-dev-session=false",
      // #35: fake key + Cloudflare's always-fails Turnstile test secret, so
      // sendChat reaches the gate (and can never reach Mistral).
      "--var",
      "MISTRAL_API_KEY:sk-test-not-a-real-key",
      "--var",
      "TURNSTILE_SECRET_KEY:2x0000000000000000000000000000000AA",
      "--var",
      "CHAT_SESSION_SECRET:built-test-session-secret-0123456789",
      "--var",
      "TURNSTILE_HOSTNAMES:staging-bica.appelgriebsch.workers.dev",
      ...extraVars.flatMap((v) => ["--var", v]),
    ],
    { cwd: root, stdio: ["ignore", "pipe", "pipe"], detached: true },
  );
}

async function waitForPing(child, url) {
  let log = "";
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  for (let i = 0; i < 120; i++) {
    const ok = await fetch(`${url}/api/ping`).then(
      (r) => r.status === 204,
      () => false,
    );
    if (ok) return;
    if (child.exitCode != null) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`wrangler dev did not start:\n${log.slice(-4000)}`);
}

function httpGet(url, headers) {
  const u = new URL(url);
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      { hostname: "127.0.0.1", port: u.port, path: `${u.pathname}${u.search}`, headers },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () =>
          resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString("utf8") }),
        );
      },
    );
    req.on("error", reject);
    req.end();
  });
}

before(async () => {
  if (skip) return;
  const [port, prodPort, inspector, prodInspector] = await Promise.all([
    freePort(),
    freePort(),
    freePort(),
    freePort(),
  ]);
  state = mkdtempSync(join(tmpdir(), "bica-wd-"));
  prodState = mkdtempSync(join(tmpdir(), "bica-wd-"));
  base = `http://127.0.0.1:${port}`;
  prodBase = `http://127.0.0.1:${prodPort}`;
  // Assign before the wait so after() can kill a worker that never becomes ready.
  // The local config does not load [env.*.vars]; pass each env's CSP flip.
  proc = spawnWorker(port, inspector, state, [
    `BICA_STAGE:staging`,
    `PUBLIC_HOSTNAME:${HOST}`,
    "CSP_ENFORCE:1",
  ]);
  prodProc = spawnWorker(prodPort, prodInspector, prodState, [
    "BICA_STAGE:production",
    `PUBLIC_HOSTNAME:${PROD_HOST}`,
    "CSP_ENFORCE:1",
  ]);
  await Promise.all([waitForPing(proc, base), waitForPing(prodProc, prodBase)]);
});

after(() => {
  for (const child of [proc, prodProc]) {
    if (child) {
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch {
        // already gone
      }
    }
  }
  if (state) rmSync(state, { recursive: true, force: true });
  if (prodState) rmSync(prodState, { recursive: true, force: true });
});

const get = (path, headers = {}) =>
  fetch(base + path, {
    headers: { host: HOST, accept: "text/html", ...headers },
    redirect: "manual",
  });

const callFn = (id, body, headers = {}) =>
  fetch(`${base}/_serverFn/${id}`, {
    method: "POST",
    body,
    headers: {
      "x-tsr-serverfn": "true",
      "content-type": "application/json",
      "sec-fetch-site": "same-origin",
      origin: base,
      ...headers,
    },
  });

for (const path of ["/", "/me", "/practice"]) {
  test(`${path}: security headers and a nonce CSP matching every script`, { skip }, async () => {
    const res = await get(path);
    assert.equal(res.status, 200);
    for (const [k, v] of Object.entries(STATIC_SECURITY_HEADERS)) {
      assert.equal(res.headers.get(k), v, k);
    }
    const csp = res.headers.get("content-security-policy");
    assert.ok(csp, "enforced CSP");
    assert.equal(res.headers.get("content-security-policy-report-only"), null);
    const nonce = /'nonce-([^']+)'/.exec(csp)?.[1];
    assert.ok(nonce);
    assert.match(csp, /worker-src 'self'/);
    assert.match(csp, /frame-ancestors 'none'/);
    // #428: the enforced CSP pins sonner's injected <style> hashes.
    for (const h of SONNER_STYLE_HASHES) {
      assert.ok(csp.includes(`'sha256-${h}'`), `style-src-elem missing 'sha256-${h}'`);
    }
    const html = await res.text();
    const scripts = html.match(/<script\b[^>]*>/g) ?? [];
    assert.ok(scripts.length >= 2, "inline + module scripts present");
    for (const tag of scripts) assert.ok(tag.includes(`nonce="${nonce}"`), tag);
    assert.doesNotMatch(html, /Grok App/);
    // Zod's eval probe is off before any module script runs (no CSP eval report).
    const jitless = html.indexOf("__zod_globalConfig={jitless:true}");
    assert.ok(jitless > 0 && jitless < html.indexOf('type="module"'), "zod jitless first");
  });
}

// Staging smoke probes with `curl -I`; HEAD must carry the same headers as GET.
for (const path of ["/", "/me"]) {
  test(`HEAD ${path}: same security headers and nonce CSP as GET`, { skip }, async () => {
    const res = await fetch(base + path, {
      method: "HEAD",
      headers: { host: HOST, accept: "text/html" },
      redirect: "manual",
    });
    assert.equal(res.status, 200);
    for (const [k, v] of Object.entries(STATIC_SECURITY_HEADERS)) {
      assert.equal(res.headers.get(k), v, k);
    }
    assert.match(res.headers.get("content-security-policy") ?? "", /'nonce-[^']+'/);
    assert.equal(res.headers.get("content-security-policy-report-only"), null);
  });
}

test(
  "/ renders the home page, not the Not Found fallback; unknown paths 404",
  { skip },
  async () => {
    const home = await (await get("/")).text();
    assert.doesNotMatch(home, /<p>Not Found<\/p>/);
    assert.match(home, /<title>Bica<\/title>/);
    assert.equal((await get("/nope-404")).status, 404);
  },
);

test("each response gets a fresh nonce", { skip }, async () => {
  const a = (await get("/")).headers.get("content-security-policy");
  const b = (await get("/")).headers.get("content-security-policy");
  assert.notEqual(a, b);
});

test("#55: production enforces the CSP", { skip }, async () => {
  const res = await fetch(`${prodBase}/`, {
    headers: { host: PROD_HOST, accept: "text/html" },
  });
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-security-policy") ?? "", /'nonce-[^']+'/);
  assert.equal(res.headers.get("content-security-policy-report-only"), null);
});

test("static assets get the _headers security headers", { skip }, async () => {
  const res = await get("/favicon.svg", { accept: "*/*" });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("x-frame-options"), "DENY");
});

test(
  "#51: one build serves both public hosts; health sha matches the injected id",
  { skip },
  async () => {
    // This suite does not rebuild. The sha matches when this process sees the same
    // BICA_BUILD_SHA / git HEAD / GITHUB_SHA the build used (CI builds, then tests).
    // The about page's short SHA is checked in about.test.mjs against the built JS.
    const full = resolveBuildShaFull();
    for (const [origin, stage, publicHost] of [
      [base, "staging", HOST],
      [prodBase, "production", PROD_HOST],
    ]) {
      const health = await fetch(`${origin}/api/health`);
      assert.equal(health.status, 200, stage);
      assert.equal(health.headers.get("cache-control"), "no-store", stage);
      assert.equal(health.headers.get("content-type"), "application/json; charset=utf-8", stage);
      // #73: the local config has no CF_VERSION_METADATA binding, so the
      // version falls back to "dev".
      assert.equal(
        await health.text(),
        JSON.stringify({ ok: true, stage, sha: full, version: "dev" }),
        stage,
      );
      // A different Host must not override the wrangler var.
      const page = await httpGet(`${origin}/`, {
        host: "not-the-public.example",
        accept: "text/html",
      });
      assert.equal(page.status, 200, stage);
      assert.match(
        page.body,
        new RegExp(`property="og:image" content="https://${publicHost}/og\\.jpg"`),
        stage,
      );
      // The manifest is a static file (public/manifest.webmanifest): served from
      // assets with the pinned id "/", identical on every host.
      const manifest = await httpGet(`${origin}/manifest.webmanifest`, {
        host: "not-the-public.example",
        accept: "*/*",
      });
      assert.equal(manifest.status, 200, stage);
      assert.equal(JSON.parse(manifest.body).id, "/", stage);
    }
  },
);

function shareMeta(html) {
  const byKey = new Map();
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const key = tag.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase();
    if (!key) continue;
    const content = tag.match(/\bcontent\s*=\s*["']([^"']*)["']/i)?.[1] ?? "";
    const list = byKey.get(key);
    if (list) list.push(content);
    else byKey.set(key, [content]);
  }
  return byKey;
}

test("#62: document share tags survive and stay on this stage's host", { skip }, async () => {
  for (const [origin, host, other] of [
    [base, HOST, PROD_HOST],
    [prodBase, PROD_HOST, HOST],
  ]) {
    const page = await httpGet(`${origin}/`, { host, accept: "text/html" });
    assert.equal(page.status, 200, host);
    const meta = shareMeta(page.body);
    const one = (key) => {
      const values = meta.get(key) ?? [];
      assert.equal(values.length, 1, `${host} ${key}`);
      return values[0];
    };
    assert.equal(one("twitter:card"), "summary_large_image", host);
    assert.equal(one("twitter:title"), "Bica", host);
    const image = one("twitter:image");
    assert.equal(image, `https://${host}/og.jpg`, host);
    assert.equal(one("og:image"), image, host);
    assert.equal(one("og:type"), "website", host);
    // No x:game:* feed-card tags any more (ADR 0007).
    assert.equal(meta.get("x:game:image"), undefined, host);
    for (const [key, values] of meta) {
      if (!/^(?:og:|twitter:|x:game:)/.test(key)) continue;
      // ponytail: a legitimately repeated OGP key (a second og:image, og:locale:alternate)
      // fails here on purpose; allowing one would need an allow-list.
      assert.equal(values.length, 1, `${host} ${key}`);
      for (const content of values) assert.equal(content.includes(other), false, `${host} ${key}`);
    }
  }
});

test("#51 W-1: the precached shell bakes no public host", { skip }, () => {
  const shell = readFileSync(join(root, buildOutput().publicDir, "_shell"), "utf8");
  assert.equal(shell.includes('property="og:image"'), false);
  assert.equal(shell.includes("staging-bica.appelgriebsch.workers.dev"), false);
  assert.equal(shell.includes("bica.appelgriebsch.org"), false);
});

test("the static manifest is served at /manifest.webmanifest and named Bica", { skip }, async () => {
  const res = await get("/manifest.webmanifest", { accept: "*/*" });
  assert.equal(res.status, 200);
  const manifest = await res.json();
  assert.equal(manifest.name, "Bica");
  assert.equal(manifest.short_name, "Bica");
  assert.equal(manifest.id, "/");
  assert.equal(manifest.background_color, "#f3eee6");
  assert.equal(manifest.theme_color, "#1E4D73");
  assert.ok(manifest.icons.some((i) => i.src === "/icon-192.png" && i.purpose === undefined));
  assert.ok(manifest.icons.some((i) => i.src === "/icon-512.png"));
  assert.ok(manifest.icons.some((i) => i.src === "/icon-180.png"));
  assert.ok(
    manifest.icons.some((i) => i.src === "/icon-maskable-192.png" && i.purpose === "maskable"),
  );
  assert.ok(
    manifest.icons.some((i) => i.src === "/icon-maskable-512.png" && i.purpose === "maskable"),
  );
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  const alias = await get("/manifest.json", { accept: "*/*" });
  assert.equal(alias.status, 404);
  assert.equal((await alias.text()).includes('"short_name"'), false);
});

test("GET / serves one theme-color meta (updated by the theme-init script) and no black one", { skip }, async () => {
  const html = await (await get("/")).text();
  const tags = html.match(/<meta\b[^>]*\bname="theme-color"[^>]*>/g) ?? [];
  // #329: a single theme-color meta; the inline theme-init script in <head>
  // sets its content from the stored preference before first paint.
  assert.equal(tags.length, 1);
  assert.ok(tags[0].includes('content="#1E4D73"'), "defaults to the light brand color");
  assert.ok(!tags[0].includes("media="), "no media attribute — the script drives it");
  // The inline script carries both theme colors for the switch.
  assert.match(html, /#141922/);
  assert.match(html, /#1E4D73/);
  assert.doesNotMatch(html, /content="#000000"/);
});

test("#33: /login and /api/auth/* are 404 (GET and POST); / has no Sign in", { skip }, async () => {
  for (const path of [
    "/login",
    "/api/auth/get-session",
    "/api/auth/sign-in/social",
    "/auth/popup",
  ]) {
    assert.equal((await get(path)).status, 404, `GET ${path}`);
  }
  const post = await fetch(`${base}/api/auth/sign-in/social`, {
    method: "POST",
    headers: { host: HOST, "content-type": "application/json" },
    body: "{}",
  });
  assert.equal(post.status, 404, "POST /api/auth/sign-in/social");
  for (const path of ["/", "/me", "/speak"]) {
    assert.doesNotMatch(await (await get(path)).text(), /Sign in|href="\/login"/, path);
  }
});

test("#33: the CSP names no auth broker; COOP is plain same-origin", { skip }, async () => {
  const res = await get("/");
  const csp = res.headers.get("content-security-policy") ?? "";
  assert.match(csp, /form-action 'self';/);
  assert.doesNotMatch(csp, /auth\.grok\.me/);
  assert.equal(res.headers.get("cross-origin-opener-policy"), "same-origin");
});

test(
  "#35: sendChat without a Turnstile token or cookie → 403; bad tokens 403; bad bodies 400",
  { skip },
  async () => {
    // No token, no cookie: the gate refuses before the limiter and Mistral.
    const res = await callFn(SEND_CHAT, CHAT_TURN);
    const text = await res.text();
    assert.equal(res.status, 403, text);
    assert.match(text, /challenge_required/);
    assert.equal(res.headers.get("set-cookie"), null);
    // A forged cookie doesn't help.
    const forged = await callFn(SEND_CHAT, CHAT_TURN, {
      cookie: "bica_chat=v1.99999999999999.1.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    });
    assert.equal(forged.status, 403);
    // A token the (always-fails test) secret rejects: 403 and no session cookie.
    // Offline, siteverify fails closed with the same answer.
    const withToken = CHAT_TURN.replace(
      '"k":["scenarioId","messages"],"v":[{"t":1,"s":"pastelaria"},',
      '"k":["scenarioId","turnstileToken","messages"],"v":[{"t":1,"s":"pastelaria"},{"t":1,"s":"XXXX.DUMMY.TOKEN.XXXX"},',
    );
    assert.notEqual(withToken, CHAT_TURN);
    const bad = await callFn(SEND_CHAT, withToken);
    assert.equal(bad.status, 403, await bad.clone().text());
    assert.match(await bad.text(), /challenge_required/);
    assert.equal(bad.headers.get("set-cookie"), null);
    // TanStack still refuses a cross-site server-function call on its own.
    const cross = await callFn(SEND_CHAT, CHAT_TURN, {
      "sec-fetch-site": "cross-site",
      "sec-fetch-mode": "cors",
      origin: "https://evil.example",
    });
    assert.equal(cross.status, 403);
    assert.doesNotMatch(await cross.text(), /challenge_required|"ok":true/);
    // The validator (no data) → 400 via serverFnErrors; the message is invalid_input.
    const noData = await callFn(SEND_CHAT, NO_DATA);
    assert.equal(noData.status, 400);
    assert.match(await noData.text(), /"invalid_input"/);
    for (const bad of ['{"bogus":1', '{"t":99}', "not json"]) {
      const res = await callFn(SEND_CHAT, bad);
      assert.equal(res.status, 400, bad);
      assert.deepEqual(await res.json(), { error: "invalid_input" });
    }
    // Unknown id: TanStack's 500 is rewritten. No framework text in the body.
    const unknown = await callFn("deadbeef", CHAT_TURN);
    const unknownBody = await unknown.text();
    assert.equal(unknown.status, 404, unknownBody);
    assert.equal(unknown.headers.get("content-type"), "application/json");
    assert.equal(unknown.headers.get("cache-control"), "no-store");
    assert.deepEqual(JSON.parse(unknownBody), { error: "not_found" });
    assert.doesNotMatch(unknownBody, /Server function|\$TSR/);
  },
);

test(
  "#132: reviewScene is gated like sendChat — no token/cookie → 403 challenge_required, forged cookie 403, no data 400",
  { skip },
  async () => {
    const res = await callFn(REVIEW_SCENE, REVIEW_TURN);
    const text = await res.text();
    assert.equal(res.status, 403, text);
    assert.match(text, /challenge_required/);
    assert.equal(res.headers.get("set-cookie"), null);
    const forged = await callFn(REVIEW_SCENE, REVIEW_TURN, {
      cookie: "bica_chat=v1.99999999999999.1.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    });
    assert.equal(forged.status, 403);
    const cross = await callFn(REVIEW_SCENE, REVIEW_TURN, {
      "sec-fetch-site": "cross-site",
      "sec-fetch-mode": "cors",
      origin: "https://evil.example",
    });
    assert.equal(cross.status, 403);
    const noData = await callFn(REVIEW_SCENE, NO_DATA);
    assert.equal(noData.status, 400);
    assert.match(await noData.text(), /"invalid_input"/);
  },
);

test(
  "#35 + ADR 0011: the CSP allows Turnstile and the two Web Analytics hosts, no other third party",
  { skip },
  async () => {
    const csp = (await get("/speak/pastelaria")).headers.get("content-security-policy") ?? "";
    assert.match(
      csp,
      /script-src 'self' 'nonce-[^']+' 'strict-dynamic' https:\/\/challenges\.cloudflare\.com https:\/\/static\.cloudflareinsights\.com;/,
    );
    assert.match(csp, /frame-src https:\/\/challenges\.cloudflare\.com;/);
    assert.match(
      csp,
      /connect-src 'self' https:\/\/challenges\.cloudflare\.com https:\/\/cloudflareinsights\.com;/,
    );
    const hosts = new Set(csp.match(/https:\/\/[^\s;]+/g));
    assert.deepEqual(
      [...hosts].sort(),
      [
        "https://challenges.cloudflare.com",
        "https://cloudflareinsights.com",
        "https://static.cloudflareinsights.com",
      ].sort(),
    );
  },
);

test("#55: unsupported methods are 405; GET, HEAD and POST stay", { skip }, async () => {
  const denied = async (path, method, allow) => {
    const res = await fetch(`${base}${path}`, { method, headers: { host: HOST } });
    assert.equal(res.status, 405, `${method} ${path}`);
    assert.equal(res.headers.get("allow"), allow, `${method} ${path}`);
    assert.equal(res.headers.get("cache-control"), "no-store", `${method} ${path}`);
    assert.equal(await res.text(), "", `${method} ${path}`);
  };
  await denied("/api/health", "POST", "GET, HEAD");
  await denied("/api/ping", "POST", "GET, HEAD");
  await denied("/api/csp-report", "GET", "POST");
  const health = await fetch(`${base}/api/health`);
  assert.equal(health.status, 200);
  assert.match(await health.text(), /"ok":true/);
  const head = await fetch(`${base}/api/health`, { method: "HEAD" });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
  const ping = await fetch(`${base}/api/ping`);
  assert.equal(ping.status, 204);
  const report = await fetch(`${base}/api/csp-report`, {
    method: "POST",
    headers: { "content-type": "application/csp-report" },
    body: JSON.stringify({ "csp-report": { "violated-directive": "script-src" } }),
  });
  assert.equal(report.status, 204);
});

test("CSP reports are accepted with 204", { skip }, async () => {
  const res = await fetch(`${base}/api/csp-report`, {
    method: "POST",
    headers: { "content-type": "application/csp-report" },
    body: JSON.stringify({ "csp-report": { "violated-directive": "script-src" } }),
  });
  assert.equal(res.status, 204);
});

test("CSP reports over 8 KB get 413", { skip }, async () => {
  const res = await fetch(`${base}/api/csp-report`, {
    method: "POST",
    headers: { "content-type": "application/csp-report" },
    body: "x".repeat(8 * 1024 + 1),
  });
  assert.equal(res.status, 413);
});
