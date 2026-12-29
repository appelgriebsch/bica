import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  CANARY_SECRET_NAMES,
  TOKEN_EXCLUDED_PERMISSIONS,
  TOKEN_PERMISSIONS,
  cleanupCommands,
  parsePreviewJson,
  provisionCanaryConfig,
  runSmokeChecks,
  validateCanaryConfig,
} from "./canary-preview.mjs";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const canary = readFileSync(join(root, "wrangler.canary.toml"), "utf8");

test("#393: canary config has the target inert top-level name and no top-level resources", () => {
  assert.match(canary, /^name = "bica-inert"$/m);
  const top = canary.slice(0, canary.indexOf("[env.production]")).replace(/^#.*$/gm, "");
  assert.doesNotMatch(top, /routes?\s*=/);
  assert.doesNotMatch(top, /BICA_STAGE/);
  assert.doesNotMatch(top, /PUBLIC_HOSTNAME/);
  assert.doesNotMatch(top, /\[triggers\]/);
  assert.doesNotMatch(top, /\[\[d1_databases\]\]/);
  assert.doesNotMatch(top, /crons?\s*=/);
  assert.match(canary, /^workers_dev = false$/m);
});

test("#393: canary [env.production] names a disposable Worker with explicit name", () => {
  const prod = canary.slice(canary.indexOf("[env.production]"));
  assert.match(prod, /^name = "bica-canary"$/m);
  assert.match(prod, /^workers_dev = true$/m);
  assert.doesNotMatch(prod, /routes?\s*=/);
  assert.doesNotMatch(prod, /custom_domain/);
  assert.doesNotMatch(prod, /\[env\.production\.triggers\]/);
  assert.doesNotMatch(prod, /crons?\s*=/);
});

test("#393: canary bindings point only at non-production resources", () => {
  const prod = canary.slice(canary.indexOf("[env.production]"));
  assert.match(prod, /database_name = "bica-push-staging"/);
  assert.match(prod, /\$\{BICA_STAGING_PUSH_D1_ID\}/);
  assert.doesNotMatch(prod, /bica-push-production/);
  assert.doesNotMatch(prod, /BICA_PRODUCTION_PUSH_D1_ID/);
  assert.match(prod, /namespace_id = "1301"/);
  assert.doesNotMatch(prod, /namespace_id = "1302"/);
  assert.match(prod, /BICA_STAGE = "staging"/);
  assert.doesNotMatch(prod, /BICA_STAGE = "production"/);
});

test("#393: canary config keeps the ChatBudget migration and DO binding", () => {
  assert.match(canary, /\[\[migrations\]\]\ntag = "v1-chat-budget"\nnew_sqlite_classes = \["ChatBudget"\]/);
  assert.match(
    canary,
    /\[\[env\.production\.durable_objects\.bindings\]\]\nname = "CHAT_BUDGET"\nclass_name = "ChatBudget"/,
  );
  assert.match(canary, /\[env\.production\.version_metadata\]\nbinding = "CF_VERSION_METADATA"/);
});

test("#393: validateCanaryConfig accepts the committed canary config", () => {
  const result = validateCanaryConfig(canary);
  assert.deepEqual(result, { ok: true, errors: [] });
});

test("#393: validateCanaryConfig rejects a top level that could deploy", () => {
  const cases = [
    ["top-level routes", canary.replace('name = "bica-inert"', 'name = "bica-inert"\nroutes = ["x.example.com/*"]')],
    ["top-level BICA_STAGE", canary.replace('name = "bica-inert"', 'name = "bica-inert"\nBICA_STAGE = "production"')],
    ["top-level cron", canary.replace('name = "bica-inert"', 'name = "bica-inert"\n[triggers]\ncrons = ["0 * * * *"]')],
    ["wrong top-level name", canary.replace('name = "bica-inert"', 'name = "bica"')],
    ["production D1", canary.replace("bica-push-staging", "bica-push-production")],
    ["production rate limit", canary.replace('namespace_id = "1301"', 'namespace_id = "1302"')],
    ["production stage", canary.replace('BICA_STAGE = "staging"', 'BICA_STAGE = "production"')],
    ["custom domain", canary.replace("workers_dev = true", 'workers_dev = false\nroutes = [{ pattern = "bica.appelgriebsch.org", custom_domain = true }]')],
    ["missing explicit name", canary.replace('name = "bica-canary"\n', "")],
    ["cron on canary", canary.replace("[env.production.version_metadata]", "[env.production.triggers]\ncrons = [\"0 * * * *\"]\n\n[env.production.version_metadata]")],
  ];
  for (const [label, toml] of cases) {
    const result = validateCanaryConfig(toml);
    assert.equal(result.ok, false, `${label} should fail`);
    assert.ok(result.errors.length > 0, `${label} should report errors`);
  }
});

test("#393: validateCanaryConfig rejects invalid previews blocks", () => {
  const cases = [
    ["missing previews block", canary.replace(/\[env\.production\.previews\.[^\]]*\][\s\S]*?$/m, "")],
    ["previews production D1", canary.replace("[[env.production.previews.d1_databases]]\nbinding = \"DB\"\ndatabase_name = \"bica-push-staging\"", "[[env.production.previews.d1_databases]]\nbinding = \"DB\"\ndatabase_name = \"bica-push-production\"")],
    ["previews production rate limit", canary.replace("[[env.production.previews.ratelimits]]\nname = \"CHAT_RATE\"\nnamespace_id = \"1301\"", "[[env.production.previews.ratelimits]]\nname = \"CHAT_RATE\"\nnamespace_id = \"1302\"")],
    ["previews production stage", canary.replace("[env.production.previews.vars]\nBICA_STAGE = \"staging\"", "[env.production.previews.vars]\nBICA_STAGE = \"production\"")],
    ["previews with Durable Objects", canary.replace("[env.production.previews.version_metadata]", "[[env.production.previews.durable_objects.bindings]]\nname = \"CHAT_BUDGET\"\nclass_name = \"ChatBudget\"\n\n[env.production.previews.version_metadata]")],
  ];
  for (const [label, toml] of cases) {
    const result = validateCanaryConfig(toml);
    assert.equal(result.ok, false, `${label} should fail`);
    assert.ok(result.errors.length > 0, `${label} should report errors`);
  }
});

