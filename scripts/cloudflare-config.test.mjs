import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { activePreset, buildOutput } from "./build-output.mjs";
import { CHAT_TURN, SEND_CHAT } from "./chat-smoke.mjs";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const viteConfig = readFileSync(join(root, "vite.config.ts"), "utf8");
const wrangler = readFileSync(join(root, "wrangler.toml"), "utf8");
const deploy = readFileSync(join(root, ".github/workflows/deploy.yml"), "utf8");
const ci = readFileSync(join(root, ".github/workflows/ci.yml"), "utf8");
const smokeHealth = readFileSync(join(root, "scripts/smoke-health.sh"), "utf8");

function job(name) {
  const start = deploy.search(new RegExp(`^  ${name}:$`, "m"));
  assert.ok(start >= 0, name);
  const from = start + 1;
  const rel = deploy.slice(from).search(/^ {2}\S/m);
  return deploy.slice(start, rel < 0 ? undefined : from + rel);
}

function step(jobName, stepName) {
  const text = job(jobName);
  const marker = `- name: ${stepName}\n`;
  const start = text.indexOf(marker);
  assert.ok(start >= 0, `${jobName} / ${stepName}`);
  const rest = text.slice(start + marker.length);
  const rel = rest.search(/\n {6}- /);
  return text.slice(start, rel < 0 ? undefined : start + marker.length + rel);
}