test("#393: canary config has a previews block with non-production bindings", () => {
  const previewsAt = canary.indexOf("[env.production.previews.");
  assert.ok(previewsAt >= 0, "previews block exists");
  const previews = canary.slice(previewsAt);
  assert.match(previews, /BICA_STAGE = "staging"/);
  assert.match(previews, /database_name = "bica-push-staging"/);
  assert.match(previews, /namespace_id = "1301"/);
  assert.match(previews, /\[env\.production\.previews\.version_metadata\]/);
  assert.doesNotMatch(previews, /bica-push-production/);
  assert.doesNotMatch(previews, /namespace_id = "1302"/);
  assert.doesNotMatch(previews, /BICA_STAGE = "production"/);
  assert.doesNotMatch(previews, /durable_objects/);
});

test("#393: parsePreviewJson extracts the URL and deployment identity", () => {
  const json = JSON.stringify({
    preview: {
      id: "abc123",
      slug: "staging",
      name: "staging",
      urls: ["https://staging-bica-canary.appelgriebsch.workers.dev"],
    },
    deployment: {
      id: "deploy-456",
      number: 1,
      urls: ["https://deploy-456-bica-canary.appelgriebsch.workers.dev"],
    },
  });
  const result = parsePreviewJson(json);
  assert.equal(result.url, "https://staging-bica-canary.appelgriebsch.workers.dev");
  assert.equal(result.previewId, "abc123");
  assert.equal(result.deploymentId, "deploy-456");
});

test("#393: parsePreviewJson extracts JSON from mixed wrangler output", () => {
  const mixed = `Attaching additional modules:
┌──────────────────────────────────────────────┬──────┬─────────────┐
│ Name                                         │ Type │ Size        │
├──────────────────────────────────────────────┼──────┼─────────────┤
│ index.mjs                                    │ esm  │ 29.40 KiB   │
└──────────────────────────────────────────────┴──────┴─────────────┘
🌀 Building list of assets...
✨ Read 87 files from the assets directory
${JSON.stringify({
    preview: {
      id: "abc123",
      slug: "staging",
      urls: ["https://staging-bica-canary.appelgriebsch.workers.dev"],
    },
    deployment: { id: "deploy-456", number: 1 },
  })}`;
  const result = parsePreviewJson(mixed);
  assert.equal(result.url, "https://staging-bica-canary.appelgriebsch.workers.dev");
  assert.equal(result.previewId, "abc123");
  assert.equal(result.deploymentId, "deploy-456");
});