test("#74: CI fails a build whose sw.js has a dev VERSION, empty PRECACHE or missing files", () => {
  // The check runs right after `bun run build` in ci.yml.
  assert.match(
    ci,
    /^ {6}- run: bun run build\n(?: {6}#.*\n)* {6}- run: node scripts\/sw-build-check\.mjs$/m,
  );
  const precache = readFileSync(join(root, "scripts/precache.mjs"), "utf8");
  // collectPrecache hashes the public/sw.js source template, so a worker-only
  // edit rotates VERSION too.
  assert.match(precache, /collectPrecache\(dir, swTemplate\)/);
  assert.match(precache, /if \(swTemplate\) hash\.update/);
  assert.match(precache, /new URL\("\.\.\/public\/sw\.js", import\.meta\.url\)/);
});

test("#17: default build is the Cloudflare Nitro build", () => {
  const cf =
    "DEPLOY_TARGET=cloudflare vite build && DEPLOY_TARGET=cloudflare node scripts/precache.mjs && node scripts/write-cf-entry.mjs";
  assert.equal(pkg.scripts.build, cf);
  assert.equal(pkg.scripts["build:cf"], cf);
  assert.equal(activePreset({}), "cloudflare-module");
  assert.equal(activePreset({ DEPLOY_TARGET: "cloudflare" }), "cloudflare-module");
  assert.match(viteConfig, /const nitroPreset = activePreset\(\);/);
  assert.match(viteConfig, /serverDir:\s*"\.\/server"/);
  assert.match(viteConfig, /command === "build"/);
  assert.doesNotMatch(viteConfig, /vercel/i);
  assert.doesNotMatch(readFileSync(join(root, "scripts/build-output.mjs"), "utf8"), /vercel/i);
});

test("#431: local deploy scripts are removed and Deploy remains the only publish path", () => {
  assert.equal(pkg.scripts["deploy:staging"], undefined);
  assert.equal(pkg.scripts["deploy:staging:preview"], undefined);
  assert.equal(pkg.scripts.deploy, undefined);
  assert.match(
    deploy,
    /^on:\n {2}workflow_run:\n {4}workflows: \[CI\]\n {4}types: \[completed\]\n {4}branches: \[main\]\n {2}workflow_dispatch:\n/m,
  );
  assert.doesNotMatch(deploy, /^ {2}push:/m);
  assert.match(deploy, /timeout-minutes:\s*15\b/);
  assert.match(job("staging"), /name: staging/);
  assert.match(deploy, /actions\/checkout@[0-9a-f]{40}/);
  assert.match(deploy, /actions\/setup-node@[0-9a-f]{40}/);
  assert.doesNotMatch(deploy, /uses:\s*actions\/(?:checkout|setup-node)@v4\b/);
  assert.match(deploy, /wrangler\.preview\.ci\.toml/);
  assert.match(readFileSync(join(root, ".gitignore"), "utf8"), /^wrangler\.preview\.ci\.toml$/m);
  assert.doesNotMatch(deploy, /cloudflare\/wrangler-action/);
  assert.doesNotMatch(deploy, /pull_request/);
});

test("#394/#398: root wrangler config has explicit Worker names and an inert top level", () => {
  // ADR 0055: top level is the inert bica-inert, production is bica. Since
  // #398 the old [env.staging] (bica-staging) is retired; staging is the
  // dedicated Preview under [env.production.previews] (ADR 0054). An
  // accidental top-level deploy cannot target the active Worker.
  const top = wrangler.slice(0, wrangler.indexOf("[env.production]")).replace(/^#.*$/gm, "");
  assert.match(top, /^name = "bica-inert"$/m);
  assert.doesNotMatch(wrangler, /\[env\.staging\]/);
  const prod = wrangler.slice(wrangler.indexOf("[env.production]"));
  assert.match(prod, /^\[env\.production\]\nname = "bica"$/m);
  assert.match(wrangler, /compatibility_date = "2026-10-05"/);
  assert.match(wrangler, /nodejs_compat/);
  assert.match(top, /workers_dev = false/);
  assert.match(prod, /workers_dev = true/);
  assert.match(wrangler, /\[env\.production\.previews\.vars\]\nBICA_STAGE = "staging"/);
  // routes only inside [env.production]
  assert.doesNotMatch(top, /routes?\s*=|BICA_STAGE/);
  assert.equal(wrangler.match(/routes?\s*=/g).length, 1);
  assert.match(wrangler, /\.output\/server\/staging-entry\.mjs/);
  assert.match(pkg.scripts["build:cf"], /write-cf-entry\.mjs/);
  assert.match(wrangler, /\.output\/public/);
});

test("build:cf precaches the Cloudflare output and never migrates", () => {
  const steps = pkg.scripts["build:cf"].split(" && ");
  const vite = steps.indexOf("DEPLOY_TARGET=cloudflare vite build");
  const precache = steps.indexOf("DEPLOY_TARGET=cloudflare node scripts/precache.mjs");
  const entry = steps.indexOf("node scripts/write-cf-entry.mjs");
  assert.ok(vite === 0 && precache > vite && entry > precache, pkg.scripts["build:cf"]);
  assert.doesNotMatch(pkg.scripts["build:cf"], /migrate/);
  const cf = buildOutput("cloudflare-module");
  assert.equal(cf.publicDir, ".output/public");
  assert.equal(cf.serverEntry, ".output/server/index.mjs");
  assert.match(wrangler, new RegExp(`main = "${cf.workerEntry}"`));
  assert.match(wrangler, new RegExp(`directory = "${cf.publicDir}"`));
});

test("#52: job-level concurrency never cancels staging or production", () => {
  for (const [name, group] of [
    ["staging", "deploy-staging"],
    ["production", "deploy-production"],
  ]) {
    assert.match(
      job(name),
      new RegExp(`concurrency:\\n {6}group: ${group}\\n {6}cancel-in-progress: false`),
    );
  }
  assert.doesNotMatch(deploy, /cancel-in-progress: true/);
  assert.match(deploy, /shell: bash -euo pipefail \{0\}/);
});

test("#52: release build, then staging smoke, then production", () => {
  const at = (re) => deploy.search(re);
  const order = [
    /id: resolve/,
    /check-runs\?check_name=CI/,
    /run: bun install --frozen-lockfile$/m,
    /run: bun run build:cf/,
    /retention-days: 30/,
    /name: Deploy staging Preview/,
    /bash scripts\/smoke-health\.sh "\$url" staging "\$SHA"\n/,
    /name: Deploy bica$/m,
    /bash scripts\/smoke-health\.sh "\$url" production "\$SHA"/,
  ].map(at);
  assert.ok(
    order.every((i, n) => i > -1 && (n === 0 || i > order[n - 1])),
    String(order),
  );
  assert.doesNotMatch(deploy, /DATABASE_URL/);
  assert.match(smokeHealth, /test "\$\(jq -r \.stage <<<"\$body"\)" = "\$stage"/);
});

test("ADR 0011: the release build bakes the Web Analytics token from an Actions variable, never a secret", () => {
  const at = deploy.search(/run: bun run build:cf\n/);
  assert.ok(at > -1, "release build step");
  const rest = deploy.slice(at);
  const end = rest.indexOf("\n      - ", 10);
  const block = rest.slice(0, end === -1 ? 400 : end);
  assert.match(block, /env:\n {10}BICA_BUILD_SHA: \$\{\{ steps\.resolve\.outputs\.sha \}\}/);
  assert.match(block, / {10}WEB_ANALYTICS_TOKEN: \$\{\{ vars\.WEB_ANALYTICS_TOKEN \}\}/);
  assert.doesNotMatch(block, /secrets\./);
});

test("#311: D1 is limited to the anonymous push subscription table", () => {
  assert.equal(wrangler.match(/\[\[d1_databases\]\]/g)?.length ?? 0, 0);
  assert.equal(wrangler.match(/\[\[env\.staging\.d1_databases\]\]/g)?.length ?? 0, 0);
  assert.equal(wrangler.match(/\[\[env\.production\.d1_databases\]\]/g)?.length, 1);
  assert.equal(wrangler.match(/\[\[env\.production\.previews\.d1_databases\]\]/g)?.length, 1);
  assert.equal(wrangler.match(/^binding = "DB"$/gm)?.length, 2);
  assert.match(wrangler, /BICA_STAGING_PUSH_D1_ID/);
  assert.match(wrangler, /BICA_PRODUCTION_PUSH_D1_ID/);
  assert.match(deploy, /push-d1-provision\.mjs --preview/);
  assert.match(deploy, /push-d1-provision\.mjs --env production/);
  assert.match(deploy, /d1 migrations apply PREVIEW_DB/);
  assert.match(deploy, /d1 migrations apply bica-push-production/);
  assert.doesNotMatch(deploy, /ci-d1-provision/);
  assert.doesNotMatch(ci, /\bd1\b/i);
  const migration = readFileSync(join(root, "migrations/0005-push-subscriptions.sql"), "utf8");
  assert.match(migration, /CREATE TABLE IF NOT EXISTS push_subscriptions/i);
  assert.doesNotMatch(migration, /user_id|progress|lesson|account/i);
});

test("no Postgres, Neon, Hyperdrive or DATABASE_URL left outside the ADRs", () => {
  const r = spawnSync(
    "git",
    [
      "grep",
      "-nIiE",
      'DATABASE_URL|(^|[^a-z])neon([^a-z]|$)|hyperdrive|pglite|from "pg"',
      "--",
      "src",
      "scripts",
      ".github",
      "package.json",
      "wrangler.toml",
      "docs",
      "AGENTS*.md",
      ":!docs/adr/0001-*",
      ":!docs/adr/0002-*",
      ":!scripts/cloudflare-config.test.mjs",
    ],
    { cwd: root, encoding: "utf8" },
  );
  assert.equal(r.stdout, "", r.stdout);
});

test("assets: explicit html and not-found handling, shell and worker headers", () => {
  assert.match(wrangler, /html_handling = "none"/);
  assert.match(wrangler, /not_found_handling = "none"/);
  const headers = readFileSync(join(root, "public/_headers"), "utf8");
  assert.match(
    headers,
    /^\/_shell\n {2}content-type: text\/html; charset=utf-8\n {2}cache-control: no-cache$/m,
  );
  assert.match(headers, /^\/sw\.js\n {2}cache-control: no-cache$/m);
});

test("#28: _headers /* carries every static security header, same values as the Worker", async () => {
  const { STATIC_SECURITY_HEADERS } = await import("../src/lib/security-headers.mjs");
  const headers = readFileSync(join(root, "public/_headers"), "utf8");
  const block = headers.slice(headers.indexOf("/*\n"), headers.indexOf("\n/sw.js"));
  const lines = Object.fromEntries(
    block
      .split("\n")
      .slice(1)
      .map((l) =>
        l
          .trim()
          .split(/:\s(.*)/s)
          .slice(0, 2),
      ),
  );
  assert.deepEqual(lines, { ...STATIC_SECURITY_HEADERS });
  for (const h of [
    "strict-transport-security",
    "x-frame-options",
    "referrer-policy",
    "x-content-type-options",
  ]) {
    assert.ok(lines[h], h);
  }
});

test("#28: staging smoke checks the security headers and a nonce CSP", () => {
  const step = job("staging").slice(job("staging").indexOf("- name: Smoke security headers"));
  assert.match(step, /for path in \/ \/me/);
  for (const h of [
    "strict-transport-security",
    "x-frame-options",
    "referrer-policy",
    "x-content-type-options",
  ]) {
    assert.ok(step.includes(h), h);
  }
  assert.match(step, /'nonce-/);
});

test("#31: header smoke retries HEAD+GET on / and /me, then fails loudly", () => {
  const staging = job("staging");
  const start = staging.indexOf("- name: Smoke security headers");
  const end = staging.indexOf("\n      - ", start + 1);
  const step = staging.slice(start, end === -1 ? undefined : end);
  assert.match(step, /\n {8}timeout-minutes: 10\n/);
  assert.match(step, /for path in \/ \/me; do/);
  assert.doesNotMatch(step, /\/login|\/api\/auth/); // #33: both 404 now
  assert.match(step, /for method in HEAD GET; do/);
  assert.match(
    step,
    /for h in strict-transport-security x-frame-options referrer-policy x-content-type-options permissions-policy cross-origin-opener-policy; do/,
  );
  assert.match(step, /for i in \$\(seq 1 12\); do/);
  assert.match(step, /\[ "\$i" -lt 12 \] && sleep 5 \|\| true\n/);
  assert.match(step, /\n {10}echo "::error::\$out"\n {10}exit 1\s*$/);
});

test("#55: staging chat-gate smoke is release-only, between headers and summary", () => {
  const staging = job("staging");
  const headers = staging.indexOf("- name: Smoke security headers");
  const chat = staging.indexOf("- name: Smoke chat gate");
  const summary = staging.indexOf("- name: Summary");
  assert.ok(headers >= 0 && chat > headers && summary > chat, "step order");
  const st = step("staging", "Smoke chat gate");
  // Release-only lives in the script. A step `if:` would skip the whole step, including on release.
  assert.doesNotMatch(st, /^\s+if:/m);
  assert.match(st, /timeout-minutes: 3/);
  assert.match(st, /\[ "\$MODE" != release \]/);
  assert.match(st, /\[ "\$code" = 403 \]/);
  assert.match(st, /grep -q challenge_required/);
  assert.match(st, /node scripts\/chat-smoke\.mjs id/);
  assert.match(st, /node scripts\/chat-smoke\.mjs body/);
  assert.doesNotMatch(st, /a6c1db12/);
  assert.match(st, /MODE: \$\{\{ needs\.build\.outputs\.mode \}\}/);
  assert.doesNotMatch(st, /secrets\.|CLOUDFLARE_|TOKEN|XAI_API_KEY|MISTRAL_API_KEY|TURNSTILE/);
  assert.match(st, /--max-time 10\b/);
  // The request is the shared probe: this id, this body, same-origin.
  assert.match(st, /-X POST "\$url\/_serverFn\/\$id"/);
  assert.match(st, /-H "origin: \$url"/);
  assert.match(st, /node scripts\/chat-smoke\.mjs body > \/tmp\/chat-turn\.json/);
  assert.match(st, /--data-binary @\/tmp\/chat-turn\.json\)/);
  // Only the redeploy skip and the 403 branch exit 0; anything else fails.
  assert.equal(st.match(/exit 0/g).length, 2);
  assert.match(st, /exit 1\s*$/);
  assert.match(st, /404 means unknown server fn|unknown server fn id/);
  const id = spawnSync(process.execPath, ["scripts/chat-smoke.mjs", "id"], {
    cwd: root,
    encoding: "utf8",
  });
  const body = spawnSync(process.execPath, ["scripts/chat-smoke.mjs", "body"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(id.status, 0);
  assert.equal(body.status, 0);
  assert.equal(id.stdout, SEND_CHAT);
  assert.equal(body.stdout, CHAT_TURN);
  const built = readFileSync(join(root, "scripts/hardening-built.test.mjs"), "utf8");
  assert.match(built, /from "\.\/chat-smoke\.mjs"/);
  assert.doesNotMatch(built, /a6c1db121df31c78/);
});

/** The staging "Smoke chat gate" `run:` block, dedented the way Actions runs it. */
function chatGateScript() {
  const st = step("staging", "Smoke chat gate");
  const at = st.indexOf("\n        run: |\n");
  assert.ok(at >= 0, "chat gate run block");
  return st
    .slice(at + "\n        run: |\n".length)
    .split("\n")
    .map((line) => (line.startsWith("          ") ? line.slice(10) : line))
    .join("\n");
}

test(
  "#55: chat-gate smoke against a stub",
  {
    skip:
      spawnSync("bash", ["-c", "command -v curl >/dev/null && command -v bash >/dev/null"])
        .status !== 0,
  },
  async () => {
    const script = chatGateScript();
    const realCurl = spawnSync("bash", ["-c", "command -v curl"], {
      encoding: "utf8",
    }).stdout.trim();
    assert.ok(realCurl, "curl");
    const host = "https://staging-bica.test-acct.workers.dev";

    const runCase = async (label, { mode, status, payload, code, hits: wantHits, match }) => {
      let hits = 0;
      const server = createServer(async (req, res) => {
        hits += 1;
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const body = Buffer.concat(chunks).toString();
        const type = String(req.headers["content-type"] ?? "")
          .split(";")[0]
          .trim();
        const ok =
          req.method === "POST" &&
          req.url === `/_serverFn/${SEND_CHAT}` &&
          req.headers["x-tsr-serverfn"] === "true" &&
          type === "application/json" &&
          req.headers.origin === host &&
          req.headers["sec-fetch-site"] === "same-origin" &&
          body === CHAT_TURN;
        if (!ok) {
          res.writeHead(400).end("bad");
          return;
        }
        res.writeHead(status, { "content-type": "application/json" }).end(payload);
      });
      await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
      const port = server.address().port;
      const dir = mkdtempSync(join(tmpdir(), "bica-chat-gate-"));
      const shim = `#!/bin/bash
prefix='${host}'
stub='http://127.0.0.1:${port}'
args=()
for a in "$@"; do
  if [[ "$a" == "$prefix"* ]]; then a="$stub\${a#"$prefix"}"; fi
  args+=("$a")
done
exec '${realCurl}' "\${args[@]}"
`;
      writeFileSync(join(dir, "curl"), shim);
      chmodSync(join(dir, "curl"), 0o755);
      writeFileSync(
        join(dir, "deploy.json"),
        JSON.stringify({
          type: "wrangler-session",
          version: 1,
          wrangler_version: "4.149.0",
          command_line_args: ["preview"],
        }) +
          "\n" +
          JSON.stringify({
            type: "preview",
            version: 1,
            preview_urls: [`${host}`],
            deployment_id: "test-deployment-id",
          }) +
          "\n",
      );
      // execFile, not spawnSync: a sync child blocks this event loop, so the stub never answers.
      const result = await new Promise((resolve) => {
        execFile(
          "bash",
          ["-euo", "pipefail", "-c", script],
          {
            cwd: root,
            env: {
              ...process.env,
              MODE: mode,
              RUNNER_TEMP: dir,
              PATH: `${dir}:${process.env.PATH}`,
            },
            encoding: "utf8",
          },
          (err, stdout, stderr) => resolve({ status: err ? (err.code ?? 1) : 0, stdout, stderr }),
        );
      });
      await new Promise((resolve) => server.close(resolve));
      rmSync(dir, { recursive: true, force: true });
      assert.equal(result.status, code, `${label}\n${result.stdout}\n${result.stderr}`);
      if (match) assert.match(`${result.stdout}\n${result.stderr}`, match, label);
      if (wantHits !== undefined) assert.equal(hits, wantHits, label);
    };

    await runCase("403 challenge_required", {
      mode: "release",
      status: 403,
      payload: '{"error":"challenge_required"}',
      code: 0,
    });
    await runCase("403 other body", {
      mode: "release",
      status: 403,
      payload: '{"error":"forbidden"}',
      code: 1,
    });
    await runCase("200 challenge_required", {
      mode: "release",
      status: 200,
      payload: '{"error":"challenge_required"}',
      code: 1,
    });
    await runCase("404 unknown id", {
      mode: "release",
      status: 404,
      payload: '{"error":"not_found"}',
      code: 1,
      match: /unknown server fn id/,
    });
    await runCase("redeploy", {
      mode: "redeploy",
      status: 403,
      payload: '{"error":"challenge_required"}',
      code: 0,
      hits: 0,
    });
  },
);

test("#31: /api/health smoke fails with ::error:: when health never answers", () => {
  assert.match(smokeHealth, /echo "::error::\/api\/health never answered[^"]*"\n {2}exit 1/);
  assert.match(smokeHealth, /\necho "\$body"\n/);
});

test("deploy runs only after green CI for a push to main, on exactly that sha", () => {
  const build = job("build");
  const guard = build.slice(build.indexOf("    if: >-"), build.indexOf("    permissions:"));
  for (const cond of [
    "github.event_name == 'workflow_dispatch' &&\n       github.ref == 'refs/heads/main'",
    "github.event_name == 'workflow_run' &&",
    "github.event.workflow_run.conclusion == 'success' &&",
    "github.event.workflow_run.event == 'push' &&",
    "github.event.workflow_run.head_branch == 'main' &&",
    "github.event.workflow_run.head_repository.full_name == github.repository)",
  ]) {
    assert.ok(guard.includes(cond), `job guard lacks: ${cond}`);
  }
  assert.match(build, /\[ "\$EVENT_NAME" = workflow_dispatch \]/);
  assert.match(build, /check-runs\?check_name=CI/);
  assert.match(build, /test "\$conclusion" = success/);
  assert.ok(
    build.indexOf("check-runs?check_name=CI") <
      build.indexOf("ref: ${{ steps.resolve.outputs.sha }}"),
  );
  assert.match(build, /checks: read/);
  assert.doesNotMatch(
    deploy,
    /run: .*(?:npm test|bun run test|npm run lint|bun run lint|npm run typecheck|bun run typecheck|deps:check|BICA_BUILT)/,
  );
});

test("CI: PRs and pushes to main, job CI, no secrets, cancels superseded PR runs, never main", () => {
  assert.match(
    ci,
    /^on:\n {2}pull_request:\n {4}branches: \[main\]\n {2}push:\n {4}branches: \[main\]\n/m,
  );
  assert.match(
    ci,
    /^concurrency:\n {2}group: ci-\$\{\{ github\.event\.pull_request\.number \|\| github\.sha \}\}\n {2}cancel-in-progress: \$\{\{ github\.event_name == 'pull_request' \}\}$/m,
  );
  assert.doesNotMatch(ci, /cancel-in-progress: true/);
  assert.match(ci, /^permissions:\n {2}contents: read\n/m);
  assert.match(ci, /^jobs:\n {2}ci:\n(?: {4}#.*\n)* {4}name: CI$/m);
  assert.doesNotMatch(ci, /secrets\.|environment:|CLOUDFLARE_/);
  assert.match(ci, /shell: bash -euo pipefail \{0\}/);
  assert.match(ci, /actions\/checkout@[0-9a-f]{40}/);
  assert.match(ci, /actions\/setup-node@[0-9a-f]{40}/);
  const at = (re) => ci.search(re);
  const order = [
    /run: bun install --frozen-lockfile$/m,
    /run: bun audit --prod --audit-level=high$/m,
    /run: bun run typecheck$/m,
    /run: bun run lint$/m,
    /run: bun run test$/m,
    /run: bun run deps:check$/m,
    /run: bun run licenses:check$/m,
    /run: bun run build$/m,
    /run: bun run build:cf$/m,
    /run: BICA_BUILT=1 DEPLOY_TARGET=cloudflare bun run test$/m,
    /run: bunx wrangler deploy --dry-run --env production --config wrangler\.toml$/m,
  ].map(at);
  assert.ok(
    order.every((i, n) => i > -1 && (n === 0 || i > order[n - 1])),
    String(order),
  );
});

test("CI audits production and full dependencies immediately after bun install", () => {
  assert.match(ci, /^jobs:\n {2}ci:\n(?: {4}#.*\n)* {4}name: CI$/m);
  assert.match(
    ci,
    / {6}- run: bun install --frozen-lockfile\n {6}- run: bun audit --prod --audit-level=high\n {6}- name: Full audit \(high severity\)\n {8}run: bun audit --audit-level=high\n/,
  );
  assert.doesNotMatch(ci, /GHSA-fc5q-39xc-vjpf|--ignore|continue-on-error/);
});

function assertNodeCheckFollowsSetup(text) {
  const parts = text.split(/\n {6}- /);
  let setups = 0;
  for (let i = 0; i < parts.length; i++) {
    if (!parts[i].includes("uses: actions/setup-node@")) continue;
    setups++;
    const next = parts[i + 1] ?? "";
    assert.match(next, /run: node scripts\/node-check\.mjs --exact/);
    const iff = parts[i].match(/^if: [^\n]+/);
    if (iff) assert.ok(next.startsWith(iff[0] + "\n"), next.slice(0, 120));
    else assert.equal(next.startsWith("if:"), false, next.slice(0, 80));
  }
  assert.ok(setups > 0);
  return setups;
}

test("Node 22.23.4 is pinned: .nvmrc, engines, packageManager, both workflows", () => {
  assert.equal(readFileSync(join(root, ".nvmrc"), "utf8").trim(), "22.23.4");
  assert.equal(pkg.engines?.node, ">=22.23.4 <23");
  assert.equal(pkg.packageManager, "bun@1.4.4");
  assert.equal(pkg.scripts["node:check"], "node scripts/node-check.mjs");
  assert.equal(pkg.scripts.pretest, "node scripts/node-check.mjs");
  assert.equal(pkg.scripts["deps:check"], "bun scripts/deps-check.mjs");
  for (const wf of [ci, deploy]) {
    assert.match(wf, /node-version-file: \.nvmrc/);
    assert.doesNotMatch(wf, /node-version: /);
    assert.doesNotMatch(wf, /cache: npm/);
    assert.doesNotMatch(wf, /\bnpm /);
    assert.doesNotMatch(wf, /\bnpx /);
    assert.doesNotMatch(wf, /--bun\b/);
    assert.doesNotMatch(wf, /\bbun test\b/);
  }
  assert.equal(assertNodeCheckFollowsSetup(ci), 1);
  assert.equal(assertNodeCheckFollowsSetup(deploy), 3);
  const uses = `${ci}\n${deploy}`.match(/^.*oven-sh\/setup-bun.*$/gm) ?? [];
  assert.equal(uses.length, 4);
  for (const line of uses)
    assert.match(line, /oven-sh\/setup-bun@0c5077e51419868618aeaa5fe8019c62421857d6 # v2\.2\.0$/);
  assert.equal(`${ci}\n${deploy}`.match(/bun-version-file: package\.json/g).length, uses.length);
});

test("tests never assign globalThis.navigator directly (getter-only since Node 21)", () => {
  const r = spawnSync("git", ["grep", "-n", "globalThis.navigator" + " =", "--", "scripts"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(r.stdout, "", r.stdout);
});

test("#52: Cloudflare secrets only in wrangler steps of staging and production", () => {
  assert.match(deploy, /^permissions: \{\}$/m);
  assert.doesNotMatch(deploy.slice(0, deploy.indexOf("\njobs:")), /secrets\.|CLOUDFLARE_/);
  assert.doesNotMatch(job("build"), /secrets\./);
  assert.doesNotMatch(deploy, /BETTER_AUT[H]|GROK_AUT[H]|VITE_AUTH_ENABLED/);
  const names = [];
  for (const name of ["staging", "production"]) {
    const steps = job(name)
      .split(/\n {6}- /)
      .slice(1);
    for (const st of steps.filter((s) => /secrets\./.test(s))) {
      names.push(st.match(/name: (.*)/)?.[1]);
      if (st.includes("Write Preview secrets file")) {
        for (const ref of st.match(/secrets\.[A-Z_]+/g)) {
          assert.match(
            ref,
            /^secrets\.(TURNSTILE_SECRET_KEY|CHAT_SESSION_SECRET|MISTRAL_API_KEY|VAPID_PUBLIC_KEY|VAPID_PRIVATE_KEY)$/,
          );
        }
        continue;
      }
      assert.match(st, /wrangler\.js"/);
      assert.match(st, /CLOUDFLARE_API_TOKEN: \$\{\{ secrets\.CLOUDFLARE_API_TOKEN \}\}/);
      assert.match(st, /CLOUDFLARE_ACCOUNT_ID: \$\{\{ secrets\.CLOUDFLARE_ACCOUNT_ID \}\}/);
      for (const ref of st.match(/secrets\.[A-Z_]+/g)) {
        assert.match(ref, /^secrets\.CLOUDFLARE_(API_TOKEN|ACCOUNT_ID)$/);
      }
    }
  }
  assert.deepEqual(names, [
    "Provision push D1 and apply its migration",
    "Write Preview secrets file",
    "Deploy staging Preview",
    "Provision push D1 and apply its migration",
    "Record live version",
    "Deploy bica",
  ]);
  for (const [jobName, stepName, expectedKeys] of [
    [
      "staging",
      "Deploy staging Preview",
      ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID", "WRANGLER_OUTPUT_FILE_PATH"],
    ],
    ["production", "Deploy bica", ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"]],
  ]) {
    const env = step(jobName, stepName).match(/\n {8}env:\n((?: {10}\S.*\n)+)/)[1];
    const keys = [...env.matchAll(/^ {10}([A-Z0-9_]+):/gm)].map((m) => m[1]);
    assert.deepEqual(keys, expectedKeys);
  }
  assert.doesNotMatch(deploy, /^ {4}env:/m);
});

test("health check curl has a per-request timeout", () => {
  const curls = deploy.match(/curl [^\n]*/g) ?? [];
  assert.ok(curls.length > 0);
  for (const c of curls) assert.match(c, /--max-time 10\b/, c);
});

test("manual-run guard takes the newest CI check run, and a pending one blocks", () => {
  const filter = job("build").match(/--jq '([^']+)'/)?.[1];
  assert.ok(filter, "no --jq filter in the manual-run guard");
  const jq = (runs) =>
    spawnSync("jq", ["-r", filter], {
      input: JSON.stringify({ check_runs: runs }),
      encoding: "utf8",
    }).stdout.trim();
  const at = (h) => `2026-10-14T0${h}:00:00Z`;
  const done = (conclusion, h, slug = "github-actions") => ({
    id: h,
    status: "completed",
    conclusion,
    started_at: at(h),
    completed_at: at(h + 1),
    app: { slug },
  });
  const pending = (h) => ({
    id: h,
    status: "in_progress",
    conclusion: null,
    started_at: at(h),
    completed_at: null,
    app: { slug: "github-actions" },
  });
  // listed in either order: only the newest run counts
  assert.equal(jq([done("failure", 1), done("success", 3)]), "success");
  assert.equal(jq([done("success", 3), done("failure", 1)]), "success");
  assert.equal(jq([done("success", 1), done("failure", 3)]), "failure");
  assert.equal(jq([done("failure", 3), done("success", 1)]), "failure");
  // #24 S5: a newer pending re-run (completed_at null) is not passed over for an older green run
  assert.equal(jq([done("success", 1), pending(3)]), "pending");
  assert.equal(jq([pending(3), done("success", 1)]), "pending");
  // #25 S4: a queued re-run has no started_at yet; the newest id still decides
  assert.equal(
    jq([done("success", 1), { ...pending(3), status: "queued", started_at: null }]),
    "pending",
  );
  assert.equal(
    jq([{ ...pending(3), status: "queued", started_at: null }, done("success", 1)]),
    "pending",
  );
  // another app's check named CI doesn't count; no run at all is "missing"
  assert.equal(jq([done("failure", 1), done("success", 3, "someone-else")]), "failure");
  assert.equal(jq([]), "missing");
});

test("#35: CHAT_RATE and the ChatBudget DO binding for staging Preview, one sqlite migration", () => {
  const previews = wrangler.slice(wrangler.indexOf("[env.production.previews.vars]"));
  assert.match(
    previews,
    /\[\[env\.production\.previews\.ratelimits\]\]\nname = "CHAT_RATE"\nnamespace_id = "\d+"\nsimple = \{ limit = 6, period = 60 \}/,
  );
  assert.match(
    previews,
    /\[\[env\.production\.previews\.ratelimits\]\]\nname = "TTS_RATE"\nnamespace_id = "\d+"\nsimple = \{ limit = 30, period = 60 \}/,
  );
  assert.match(
    previews,
    /\[\[env\.production\.previews\.ratelimits\]\]\nname = "PUSH_RATE"\nnamespace_id = "\d+"\nsimple = \{ limit = 30, period = 60 \}/,
  );
  assert.match(
    previews,
    /\[\[env\.production\.previews\.durable_objects\.bindings\]\]\nname = "CHAT_BUDGET"\nclass_name = "ChatBudget"/,
  );
  assert.match(
    previews,
    /\[\[env\.production\.previews\.durable_objects\.bindings\]\]\nname = "CHAT_SESSION"\nclass_name = "ChatBudget"/,
  );
  const top = wrangler.slice(0, wrangler.indexOf("[env.production]"));
  assert.match(
    top,
    /\[\[durable_objects\.bindings\]\]\nname = "CHAT_BUDGET"\nclass_name = "ChatBudget"/,
  );
  assert.match(
    top,
    /\[\[durable_objects\.bindings\]\]\nname = "CHAT_SESSION"\nclass_name = "ChatBudget"/,
  );
  assert.match(
    top,
    /\[\[migrations\]\]\ntag = "v1-chat-budget"\nnew_sqlite_classes = \["ChatBudget"\]/,
  );
  assert.equal(wrangler.match(/\[\[migrations\]\]/g).length, 1);
  assert.doesNotMatch(wrangler, /new_classes|script_name/);
  const docs = readFileSync(join(root, "docs/cloudflare-workers.md"), "utf8");
  assert.match(docs, /\[\[env\.production\.ratelimits\]\]\nname = "CHAT_RATE"/);
  assert.match(
    docs,
    /\[\[env\.production\.durable_objects\.bindings\]\]\nname = "CHAT_BUDGET"\nclass_name = "ChatBudget"/,
  );
  for (const name of [
    "TURNSTILE_SECRET_KEY",
    "CHAT_SESSION_SECRET",
    "TURNSTILE_SITE_KEY",
    "MISTRAL_API_KEY",
    "MISTRAL_MODEL",
    "MISTRAL_API_BASE",
    "CHAT_DAILY_GLOBAL",
    "CHAT_DAILY_PER_IP",
    "TTS_DAILY_GLOBAL",
    "TTS_DAILY_PER_IP",
  ]) {
    assert.ok(docs.includes(name), name);
  }
});

test("#385: the Worker guide documents the TTS route, model, limits, and cost ceiling", () => {
  const docs = readFileSync(join(root, "docs/cloudflare-workers.md"), "utf8");
  for (const text of [
    "/api/tts",
    "voxtral-mini-tts-3-1",
    "mistral-5-nano",
    "TTS_DAILY_GLOBAL",
    "TTS_DAILY_PER_IP",
    "$1.30/day/IP",
    "$65/day",
  ]) {
    assert.ok(docs.includes(text), text);
  }
});

test("#35: the Worker entry exports ChatBudget from a copy of chat-budget.mjs", async () => {
  const { entrySource, BUDGET_MODULE } = await import("./write-cf-entry.mjs");
  const src = entrySource(".output/server/index.mjs");
  assert.match(src, /^import \{ DurableObject \} from "cloudflare:workers";$/m);
  assert.match(
    src,
    new RegExp(`^import \\{ makeChatBudget \\} from "\\./${BUDGET_MODULE}";$`, "m"),
  );
  assert.match(src, /^export \{ default \} from "\.\/index\.mjs";$/m);
  assert.match(src, /^export const ChatBudget = makeChatBudget\(DurableObject\);$/m);
  // only the handler and the DO class are exported
  assert.deepEqual(src.match(/^export .*$/gm).length, 2);
  const script = readFileSync(join(root, "scripts/write-cf-entry.mjs"), "utf8");
  assert.match(
    script.replace(/\s+/g, " "),
    /copyFileSync\( ?join\(process\.cwd\(\), "src\/lib\/chat-budget\.mjs"\), join\(dirname\(entry\), BUDGET_MODULE\),? ?\)/,
  );
});

test("#35: the site key is committed (staging for build:cf, test key otherwise); no GitHub var", async () => {
  const k = await import("../src/lib/turnstile-keys.mjs");
  assert.equal(k.STAGING_TURNSTILE_SITE_KEY, "0x4AAAAAAFWlhnYXXvgEtMvS");
  assert.equal(k.siteKeyForBuild({ DEPLOY_TARGET: "cloudflare" }), "0x4AAAAAAFWlhnYXXvgEtMvS");
  assert.equal(k.siteKeyForBuild({}), "1x00000000000000000000AA");
  assert.equal(k.siteKeyForBuild(), "1x00000000000000000000AA");
  assert.equal(k.TURNSTILE_ACTION, "chat");
  assert.match(
    viteConfig,
    /"import\.meta\.env\.TURNSTILE_SITE_KEY": JSON\.stringify\(siteKeyForBuild\(process\.env\)\)/,
  );
  assert.doesNotMatch(deploy, /vars\.TURNSTILE/);
  // ADR 0011 allows exactly one Actions variable: the public Web Analytics token.
  const varsRefs = deploy.match(/vars\.[A-Za-z_][A-Za-z0-9_]*/g) ?? [];
  assert.deepEqual(
    varsRefs.filter((v) => v !== "vars.WEB_ANALYTICS_TOKEN"),
    [],
  );
  const step = job("staging").slice(job("staging").indexOf("- name: Smoke security headers"));
  assert.match(step, /frame-src https:\/\/challenges\\\.cloudflare\\\.com/);
});

test("#35: TURNSTILE_HOSTNAMES for the staging Preview is the workers.dev host only, never localhost", () => {
  const vars = wrangler.slice(
    wrangler.indexOf("[env.production.previews.vars]"),
    wrangler.indexOf("[[env.production.previews.d1_databases]]"),
  );
  assert.match(vars, /^TURNSTILE_HOSTNAMES = "staging-bica\.appelgriebsch\.workers\.dev"$/m);
  assert.doesNotMatch(wrangler, /TURNSTILE_HOSTNAMES = "[^"]*(localhost|127\.0\.0\.1|,)/);
  assert.equal(wrangler.match(/TURNSTILE_HOSTNAMES/g).length, 2); // production + Preview, not top level
  // never a secret in the repo
  const r = spawnSync(
    "git",
    ["grep", "-nE", 'TURNSTILE_SECRET_KEY *[=:] *"?[0-9A-Za-z]', "--", ".", ":!scripts/*.test.mjs"],
    { cwd: root, encoding: "utf8" },
  );
  assert.equal(
    r.stdout
      .split("\n")
      .filter((l) => l && !/1x0000|2x0000/.test(l))
      .join("\n"),
    "",
  );
});

const prod = wrangler.slice(wrangler.indexOf("[env.production]"));

test("#8/#311: production has its custom domain, chat bindings and push D1, but no auth", () => {
  assert.match(prod, /^\[env\.production\]\nname = "bica"\nworkers_dev = true\n/);
  assert.match(
    prod,
    /^routes = \[\{ pattern = "bica\.appelgriebsch\.org", custom_domain = true \}\]$/m,
  );
  assert.match(prod, /\[env\.production\.vars\]\nBICA_STAGE = "production"\n/);
  assert.match(prod, /^TURNSTILE_HOSTNAMES = "bica\.appelgriebsch\.org"$/m);
  const rate = prod.match(
    /\[\[env\.production\.ratelimits\]\]\nname = "CHAT_RATE"\nnamespace_id = "(\d+)"\nsimple = \{ limit = 6, period = 60 \}/,
  );
  assert.ok(rate);
  const stagingNs = wrangler.match(
    /\[\[env\.production\.previews\.ratelimits\]\]\nname = "CHAT_RATE"\nnamespace_id = "(\d+)"/,
  )[1];
  assert.notEqual(rate[1], stagingNs);
  assert.match(
    prod,
    /\[\[env\.production\.ratelimits\]\]\nname = "TTS_RATE"\nnamespace_id = "\d+"\nsimple = \{ limit = 30, period = 60 \}/,
  );
  assert.match(
    prod,
    /\[\[env\.production\.ratelimits\]\]\nname = "PUSH_RATE"\nnamespace_id = "\d+"\nsimple = \{ limit = 30, period = 60 \}/,
  );
  assert.match(
    prod,
    /\[\[env\.production\.durable_objects\.bindings\]\]\nname = "CHAT_BUDGET"\nclass_name = "ChatBudget"/,
  );
  assert.match(
    prod,
    /\[\[env\.production\.durable_objects\.bindings\]\]\nname = "CHAT_SESSION"\nclass_name = "ChatBudget"/,
  );
  assert.match(
    prod,
    /\[\[env\.production\.d1_databases\]\]\nbinding = "DB"\ndatabase_name = "bica-push-production"/,
  );
  assert.doesNotMatch(wrangler, /hyperdrive|DATABASE_URL|BETTER_AUT[H]|GROK_AUT[H]/);
});

test("#52: triggers, build guard, and no push or pull_request", () => {
  assert.match(
    deploy,
    /^on:\n {2}workflow_run:\n {4}workflows: \[CI\]\n {4}types: \[completed\]\n {4}branches: \[main\]\n {2}workflow_dispatch:\n {4}inputs:\n {6}artifact_run_id:/m,
  );
  assert.doesNotMatch(deploy, /^ {2}(push|pull_request|schedule):/m);
  assert.doesNotMatch(deploy, /pull_request/);
  const guard = job("build").slice(
    job("build").indexOf("    if: >-"),
    job("build").indexOf("    permissions:"),
  );
  for (const cond of [
    "github.event_name == 'workflow_dispatch' &&",
    "github.ref == 'refs/heads/main'",
    "github.event.workflow_run.conclusion == 'success'",
    "github.event.workflow_run.event == 'push'",
    "github.event.workflow_run.head_branch == 'main'",
    "github.event.workflow_run.head_repository.full_name == github.repository",
  ]) {
    assert.ok(guard.includes(cond), cond);
  }
});

test("#52: every action is pinned to a 40-hex SHA", () => {
  const uses = deploy.match(/^ *uses:.*$/gm);
  assert.ok(uses?.length);
  for (const line of uses) assert.match(line, /@[0-9a-f]{40}\b/);
});

test("#52: environments are staging, production, and none on build", () => {
  assert.match(job("staging"), /environment:\n {6}name: staging\n/);
  assert.match(job("production"), /environment:\n {6}name: production\n/);
  assert.doesNotMatch(job("build"), /environment:/);
  // #397: staging uses --env production only for the Preview config block,
  // never for a production deploy.
  assert.doesNotMatch(job("staging"), /wrangler\.js" deploy --env production/);
  assert.doesNotMatch(deploy, /: write\b|id-token/);
  assert.equal(deploy.match(/^\s*permissions:/gm).length, 4);
});

test("#52: staging needs build; production needs staging and build", () => {
  assert.match(job("staging"), /\n {4}needs: build\n/);
  assert.match(job("production"), /\n {4}needs: \[build, staging\]\n/);
});

test("#52: build:cf only in the release build, with BICA_BUILD_SHA", () => {
  assert.match(job("build"), /run: bun run build:cf\n/);
  assert.match(job("build"), /BICA_BUILD_SHA: \$\{\{ steps\.resolve\.outputs\.sha \}\}/);
  assert.doesNotMatch(job("staging") + job("production"), /(?:npm|bun) run build/);
  assert.doesNotMatch(deploy, /PUBLIC_HOSTNAME|VITE_PUBLIC_HOSTNAME/);
});

test("#52: tip of main is checked before each deploy and before remote changes", () => {
  for (const name of ["staging", "production"]) {
    const text = job(name);
    const deployCmd = name === "staging" ? 'wrangler.js" preview --env' : 'wrangler.js" deploy --env';
    const at = text.indexOf(deployCmd);
    assert.ok(at > 0, name);
    assert.ok(
      text.indexOf("git fetch --no-tags origin main") <
        text.indexOf("Install wrangler from the lockfile"),
    );
    const installAt = text.indexOf("Install wrangler from the lockfile");
    const guardAt = text.indexOf("- name: Refuse a stale release before remote changes");
    const provisionAt = text.indexOf("scripts/push-d1-provision.mjs");
    assert.ok(installAt < guardAt && guardAt < provisionAt && provisionAt < at, name);
    const guard = step(name, "Refuse a stale release before remote changes");
    assert.match(guard, /git fetch --no-tags origin main/);
    assert.match(guard, /git rev-parse origin\/main/);
  }
});

test("#52: one bica-worker artifact, 30 days, digest checked in every job", () => {
  assert.match(job("build"), /artifact=bica-worker-\$sha/);
  assert.match(job("build"), /name: \$\{\{ steps\.resolve\.outputs\.artifact \}\}/);
  assert.match(job("staging"), /name: \$\{\{ needs\.build\.outputs\.artifact \}\}/);
  assert.match(job("production"), /name: \$\{\{ needs\.build\.outputs\.artifact \}\}/);
  assert.match(job("build"), /retention-days: 30/);
  for (const name of ["build", "staging", "production"]) {
    assert.match(job(name), /run-id: \$\{\{[^}]+outputs\.run_id \}\}/);
    assert.match(job(name), /github-token: \$\{\{ github\.token \}\}/);
    assert.match(job(name), /artifact sha256:/);
  }
  assert.match(job("staging"), /DIGEST: \$\{\{ needs\.build\.outputs\.digest \}\}/);
  assert.match(job("production"), /DIGEST: \$\{\{ needs\.build\.outputs\.digest \}\}/);
  assert.match(job("staging"), /\[ "\$digest" != "\$DIGEST" \]/);
  assert.match(job("production"), /\[ "\$digest" != "\$DIGEST" \]/);
});

test("#52: wrangler comes from the lockfile; no npx or bunx wrangler deploy", () => {
  for (const name of ["staging", "production"]) {
    const text = job(name);
    assert.match(text, /bun install --frozen-lockfile --ignore-scripts/);
    assert.match(text, /Bun\.JSONC\.parse/);
    assert.match(text, /packages\.wrangler/);
    assert.match(text, /node "\$GITHUB_WORKSPACE\/node_modules\/wrangler\/bin\/wrangler\.js"/);
  }
  assert.doesNotMatch(deploy, /wrangler@/);
  assert.doesNotMatch(deploy, /npm install --prefix/);
  assert.doesNotMatch(deploy, /\$RUNNER_TEMP\/wrangler/);
  assert.doesNotMatch(deploy, /npx wrangler deploy\b/);
  assert.doesNotMatch(deploy, /bunx wrangler deploy\b/);
});

// #56 W-2: the wrangler install + version check runs in the jobs holding the
// Cloudflare token, so each guard must stay fail-closed, not just present.
function wranglerInstall(name) {
  const m = job(name).match(
    /\n {6}- name: Install wrangler from the lockfile\n((?: {8}(?!run: ).*\n)*) {8}run: \|\n((?: {10}.*\n)+)/,
  );
  assert.ok(m, `${name}: Install wrangler from the lockfile step`);
  return { keys: m[1], script: m[2] };
}

test("#56 W-2: the lockfile wrangler install and version check fail closed", () => {
  for (const name of ["staging", "production"]) {
    const { keys, script } = wranglerInstall(name);
    assert.equal(keys, "", `${name}: no extra keys (continue-on-error, if) on the install step`);
    assert.match(script, /^ {10}bun install --frozen-lockfile --ignore-scripts$/m, name);
    assert.equal(script.match(/bun install/g).length, 1, name);
    assert.match(script, /^ {10}version=\$\(bun -e '[^'\n]+'\)$/m, `${name}: version read`);
    assert.ok(
      script.includes(
        [
          '          if ! [[ "$version" =~ ^[0-9]+\\.[0-9]+\\.[0-9]+$ ]]; then',
          `            echo "::error::no wrangler version in bun.lock ('$version')"; exit 1`,
          "          fi",
        ].join("\n"),
      ),
      `${name}: empty or unparseable locked version fails`,
    );
    assert.ok(
      script.includes(
        [
          '          case "$got" in',
          '            *"$version"*) ;;',
          '            *) echo "::error::wrangler $got does not contain $version"; exit 1 ;;',
          "          esac",
        ].join("\n"),
      ),
      `${name}: version mismatch fails`,
    );
    assert.doesNotMatch(script, /\|\| true|\|\| :|set \+e/, name);
  }
  assert.doesNotMatch(deploy, /continue-on-error/);
  const coe = [...ci.matchAll(/continue-on-error/g)];
  assert.equal(coe.length, 0, "ci.yml: dependency audits are gating");
  assert.match(ci, /- name: Full audit \(high severity\)\n {8}run: bun audit --audit-level=high\n/);
});

test("#56 W-2: the bun.lock wrangler read returns the installed version; the guard rejects empty", () => {
  const { script } = wranglerInstall("staging");
  const snippet = script.match(/^ {10}version=\$\(bun -e '([^'\n]+)'\)$/m)[1];
  const r = spawnSync("bun", ["-e", snippet], { cwd: root, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const installed = JSON.parse(
    readFileSync(join(root, "node_modules/wrangler/package.json"), "utf8"),
  ).version;
  assert.equal(r.stdout.trim(), installed);
  const guard = script.match(/^ {10}if ! \[\[ "\$version" =~ [\s\S]*?^ {10}fi$/m)[0];
  for (const [version, status] of [
    ["", 1],
    ["undefined", 1],
    ["4x.1y.0z", 1],
    ["4.150", 1],
    ["4.150.0\n", 1],
    [installed, 0],
  ]) {
    const g = spawnSync("bash", ["-euo", "pipefail", "-c", guard], {
      env: { ...process.env, version },
      encoding: "utf8",
    });
    assert.equal(g.status, status, `version=${JSON.stringify(version)}: ${g.stdout}`);
  }
});

test("#56 W-1: no dependency install scripts run (bunfig ignoreScripts, empty trustedDependencies)", () => {
  assert.deepEqual(pkg.trustedDependencies, []);
  assert.match(
    readFileSync(join(root, "bunfig.toml"), "utf8"),
    /^\[install\]\nignoreScripts = true$/m,
  );
});

test("#52: artifact_run_id is an env var and never interpolated into a script", () => {
  assert.match(job("build"), /ARTIFACT_RUN_ID: \$\{\{ inputs\.artifact_run_id \}\}/);
  assert.match(job("build"), /BICA_CONFIG_MIGRATION: \$\{\{ inputs\.config_migration_sha \}\}/);
  assert.match(job("build"), /bash scripts\/resolve-redeploy\.sh/);
  assert.match(
    readFileSync(join(root, "scripts/resolve-redeploy.sh"), "utf8"),
    /\^\[0-9\]\{1,20\}\$/,
  );
  const runs = deploy.split(/\n {6}run: \|\n/).slice(1);
  for (const block of runs) assert.doesNotMatch(block.split(/\n {6}\S/)[0], /\$\{\{ inputs\./);
  for (const line of deploy.split("\n")) {
    if (!line.includes("${{ inputs.")) continue;
    assert.ok(
      /run-name:/.test(line) || /ARTIFACT_RUN_ID:/.test(line) || /BICA_CONFIG_MIGRATION:/.test(line),
      line,
    );
  }
});

test("#52/#60: both jobs smoke health for their stage and the expected sha", () => {
  // #397: both jobs call smoke-health.sh with 3 args. The staging Preview
  // proves CF_VERSION_METADATA separately (non-dev version check).
  assert.match(job("staging"), /bash scripts\/smoke-health\.sh "\$url" staging "\$SHA"\n/);
  assert.match(job("production"), /bash scripts\/smoke-health\.sh "\$url" production "\$SHA"\n/);
});

test("#73: version_metadata bound per env; staging smoke fails without the deployed version id", () => {
  // Bindings are not inherited, so the top level stays without it (local dev
  // reports "dev") and each env binds CF_VERSION_METADATA itself.
  assert.doesNotMatch(wrangler.slice(0, wrangler.indexOf("[env.production]")), /version_metadata/);
  for (const env of ["production", "production.previews"]) {
    assert.match(
      wrangler,
      new RegExp(`\\[env\\.${env}\\.version_metadata\\]\\nbinding = "CF_VERSION_METADATA"`),
    );
  }
  // #397: the Preview smoke proves CF_VERSION_METADATA is bound by asserting
  // the health endpoint reports a non-dev version. The deployment id from the
  // Preview JSON is not asserted against CF_VERSION_METADATA.id (different
  // systems, may differ).
  assert.match(job("staging"), /test "\$version" != "dev"/);
  assert.match(job("staging"), /CF_VERSION_METADATA is not bound/);
  // The script takes the expected version as an optional 4th argument.
  assert.match(smokeHealth, /version=\$\{4:-\}/);
  assert.match(smokeHealth, /jq -r \.version/);
  // Production keeps calling it with 3 arguments.
  assert.match(job("production"), /bash scripts\/smoke-health\.sh "\$url" production "\$SHA"\n/);
});

test("#60: smoke-health.sh keeps the last body and reports it", () => {
  assert.match(smokeHealth, /last=\$body/);
  assert.match(smokeHealth, /::error::.*sha=\$sha.*\(last: \$seen\)/);
  assert.match(smokeHealth, /stage=\$\(jq -r \.stage <<<"\$last"/);
  assert.match(smokeHealth, /no response/);
  assert.match(smokeHealth, /attempts=\$\{SMOKE_ATTEMPTS:-12\}/);
  assert.match(smokeHealth, /pause=\$\{SMOKE_SLEEP:-5\}/);
  assert.match(smokeHealth, /curl --fail-with-body -sS --max-time 10/);
  assert.match(smokeHealth, /^set -euo pipefail$/m);
  assert.match(smokeHealth, /test "\$\(jq -r \.ok <<<"\$body"\)" = true$/m);
});

test(
  "#60: smoke-health.sh behaviour",
  {
    skip:
      spawnSync("bash", ["-c", "command -v jq >/dev/null && command -v curl >/dev/null"]).status !==
      0,
  },
  async () => {
    const A = "a".repeat(40);
    const B = "b".repeat(40);
    const V = "01234567-89ab-cdef-0123-456789abcdef";
    const env = { ...process.env, SMOKE_ATTEMPTS: "2", SMOKE_SLEEP: "0" };
    const server = createServer((req, res) => {
      // /down/api/health answers like a Worker without a stage: 503 {"ok":false}.
      const down = req.url.startsWith("/down/");
      const body = JSON.stringify(
        down ? { ok: false } : { ok: true, stage: "staging", sha: A, version: V },
      );
      res.writeHead(down ? 503 : 200, {
        "content-type": "application/json",
        "content-length": Buffer.byteLength(body),
      });
      res.end(body);
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = server.address().port;
    // execFile, not spawnSync: a sync child blocks this event loop, so the stub never answers.
    const run = (url, sha, version) =>
      new Promise((resolve) => {
        execFile(
          "bash",
          ["scripts/smoke-health.sh", url, "staging", sha, ...(version ? [version] : [])],
          { cwd: root, env, encoding: "utf8" },
          (err, stdout, stderr) => resolve({ status: err ? (err.code ?? 1) : 0, stdout, stderr }),
        );
      });
    try {
      const ok = await run(`http://127.0.0.1:${port}`, A);
      assert.equal(ok.status, 0, ok.stdout + ok.stderr);
      const bad = await run(`http://127.0.0.1:${port}`, B);
      assert.equal(bad.status, 1);
      assert.match(bad.stdout, new RegExp(`sha=${B}`));
      assert.match(bad.stdout, new RegExp(`last: stage=staging sha=${A}`));
      // S-2: a 503 body is kept, so the error shows it instead of "no response".
      const down = await run(`http://127.0.0.1:${port}/down`, A);
      assert.equal(down.status, 1);
      assert.match(down.stdout, /last: stage=null sha=null/);
      assert.doesNotMatch(down.stdout, /last: no response/);
      // #73: with a 4th argument the version id is asserted too; 3 args still work.
      const okV = await run(`http://127.0.0.1:${port}`, A, V);
      assert.equal(okV.status, 0, okV.stdout + okV.stderr);
      const badV = await run(`http://127.0.0.1:${port}`, A, "f".repeat(36));
      assert.equal(badV.status, 1);
      assert.match(badV.stdout, /version=ffffffffffffffffffffffffffffffff/);
      assert.match(badV.stdout, new RegExp(`last: stage=staging sha=${A} version=${V}`));
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
    const closed = createServer();
    await new Promise((resolve) => closed.listen(0, "127.0.0.1", resolve));
    const closedPort = closed.address().port;
    await new Promise((resolve) => closed.close(resolve));
    const none = await run(`http://127.0.0.1:${closedPort}`, A);
    assert.equal(none.status, 1);
    assert.match(none.stdout, /last: no response/);
  },
);

test("#67 S-3: staging and production have no job-level if; the manual-run CI guard is fatal", () => {
  // A job-level `if: always()` would let production run after staging failed.
  assert.doesNotMatch(job("staging"), /^ {4}if:/m);
  assert.doesNotMatch(job("production"), /^ {4}if:/m);
  assert.match(job("build"), /^\s+test "\$conclusion" = success$/m);
  assert.doesNotMatch(job("build"), /test "\$conclusion" = success\s*\|\|/);
});

test("#52: production failure summary says do not re-run and names the rollback", () => {
  const text = job("production");
  const summary = text.slice(text.indexOf("- name: Summary"));
  assert.match(summary, /Do not re-run; roll back/);
  assert.match(summary, /wrangler rollback --env production/);
  assert.match(summary, /steps\.deploy\.outputs\.attempted/);
  const deployCall = text.indexOf('wrangler.js" deploy --env');
  const attempted = text.indexOf('echo "attempted=true" >> "$GITHUB_OUTPUT"');
  assert.ok(attempted > -1 && attempted < deployCall);
  const live = text.indexOf('wrangler.js" deployments list --env production --json');
  assert.ok(live > -1 && live < text.indexOf('wrangler.js" deploy --env'));
});

test("#52: the old deploy workflows are gone", () => {
  assert.equal(existsSync(join(root, ".github/workflows/deploy-staging.yml")), false);
  assert.equal(existsSync(join(root, ".github/workflows/deploy-production.yml")), false);
  const r = spawnSync(
    "git",
    [
      "grep",
      "-n",
      "deploy-staging.yml\\|deploy-production.yml",
      "--",
      ".",
      ":!scripts/cloudflare-config.test.mjs",
    ],
    { cwd: root, encoding: "utf8" },
  );
  assert.equal(r.stdout, "");
});

test("#17: docs: wrangler-only rollback, no Vercel fallback; env protection and token", () => {
  const docs = readFileSync(join(root, "docs/cloudflare-workers.md"), "utf8");
  const sec = (h) => docs.slice(docs.indexOf(h), docs.indexOf("\n### ", docs.indexOf(h) + 1) >>> 0);
  const rb = sec("### Rollback");
  assert.match(rb, /wrangler rollback --env production/);
  assert.match(rb, /not only code/);
  assert.match(rb, /Data in Durable Objects is not rolled back/);
  assert.match(rb, /v1-chat-budget/);
  assert.match(rb, /versions view <id> --env production/);
  assert.match(rb, /git diff <sha> main -- wrangler\.toml/);
  assert.match(rb, /Only Worker secrets stay as they are now/);
  assert.doesNotMatch(rb, /code only/);
  assert.match(rb, /no Vercel fallback/i);
  const adr = readFileSync(join(root, "docs/adr/0003-production-workers.md"), "utf8");
  assert.match(adr, /not only code/);
  assert.match(adr, /30 days/);
  assert.doesNotMatch(adr, /code only/);
  assert.doesNotMatch(readFileSync(join(root, "README.md"), "utf8"), /code only/);
  assert.doesNotMatch(rb, /CNAME|Detach|Recreate/);
  assert.match(docs, /must have \*\*both\*\*/);
  assert.match(docs, /\*\*`main` only\*\*/);
  assert.match(docs, /Required reviewers: Andreas/);
  const tok = sec("### Prod API token");
  assert.match(tok, /developers\.cloudflare\.com\/api\/resources\/workers\/subresources\/domains/);
  assert.match(tok, /no DNS Edit and no SSL and Certificates/);
});

// Allowed only in docs/cloudflare-workers.md: the explicit "no Vercel" notes.
function vercelLeftovers(out) {
  return out
    .split("\n")
    .filter(
      (l) =>
        l &&
        !(
          l.startsWith("docs/cloudflare-workers.md:") &&
          (l.includes("There is no Vercel build (#17).") ||
            l.includes("There is no Vercel fallback (#17):"))
        ),
    );
}

test("#17: no Vercel leftovers in src, scripts, package.json, workflows or config", () => {
  const r = spawnSync(
    "git",
    [
      "grep",
      "-nIi",
      "vercel",
      "--",
      "src",
      "scripts",
      "server",
      ".github",
      "package.json",
      "vite.config.ts",
      "eslint.config.mjs",
      "wrangler.toml",
      ".gitignore",
      "docs/cloudflare-workers.md",
      ":!scripts/cloudflare-config.test.mjs",
      ":!scripts/chat.test.mjs",
    ],
    { cwd: root, encoding: "utf8" },
  );
  const leftovers = vercelLeftovers(r.stdout || "");
  assert.equal(leftovers.join("\n"), "", leftovers.join("\n"));
  // mutants: the allowlist applies only to the Workers docs
  assert.deepEqual(vercelLeftovers("src/lib/x.ts:1:// Vercel fallback path (#17)"), [
    "src/lib/x.ts:1:// Vercel fallback path (#17)",
  ]);
  assert.deepEqual(vercelLeftovers("scripts/a.mjs:2:// There is no Vercel build"), [
    "scripts/a.mjs:2:// There is no Vercel build",
  ]);
  assert.deepEqual(
    vercelLeftovers("docs/cloudflare-workers.md:9:There is no Vercel fallback (#17): x"),
    [],
  );
  assert.deepEqual(vercelLeftovers("docs/cloudflare-workers.md:9:Deploy to Vercel"), [
    "docs/cloudflare-workers.md:9:Deploy to Vercel",
  ]);
  // only the two exact phrases: a looser docs mention still fails
  assert.deepEqual(vercelLeftovers("docs/cloudflare-workers.md:9:Vercel fallback is fine (#17)"), [
    "docs/cloudflare-workers.md:9:Vercel fallback is fine (#17)",
  ]);
  assert.deepEqual(
    vercelLeftovers("docs/cloudflare-workers.md:9:There is no Vercel build (#17)."),
    [],
  );
  assert.doesNotMatch(pkg.scripts.build, /vercel/i);
  assert.ok(
    !Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).some((n) => /vercel/i.test(n)),
  );
});

test("prod smoke retries health and GET / ~60 s, tolerates DNS lag, then fails loudly", () => {
  const prodJob = job("production");
  const step = prodJob.slice(prodJob.indexOf("- name: Smoke /api/health and /"));
  assert.match(step, /bash scripts\/smoke-health\.sh "\$url" production "\$SHA"/);
  assert.match(
    smokeHealth,
    /body=\$\(curl --fail-with-body -sS --max-time 10 "\$url\/api\/health" \|\| true\)/,
  );
  assert.match(smokeHealth, /SMOKE_ATTEMPTS:-12/);
  assert.match(smokeHealth, /SMOKE_SLEEP:-5/);
  const loops = step.match(/for i in \$\(seq 1 12\); do/g) ?? [];
  assert.equal(loops.length, 1);
  assert.equal((step.match(/\[ "\$i" -lt 12 \] && sleep 5/g) ?? []).length, 1);
  // GET /: tolerated per attempt, 200 ends the step
  assert.match(
    step,
    /code=\$\(curl -sS -o \/dev\/null -w '%\{http_code\}' --max-time 10 "\$url\/" \|\| true\)/,
  );
  assert.match(step, /\[ "\$code" = 200 \] && \{ echo "GET \/ 200 \(attempt \$i\)"; exit 0; \}/);
  // diagnostics come from the last loop attempt, not a fresh request
  assert.match(step, /if \[ "\$i" -eq 12 \]; then/);
  assert.match(
    step,
    /code=\$\(curl -sS -D \/tmp\/headers -o \/tmp\/body -w '%\{http_code\}' --max-time 10 "\$url\/" \|\| true\)/,
  );
  assert.equal((step.match(/curl -sS -D \/tmp\/headers/g) ?? []).length, 1);
  assert.match(step, /if \[ "\$code" = 000 \]; then code="no response"; fi/);
  assert.match(step, /head -c 2048 \/tmp\/body/);
  assert.match(step, /::error::GET \/ never returned 200[^\n]*\n\s+exit 1/);
  for (const c of step.match(/curl [^\n]*/g)) assert.match(c, /--max-time 10\b/, c);
  for (const c of smokeHealth.match(/curl [^\n]*/g)) assert.match(c, /--max-time 10\b/, c);
  // health (~60 s) plus GET / (~60 s) fits the step (7 min) and the job (20 min)
  assert.match(step, /timeout-minutes: 7\b/);
  assert.match(prodJob, /\n {4}timeout-minutes: 20\n/);
  assert.doesNotMatch(step, /secrets\.|TOKEN/);
});

test("#55: staging Preview and production both set CSP_ENFORCE", () => {
  const block = (env) => {
    const start = wrangler.indexOf(`[env.${env}.vars]`);
    const rest = wrangler.slice(start + 1);
    const next = rest.search(/\n\[/);
    return wrangler.slice(start, next === -1 ? undefined : start + 1 + next);
  };
  assert.match(block("production.previews"), /^CSP_ENFORCE = "1"$/m);
  assert.match(block("production"), /^CSP_ENFORCE = "1"$/m);
  assert.equal(wrangler.match(/^CSP_ENFORCE = "1"$/gm).length, 2);
});

test("#42 W1: PUBLIC_HOSTNAME equals TURNSTILE_HOSTNAMES; the build takes no public host", () => {
  const block = (env) => {
    const start = wrangler.indexOf(`[env.${env}.vars]`);
    const rest = wrangler.slice(start + 1);
    const next = rest.search(/\n\[/);
    return wrangler.slice(start, next === -1 ? undefined : start + 1 + next);
  };
  const pub = (env) => block(env).match(/PUBLIC_HOSTNAME = "([^"]+)"/)[1];
  const tsHost = (env) => block(env).match(/TURNSTILE_HOSTNAMES = "([^"]+)"/)[1];
  assert.equal(pub("production.previews"), "staging-bica.appelgriebsch.workers.dev");
  assert.equal(pub("production"), "bica.appelgriebsch.org");
  assert.equal(pub("production.previews"), tsHost("production.previews"));
  assert.equal(pub("production"), tsHost("production"));
  assert.doesNotMatch(wrangler.slice(0, wrangler.indexOf("[env.production]")), /PUBLIC_HOSTNAME/);
  // Removed build-time var. This assertion is the only place that name remains.
  assert.doesNotMatch(deploy + ci, /VITE_PUBLIC_HOSTNAME/);
  assert.doesNotMatch(deploy, /PUBLIC_HOSTNAME/);
  assert.match(deploy, /BICA_BUILD_SHA: \$\{\{ steps\.resolve\.outputs\.sha \}\}/);
  // #397: the staging URL comes from the Preview JSON output, not log grep.
  assert.doesNotMatch(deploy, /grep -oE 'https:/);
  assert.match(job("staging"), /jq -r 'select\(\.type == "preview"\) \| \.preview_urls\[0\]'/);
  assert.match(
    job("production"),
    new RegExp(`url=https://${pub("production").replace(/\./g, "\\.")}\n`),
  );
  const grep = spawnSync(
    "git",
    ["grep", "-n", "VITE_PUBLIC_HOSTNAME", "--", ".", ":!scripts/cloudflare-config.test.mjs"],
    { cwd: root, encoding: "utf8" },
  );
  assert.equal(grep.stdout, "");
});

test("#61: CI build:cf sets PUBLIC_HOSTNAME in a step env, nowhere else in ci.yml", () => {
  const step = ci.match(
    /- run: bun run build:cf\n {8}env:\n(?: {10}#[^\n]*\n)* {10}PUBLIC_HOSTNAME: (\S+)\n/,
  );
  assert.ok(step, "step-level env directly under build:cf");
  assert.ok(
    ["bica.appelgriebsch.org", "staging-bica.appelgriebsch.workers.dev"].includes(step[1]),
    step[1],
  );
  assert.equal(ci.match(/PUBLIC_HOSTNAME/g).length, 1);
});

test("#8: CI dry-runs the production env without a token", () => {
  assert.match(ci, /run: bunx wrangler deploy --dry-run --env production --config wrangler\.toml/);
});

test("#67 W-2: tip and digest guards fail with ::error:: and exit 1", () => {
  const bodies = (text) =>
    [...text.matchAll(/if \[ "\$SHA" != "\$tip" \]; then\n([\s\S]*?)\n *fi/g)].map((m) => m[1]);
  for (const name of ["staging", "production"]) {
    const tip = step(name, "This SHA is still the tip of main");
    const guard = step(name, "Refuse a stale release before remote changes");
    for (const block of [tip, guard]) {
      const found = bodies(block);
      assert.equal(found.length, 1, name);
      const body = found[0];
      assert.match(body, /echo "::error::[^\n]*"\n\s+exit 1/);
      assert.doesNotMatch(body, /\|\| true/);
      assert.doesNotMatch(body, /\btrue\b/);
    }
  }
  for (const name of ["staging", "production"]) {
    const st = step(name, "Verify artifact digest");
    assert.doesNotMatch(st, /\|\| true/);
    for (const cmp of ["DIGEST", "recorded"]) {
      assert.match(
        st,
        new RegExp(
          `if \\[ "\\$digest" != "\\$${cmp}" \\]; then\\n\\s+echo "::error::artifact digest[^\\n]*expected[^\\n]*got[^\\n]*"\\n\\s+exit 1`,
        ),
      );
    }
  }
  const fetched = step("build", "Verify downloaded artifact");
  assert.doesNotMatch(fetched, /\|\| true/);
  assert.match(
    fetched,
    /if \[ "\$digest" != "\$recorded" \]; then\n\s+echo "::error::artifact digest[^\n]*expected[^\n]*got[^\n]*"\n\s+exit 1/,
  );
});

test("#67 W-2: checkouts pin the ref and do not persist credentials", () => {
  const build = job("build");
  assert.match(build, /ref: \$\{\{ steps\.resolve\.outputs\.sha \}\}/);
  assert.match(build, /HEAD_SHA: \$\{\{ github\.event\.workflow_run\.head_sha \}\}/);
  assert.match(build, /sha=\$HEAD_SHA/);
  assert.match(job("staging"), /ref: \$\{\{ github\.sha \}\}/);
  assert.match(job("production"), /ref: \$\{\{ github\.sha \}\}/);
  const steps =
    deploy.match(
      /- (?:if:[^\n]*\n {8})?uses: actions\/checkout@[0-9a-f]{40}[\s\S]*?(?=\n {6}- )/g,
    ) ?? [];
  assert.equal(steps.length, (deploy.match(/uses: actions\/checkout@/g) ?? []).length);
  assert.equal(steps.length, 4);
  for (const s of steps) assert.match(s, /persist-credentials: false/);
});

test(
  "#67 W-2: resolve-redeploy.sh failure behaviour",
  { skip: spawnSync("bash", ["-c", "command -v jq >/dev/null"]).status !== 0 },
  () => {
    const dir = mkdtempSync(join(tmpdir(), "redeploy-"));
    const log = join(dir, "calls");
    const outFile = join(dir, "github_output");
    const gh = join(dir, "gh");
    writeFileSync(
      gh,
      `#!/bin/sh
printf '%s\\n' "$*" >> ${JSON.stringify(log)}
[ "\${1:-}" = api ] || exit 1
case "\${2:-}" in
  repos/o/r/actions/runs/*/artifacts) cat "\${STUB_ARTIFACTS}" ;;
  repos/o/r/actions/runs/*) cat "\${STUB_RUN}" ;;
  repos/o/r/compare/*...main) cat "\${STUB_COMPARE}" ;;
  repos/o/r/compare/*) if [ -n "\${STUB_RENAME_COMPARE:-}" ]; then cat "\${STUB_RENAME_COMPARE}"; else echo '{"status":"ahead"}'; fi ;;
  *) exit 1 ;;
esac
`,
    );
    chmodSync(gh, 0o755);
    const sha = "a".repeat(40);
    const sha2 = "b".repeat(40);
    const baseRun = {
      path: ".github/workflows/deploy.yml",
      head_branch: "main",
      repository: { full_name: "o/r" },
    };
    const one = (name, expired = false) => ({ artifacts: [{ name, expired }] });
    const run = (id, files = {}) => {
      writeFileSync(log, "");
      writeFileSync(outFile, "");
      const paths = {};
      for (const [key, value] of Object.entries(files)) {
        const p = join(dir, `${key}.json`);
        writeFileSync(p, JSON.stringify(value));
        paths[key] = p;
      }
      const r = spawnSync("bash", ["scripts/resolve-redeploy.sh"], {
        cwd: root,
        encoding: "utf8",
        env: {
          ...process.env,
          PATH: `${dir}:${process.env.PATH}`,
          ARTIFACT_RUN_ID: id,
          REPOSITORY: "o/r",
          GITHUB_OUTPUT: outFile,
          GH_TOKEN: "test",
          STUB_RUN: paths.run ?? "",
          STUB_ARTIFACTS: paths.artifacts ?? "",
          STUB_COMPARE: paths.compare ?? "",
        },
      });
      return {
        status: r.status,
        stdout: r.stdout ?? "",
        stderr: r.stderr ?? "",
        output: readFileSync(outFile, "utf8"),
        calls: readFileSync(log, "utf8"),
      };
    };
    const fail = (id, files = {}) => {
      const r = run(id, files);
      assert.equal(r.status, 1, `${id}\n${r.stdout}${r.stderr}`);
      assert.match(r.stdout + r.stderr, /::error::/);
      return r;
    };
    try {
      const src = readFileSync(join(root, "scripts/resolve-redeploy.sh"), "utf8");
      assert.doesNotMatch(src, /--jq/);
      for (const id of ["12a", "$(id)"]) {
        const r = fail(id);
        assert.equal(r.calls, "", id);
      }
      fail("42", { run: { ...baseRun, path: "nope.yml" } });
      fail("42", { run: { ...baseRun, head_branch: "dev" } });
      fail("42", { run: { ...baseRun, repository: { full_name: "e/r" } } });
      const none = fail("42", { run: baseRun, artifacts: { artifacts: [] } });
      assert.match(none.stdout, /30 days/);
      fail("42", {
        run: baseRun,
        artifacts: {
          artifacts: [
            { name: `bica-worker-${sha}`, expired: false },
            { name: `bica-worker-${sha2}`, expired: false },
          ],
        },
      });
      fail("42", { run: baseRun, artifacts: one(`bica-worker-${sha}`, true) });
      fail("42", { run: baseRun, artifacts: one("not-a-worker") });
      const good = one(`bica-worker-${sha}`);
      for (const status of ["behind", "diverged"]) {
        fail("42", { run: baseRun, artifacts: good, compare: { status } });
      }
      for (const status of ["ahead", "identical"]) {
        const r = run("42", { run: baseRun, artifacts: good, compare: { status } });
        assert.equal(r.status, 0, r.stdout + r.stderr);
        assert.match(r.output, /^mode=redeploy$/m);
        assert.match(r.output, new RegExp(`^sha=${sha}$`, "m"));
        assert.match(r.output, new RegExp(`^artifact=bica-worker-${sha}$`, "m"));
        assert.match(r.output, /^run_id=42$/m);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
);

test("redeploy applies the verified config migration before staging and production changes", () => {
  assert.match(job("build"), /config_migration: \$\{\{ steps\.resolve\.outputs\.config_migration \}\}/);
  for (const name of ["staging", "production"]) {
    const text = job(name);
    const apply = step(name, "Apply reviewed config migration");
    assert.match(apply, /if: needs\.build\.outputs\.config_migration != ''/);
    assert.match(apply, /CONFIG_MIGRATION: \$\{\{ needs\.build\.outputs\.config_migration \}\}/);
    assert.match(apply, /GH_TOKEN: \$\{\{ github\.token \}\}/);
    assert.match(apply, /gh api "repos\/\$REPOSITORY\/contents\/wrangler\.toml\?ref=\$CONFIG_MIGRATION"/);
    assert.match(apply, /> "\$RUNNER_TEMP\/release\/worker\/wrangler\.toml"/);
    const extract = text.indexOf("tar -xzf");
    const applyAt = text.indexOf("- name: Apply reviewed config migration");
    const provision = text.indexOf("scripts/push-d1-provision.mjs");
    assert.ok(extract >= 0 && applyAt > extract, name);
    assert.ok(provision > applyAt, name);
  }
});

test(
  "#395: resolve-redeploy.sh enforces the recorded rename barrier and skips it on the zero SHA",
  { skip: spawnSync("bash", ["-c", "command -v jq >/dev/null"]).status !== 0 },
  () => {
    const dir = mkdtempSync(join(tmpdir(), "redeploy-rename-"));
    const log = join(dir, "calls");
    const outFile = join(dir, "github_output");
    const gh = join(dir, "gh");
    writeFileSync(
      gh,
      `#!/bin/sh
printf '%s\\n' "$*" >> ${JSON.stringify(log)}
[ "\${1:-}" = api ] || exit 1
case "\${2:-}" in
  repos/o/r/actions/runs/*/artifacts) cat "\${STUB_ARTIFACTS}" ;;
  repos/o/r/actions/runs/*) cat "\${STUB_RUN}" ;;
  repos/o/r/contents/wrangler.toml?ref=*) cat "\${STUB_CONFIG}" ;;
  repos/o/r/compare/*...main)
    if [ "\${2:-}" = "repos/o/r/compare/\${ARTIFACT_SHA}...main" ]; then
      cat "\${STUB_COMPARE}"
    else
      cat "\${STUB_MIGRATION_COMPARE}"
    fi
    ;;
  repos/o/r/compare/*) cat "\${STUB_RENAME_COMPARE}" ;;
  *) exit 1 ;;
esac
`,
    );
    chmodSync(gh, 0o755);
    const sha = "a".repeat(40);
    const placeholder = "0".repeat(40);
    // #395: the production cutover recorded the PR #399 merge on main.
    const recordedSha = "d501b8d44009228fdb4247495816e0d36859f238";
    const baseRun = {
      path: ".github/workflows/deploy.yml",
      head_branch: "main",
      repository: { full_name: "o/r" },
    };
    const one = (name, expired = false) => ({ artifacts: [{ name, expired }] });
    const migration = "c".repeat(40);
    const config = (text) => ({ content: Buffer.from(text).toString("base64") });
    const migratedConfig = config(
      'name = "bica-inert"\n[env.production]\nname = "bica"\n[[env.production.previews.d1_databases]]\ndatabase_name = "bica-push-staging"\n[[env.production.previews.ratelimits]]\n[[env.production.previews.durable_objects.bindings]]\n[env.production.previews.version_metadata]\n',
    );
    const oldConfig = config('name = "bica"\n[env.production]\nname = "bica-production"\n');

    // The committed script records the production rename SHA, so the barrier
    // is active. A zero-SHA variant proves the skip path still works.
    const src = readFileSync(join(root, "scripts/resolve-redeploy.sh"), "utf8");
    assert.match(src, /PRODUCTION_RENAME_SHA/);
    assert.match(src, /BICA_CONFIG_MIGRATION/);
    assert.ok(
      src.includes(`PRODUCTION_RENAME_SHA="${recordedSha}"`),
      "recorded rename SHA in committed script",
    );
    const skippedSrc = src.replace(
      `PRODUCTION_RENAME_SHA="${recordedSha}"`,
      `PRODUCTION_RENAME_SHA="${placeholder}"`,
    );
    assert.notEqual(skippedSrc, src, "variant differs from committed script");
    const skippedScript = join(dir, "resolve-redeploy-skipped.sh");
    writeFileSync(skippedScript, skippedSrc);

    const run = (scriptPath, id, files = {}, extraEnv = {}) => {
      writeFileSync(log, "");
      writeFileSync(outFile, "");
      const paths = {};
      for (const [key, value] of Object.entries(files)) {
        const p = join(dir, `${key}.json`);
        writeFileSync(p, JSON.stringify(value));
        paths[key] = p;
      }
      const r = spawnSync("bash", [scriptPath], {
        cwd: root,
        encoding: "utf8",
        env: {
          ...process.env,
          PATH: `${dir}:${process.env.PATH}`,
          ARTIFACT_RUN_ID: id,
          REPOSITORY: "o/r",
          GITHUB_OUTPUT: outFile,
          GH_TOKEN: "test",
          STUB_RUN: paths.run ?? "",
          STUB_ARTIFACTS: paths.artifacts ?? "",
          STUB_COMPARE: paths.compare ?? "",
          STUB_RENAME_COMPARE: paths.renameCompare ?? "",
          STUB_MIGRATION_COMPARE: paths.migrationCompare ?? "",
          STUB_CONFIG: paths.config ?? "",
          ARTIFACT_SHA: sha,
          ...extraEnv,
        },
      });
      return {
        status: r.status,
        stdout: r.stdout ?? "",
        stderr: r.stderr ?? "",
        output: readFileSync(outFile, "utf8"),
        calls: readFileSync(log, "utf8"),
      };
    };
    try {
      const good = one(`bica-worker-${sha}`);
      const onMain = { status: "identical" };
      const committed = join(root, "scripts/resolve-redeploy.sh");

      // Zero-SHA variant: the barrier is skipped. The rename compare endpoint
      // is never called, so the stub does not need STUB_RENAME_COMPARE.
      const skipped = run(skippedScript, "42", { run: baseRun, artifacts: good, compare: onMain });
      assert.equal(skipped.status, 0, skipped.stdout + skipped.stderr);
      assert.match(skipped.output, /^mode=redeploy$/m);
      assert.doesNotMatch(skipped.calls, /compare\/a{40}\.\.\.0{40}/);

      // Committed script: barrier active with the recorded SHA. Pre-rename
      // artifact ("behind"): refused, and the compare targets the recorded SHA.
      const before = run(
        committed,
        "42",
        { run: baseRun, artifacts: good, compare: onMain, renameCompare: { status: "behind" } },
      );
      assert.equal(before.status, 1, before.stdout + before.stderr);
      assert.match(before.stdout + before.stderr, /::error::/);
      assert.match(before.stdout + before.stderr, /rename/i);
      assert.match(before.calls, new RegExp(`compare/${recordedSha}\\.\\.\\.${sha}`));

      // Active barrier, diverged: also refused.
      const diverged = run(
        committed,
        "42",
        { run: baseRun, artifacts: good, compare: onMain, renameCompare: { status: "diverged" } },
      );
      assert.equal(diverged.status, 1, diverged.stdout + diverged.stderr);
      assert.match(diverged.stdout + diverged.stderr, /::error::/);

      // Active barrier, post-rename ("identical"): allowed.
      const after = run(
        committed,
        "42",
        { run: baseRun, artifacts: good, compare: onMain, renameCompare: { status: "identical" } },
      );
      assert.equal(after.status, 0, after.stdout + after.stderr);
      assert.match(after.output, /^mode=redeploy$/m);

      // Active barrier, post-rename ("ahead"): allowed.
      const ahead = run(
        committed,
        "42",
        { run: baseRun, artifacts: good, compare: onMain, renameCompare: { status: "ahead" } },
      );
      assert.equal(ahead.status, 0, ahead.stdout + ahead.stderr);
      assert.match(ahead.output, /^mode=redeploy$/m);

      const migrated = run(
        committed,
        "42",
        {
          run: baseRun,
          artifacts: good,
          compare: onMain,
          renameCompare: { status: "behind" },
          migrationCompare: { status: "identical" },
          config: migratedConfig,
        },
        { BICA_CONFIG_MIGRATION: migration },
      );
      assert.equal(migrated.status, 0, migrated.stdout + migrated.stderr);
      assert.match(migrated.output, /^mode=redeploy$/m);
      assert.match(migrated.output, new RegExp(`^config_migration=${migration}$`, "m"));
      assert.match(migrated.calls, new RegExp(`compare/${migration}\\.\\.\\.main`));
      assert.match(migrated.calls, new RegExp(`contents/wrangler\\.toml\\?ref=${migration}`));

      const unknownMigration = run(
        committed,
        "42",
        {
          run: baseRun,
          artifacts: good,
          compare: onMain,
          renameCompare: { status: "behind" },
          migrationCompare: { status: "behind" },
          config: migratedConfig,
        },
        { BICA_CONFIG_MIGRATION: migration },
      );
      assert.equal(unknownMigration.status, 1, unknownMigration.stdout + unknownMigration.stderr);
      assert.match(unknownMigration.stdout + unknownMigration.stderr, /main's history/);

      const wrongConfig = run(
        committed,
        "42",
        {
          run: baseRun,
          artifacts: good,
          compare: onMain,
          renameCompare: { status: "behind" },
          migrationCompare: { status: "identical" },
          config: oldConfig,
        },
        { BICA_CONFIG_MIGRATION: migration },
      );
      assert.equal(wrongConfig.status, 1, wrongConfig.stdout + wrongConfig.stderr);
      assert.match(wrongConfig.stdout + wrongConfig.stderr, /explicit Worker names/);

      // Active barrier, pre-rename with an invalid migration SHA: refused.
      const badMigration = run(
        committed,
        "42",
        { run: baseRun, artifacts: good, compare: onMain, renameCompare: { status: "behind" } },
        { BICA_CONFIG_MIGRATION: "not-a-sha" },
      );
      assert.equal(badMigration.status, 1, badMigration.stdout + badMigration.stderr);
      assert.match(badMigration.stdout + badMigration.stderr, /BICA_CONFIG_MIGRATION/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
);

test("#431: an empty Preview secret fails before the secrets file is written", () => {
  const st = step("staging", "Write Preview secrets file");
  const at = st.indexOf("\n        run: |\n");
  assert.ok(at >= 0);
  const script = st
    .slice(at + "\n        run: |\n".length)
    .split("\n")
    .map((line) => (line.startsWith("          ") ? line.slice(10) : line))
    .join("\n");
  const dir = mkdtempSync(join(tmpdir(), "preview-secrets-"));
  try {
    const result = spawnSync("bash", ["-euo", "pipefail", "-c", script], {
      encoding: "utf8",
      env: {
        ...process.env,
        RUNNER_TEMP: dir,
        TURNSTILE_SECRET_KEY: "test",
        CHAT_SESSION_SECRET: "test",
        MISTRAL_API_KEY: "",
        VAPID_PUBLIC_KEY: "test",
        VAPID_PRIVATE_KEY: "test",
      },
    });
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout + result.stderr, /MISTRAL_API_KEY/);
    assert.equal(existsSync(join(dir, "preview-secrets.env")), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("#431: reviewed config migrations must preserve the complete Preview topology", () => {
  const resolve = readFileSync(join(root, "scripts/resolve-redeploy.sh"), "utf8");
  const configs = [
    resolve,
    step("staging", "Apply reviewed config migration"),
    step("production", "Apply reviewed config migration"),
  ];
  for (const config of configs) {
    assert.match(config, /env\.production\.previews\.d1_databases/);
    assert.match(config, /bica-push-staging/);
    assert.match(config, /env\.production\.previews\.ratelimits/);
    assert.match(config, /env\.production\.previews\.durable_objects\.bindings/);
    assert.match(config, /env\.production\.previews\.version_metadata/);
  }
});

test("#431: Record live version fails when no live version id can be read", () => {
  const st = step("production", "Record live version");
  assert.doesNotMatch(st, /\|\| true/);
  assert.match(st, /test -n "\$previous"/);
});