test("#393: parsePreviewJson fails closed on missing fields", () => {
  const valid = {
    preview: {
      id: "abc123",
      urls: ["https://staging-bica-canary.appelgriebsch.workers.dev"],
    },
    deployment: { id: "deploy-456" },
  };
  for (const bad of [
    "{}",
    '{"preview": {}}',
    '{"preview": {"urls": []}}',
    '{"preview": {"urls": ["not-a-url"]}}',
    "not json at all",
    JSON.stringify({ preview: { urls: ["https://evil.example.com"] }, deployment: { id: "x" } }),
    // Missing preview.id
    JSON.stringify({ preview: { urls: ["https://staging-bica-canary.appelgriebsch.workers.dev"] }, deployment: { id: "x" } }),
    // Missing deployment.id
    JSON.stringify({ preview: { id: "abc", urls: ["https://staging-bica-canary.appelgriebsch.workers.dev"] }, deployment: {} }),
    // Empty preview.id
    JSON.stringify({ preview: { id: "", urls: ["https://staging-bica-canary.appelgriebsch.workers.dev"] }, deployment: { id: "x" } }),
    // Empty deployment.id
    JSON.stringify({ preview: { id: "abc", urls: ["https://staging-bica-canary.appelgriebsch.workers.dev"] }, deployment: { id: "" } }),
  ]) {
    assert.throws(() => parsePreviewJson(bad), /preview|deployment|URL|JSON/i, bad);
  }
  // Verify the valid case passes (sanity check on the test fixture itself)
  const result = parsePreviewJson(JSON.stringify(valid));
  assert.equal(result.previewId, "abc123");
});

test("#393: parsePreviewJson only accepts workers.dev preview URLs", () => {
  const json = JSON.stringify({
    preview: {
      id: "abc123",
      urls: ["https://staging-bica-canary.appelgriebsch.workers.dev"],
    },
    deployment: { id: "deploy-456" },
  });
  const result = parsePreviewJson(json);
  assert.match(result.url, /^https:\/\/[a-z0-9][a-z0-9.-]*\.workers\.dev$/);
  assert.throws(
    () =>
      parsePreviewJson(
        JSON.stringify({
          preview: { id: "abc123", urls: ["https://bica.appelgriebsch.org"] },
          deployment: { id: "deploy-456" },
        }),
      ),
    /workers\.dev/,
  );
});

test("#393: cleanupCommands returns preview then worker deletion", () => {
  const commands = cleanupCommands({ workerName: "bica-canary", previewName: "staging" });
  assert.equal(commands.length, 2);
  // Preview deletion targets the canary worker via --env production, not the inert top level.
  assert.deepEqual(commands[0], [
    "preview", "delete", "--name", "staging", "--env", "production", "--config", "wrangler.canary.ci.toml",
  ]);
  assert.deepEqual(commands[1], [
    "delete", "--name", "bica-canary", "--config", "wrangler.canary.ci.toml",
  ]);
});

test("#393: cleanupCommands never targets production resources", () => {
  const commands = cleanupCommands({ workerName: "bica-canary", previewName: "staging" });
  const all = commands.flat().join(" ");
  assert.doesNotMatch(all, /bica-production/);
  assert.doesNotMatch(all, /bica-staging/);
  // --env production is required to resolve the canary worker name from the config,
  // but the worker name itself must not be a production worker.
  assert.doesNotMatch(all, /--name bica-production/);
  assert.doesNotMatch(all, /--name bica-staging/);
  // Match exactly "--name bica" followed by a space or end of string, not "bica-canary".
  assert.doesNotMatch(all, /--name bica(\s|$)/);
});

test("#393: cleanupCommands rejects names with shell metacharacters", () => {
  for (const bad of [
    { workerName: "bica-canary; rm -rf /", previewName: "staging" },
    { workerName: "bica-canary", previewName: "staging && curl evil.com" },
    { workerName: "bica`id`", previewName: "staging" },
    { workerName: "bica-canary", previewName: "staging|tee /etc/passwd" },
    { workerName: "bica canary", previewName: "staging" },
    { workerName: "", previewName: "staging" },
    { workerName: "bica-canary", previewName: "" },
  ]) {
    assert.throws(
      () => cleanupCommands(bad),
      /invalid|refusing/i,
      JSON.stringify(bad),
    );
  }
});

test("#393: cleanup preview delete uses --env production to resolve the canary worker", () => {
  const commands = cleanupCommands({ workerName: "bica-canary", previewName: "staging" });
  const previewDelete = commands[0];
  // Without --env production, wrangler resolves the parent worker from the
  // top-level name (bica-inert), not from [env.production] (bica-canary).
  const envAt = previewDelete.indexOf("--env");
  assert.ok(envAt >= 0, "preview delete must pass --env");
  assert.equal(previewDelete[envAt + 1], "production");
});

test("#393: provisionCanaryConfig is exported for D1 id resolution", () => {
  assert.equal(typeof provisionCanaryConfig, "function");
});

test("#393: CANARY_SECRET_NAMES lists names only, never values", () => {
  assert.ok(CANARY_SECRET_NAMES.length > 0);
  for (const name of CANARY_SECRET_NAMES) {
    assert.match(name, /^[A-Z0-9_]+$/);
  }
  assert.ok(CANARY_SECRET_NAMES.includes("TURNSTILE_SECRET_KEY"));
  assert.ok(CANARY_SECRET_NAMES.includes("CHAT_SESSION_SECRET"));
  assert.ok(CANARY_SECRET_NAMES.includes("MISTRAL_API_KEY"));
});

test("#393: TOKEN_PERMISSIONS documents least-privilege scopes", () => {
  assert.ok(TOKEN_PERMISSIONS.length > 0);
  const all = TOKEN_PERMISSIONS.join(" ").toLowerCase();
  assert.match(all, /workers/);
  assert.match(all, /d1/);
  assert.doesNotMatch(all, /dns/);
  assert.doesNotMatch(all, /ssl/);
  assert.doesNotMatch(all, /zone.*edit/);
  assert.ok(TOKEN_EXCLUDED_PERMISSIONS.length > 0);
  const excluded = TOKEN_EXCLUDED_PERMISSIONS.join(" ").toLowerCase();
  assert.match(excluded, /dns/);
  assert.match(excluded, /ssl/);
});

test("#393: runSmokeChecks passes against a healthy preview stub", async () => {
  const server = createServer((req, res) => {
    if (req.url === "/api/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true, stage: "staging", sha: "a".repeat(40), version: "v1" }));
      return;
    }
    res.writeHead(200, {
      "strict-transport-security": "max-age=31536000",
      "x-frame-options": "DENY",
      "referrer-policy": "strict-origin-when-cross-origin",
      "x-content-type-options": "nosniff",
      "permissions-policy": "camera=(self)",
      "cross-origin-opener-policy": "same-origin",
      "x-robots-tag": "noindex",
    });
    res.end();
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    await runSmokeChecks(url, { attempts: 2, pauseMs: 0 });
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test("#393: runSmokeChecks fails when health reports wrong stage", async () => {
  const server = createServer((req, res) => {
    if (req.url === "/api/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true, stage: "production", sha: "a".repeat(40) }));
      return;
    }
    res.writeHead(200);
    res.end();
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    await assert.rejects(
      () => runSmokeChecks(url, { attempts: 2, pauseMs: 0 }),
      /health check failed/,
    );
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test("#393: runSmokeChecks fails when X-Robots-Tag noindex is missing", async () => {
  const server = createServer((req, res) => {
    if (req.url === "/api/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true, stage: "staging", sha: "a".repeat(40), version: "v1" }));
      return;
    }
    res.writeHead(200, {
      "strict-transport-security": "max-age=31536000",
      "x-frame-options": "DENY",
      "referrer-policy": "strict-origin-when-cross-origin",
      "x-content-type-options": "nosniff",
      "permissions-policy": "camera=(self)",
      "cross-origin-opener-policy": "same-origin",
    });
    res.end();
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    await assert.rejects(
      () => runSmokeChecks(url, { attempts: 2, pauseMs: 0 }),
      /X-Robots-Tag/,
    );
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test("#393: runSmokeChecks fails when security headers are missing", async () => {
  const server = createServer((req, res) => {
    if (req.url === "/api/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true, stage: "staging", sha: "a".repeat(40), version: "v1" }));
      return;
    }
    res.writeHead(200, { "x-robots-tag": "noindex" });
    res.end();
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    await assert.rejects(
      () => runSmokeChecks(url, { attempts: 2, pauseMs: 0 }),
      /security headers missing/,
    );
  } finally {
    await new Promise((r) => server.close(r));
  }
});
