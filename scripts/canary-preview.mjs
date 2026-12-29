#!/usr/bin/env node
// Canary orchestration for #393 (ADR 0054/0055). Proves the target Worker and
// Preview topology on disposable, non-production resources:
//   artifact -> canary Worker (bica-canary) -> Preview named `staging` -> HTTP smoke
// Then removes every canary resource. Never touches bica-production, bica-staging,
// or their data. Secret values are never read, logged, or printed; only secret
// names are verified.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { STAGING_MARKER, UUID, findDatabase } from "./push-d1-provision.mjs";

export const CANARY_WORKER_NAME = "bica-canary";
export const CANARY_PREVIEW_NAME = "staging";
export const CANARY_CONFIG = "wrangler.canary.toml";
export const CANARY_CI_CONFIG = "wrangler.canary.ci.toml";
export const CANARY_D1_NAME = "bica-push-staging";

export const CANARY_SECRET_NAMES = [
  "TURNSTILE_SECRET_KEY",
  "CHAT_SESSION_SECRET",
  "MISTRAL_API_KEY",
  "VAPID_PUBLIC_KEY",
  "VAPID_PRIVATE_KEY",
];

export const TOKEN_PERMISSIONS = [
  "Account > Workers Scripts > Edit",
  "Account > D1 > Edit",
  "Account > Account Settings > Read",
];

export const TOKEN_EXCLUDED_PERMISSIONS = [
  "Zone > DNS > Edit",
  "Zone > SSL and Certificates > Edit",
  "Zone > Zone > Edit",
  "Account > Workers Routes > Edit",
];

const PREVIEW_URL = /^https:\/\/[a-z0-9][a-z0-9.-]*\.workers\.dev$/;
const SAFE_NAME = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;

export function parsePreviewJson(output) {
  // wrangler prints status messages (module tables, asset upload logs) to
  // stdout alongside the --json output. Find the JSON object, which starts
  // at a line beginning with { and continues to the end of the output.
  const at = output.search(/^\{/m);
  if (at < 0) throw new Error("wrangler preview --json did not return JSON");
  let parsed;
  try {
    parsed = JSON.parse(output.slice(at));
  } catch {
    throw new Error("wrangler preview --json did not return JSON");
  }
  // Actual wrangler preview JSON schema (verified against wrangler 4.150.0):
  //   { preview: { id, slug, name, urls: [preview-url], ... },
  //     deployment: { id, number, urls: [deployment-url], env: {...}, ... } }
  const preview = parsed?.preview;
  const deployment = parsed?.deployment;
  const url = Array.isArray(preview?.urls) ? preview.urls[0] : undefined;
  if (typeof url !== "string" || !PREVIEW_URL.test(url)) {
    throw new Error(`preview URL missing or not a workers.dev URL: ${JSON.stringify(url)}`);
  }
  const previewId = preview?.id;
  if (typeof previewId !== "string" || !previewId.trim()) {
    throw new Error(`preview.id missing or empty: ${JSON.stringify(previewId)}`);
  }
  const deploymentId = deployment?.id;
  if (typeof deploymentId !== "string" || !deploymentId.trim()) {
    throw new Error(`deployment.id missing or empty: ${JSON.stringify(deploymentId)}`);
  }
  return { url, previewId, deploymentId };
}

export function validateCanaryConfig(toml) {
  const errors = [];
  const topEnd = toml.search(/^\[env\./m);
  const top = (topEnd < 0 ? toml : toml.slice(0, topEnd)).replace(/^#.*$/gm, "");
  const prodAt = toml.indexOf("[env.production]");
  const prod = prodAt < 0 ? "" : toml.slice(prodAt);

  if (!/^name = "bica-inert"$/m.test(top)) {
    errors.push('top-level name must be "bica-inert" (the inert target name)');
  }
  if (/routes?\s*=/.test(top)) errors.push("top level must have no routes");
  if (/BICA_STAGE/.test(top)) errors.push("top level must not set BICA_STAGE");
  if (/PUBLIC_HOSTNAME/.test(top)) errors.push("top level must not set PUBLIC_HOSTNAME");
  if (/\[triggers\]/.test(top) || /crons?\s*=/.test(top)) {
    errors.push("top level must have no cron triggers");
  }
  if (/\[\[d1_databases\]\]/.test(top)) errors.push("top level must have no D1 binding");
  if (!/^workers_dev = false$/m.test(top)) {
    errors.push("top level must set workers_dev = false");
  }

  if (prodAt < 0) {
    errors.push("[env.production] section is missing");
    return { ok: false, errors };
  }
  if (!/^name = "bica-canary"$/m.test(prod)) {
    errors.push('[env.production] must set an explicit name = "bica-canary"');
  }
  if (!/^workers_dev = true$/m.test(prod)) {
    errors.push("[env.production] must set workers_dev = true (no custom domain on the canary)");
  }
  if (/routes?\s*=/.test(prod) || /custom_domain/.test(prod)) {
    errors.push("[env.production] must have no routes or custom domain");
  }
  if (/\[env\.production\.triggers\]/.test(prod) || /crons?\s*=/.test(prod)) {
    errors.push("[env.production] must have no cron triggers");
  }
  if (/bica-push-production|BICA_PRODUCTION_PUSH_D1_ID/.test(prod)) {
    errors.push("[env.production] must not reference the production D1 database");
  }
  if (!/database_name = "bica-push-staging"/.test(prod)) {
    errors.push("[env.production] must bind the staging D1 database (bica-push-staging)");
  }
  if (/namespace_id = "1302"/.test(prod)) {
    errors.push("[env.production] must not use the production rate-limit namespace 1302");
  }
  if (!/namespace_id = "1301"/.test(prod)) {
    errors.push("[env.production] must use the staging rate-limit namespace 1301");
  }
  if (/BICA_STAGE = "production"/.test(prod)) {
    errors.push("[env.production] must set BICA_STAGE = \"staging\" (non-production)");
  }
  if (!/BICA_STAGE = "staging"/.test(prod)) {
    errors.push("[env.production] must set BICA_STAGE = \"staging\"");
  }

  const previewsAt = toml.indexOf("[env.production.previews.");
  if (previewsAt < 0) {
    errors.push("[env.production.previews] block is missing (wrangler preview requires it)");
    return { ok: errors.length === 0, errors };
  }
  const previews = toml.slice(previewsAt);
  if (!/\[env\.production\.previews\.vars\]/.test(previews)) {
    errors.push("[env.production.previews.vars] is missing");
  }
  if (/BICA_STAGE = "production"/.test(previews)) {
    errors.push("[env.production.previews] must not set BICA_STAGE = \"production\"");
  }
  if (!/BICA_STAGE = "staging"/.test(previews)) {
    errors.push("[env.production.previews] must set BICA_STAGE = \"staging\"");
  }
  if (!/\[\[env\.production\.previews\.d1_databases\]\]/.test(previews)) {
    errors.push("[env.production.previews.d1_databases] is missing");
  }
  if (/bica-push-production|BICA_PRODUCTION_PUSH_D1_ID/.test(previews)) {
    errors.push("[env.production.previews] must not reference the production D1 database");
  }
  if (!/database_name = "bica-push-staging"/.test(previews)) {
    errors.push("[env.production.previews] must bind the staging D1 database");
  }
  if (/namespace_id = "1302"/.test(previews)) {
    errors.push("[env.production.previews] must not use the production rate-limit namespace 1302");
  }
  if (!/namespace_id = "1301"/.test(previews)) {
    errors.push("[env.production.previews] must use the staging rate-limit namespace 1301");
  }
  if (/durable_objects/.test(previews)) {
    errors.push("[env.production.previews] must not configure Durable Objects (auto-provisioned per-Preview)");
  }
  if (!/\[env\.production\.previews\.version_metadata\]/.test(previews)) {
    errors.push("[env.production.previews.version_metadata] is missing");
  }

  return { ok: errors.length === 0, errors };
}

export function cleanupCommands({ workerName, previewName }) {
  for (const [label, value] of [
    ["workerName", workerName],
    ["previewName", previewName],
  ]) {
    if (value === "bica-production" || value === "bica-staging" || value === "bica") {
      throw new Error(`refusing to clean up production resource: ${label}=${value}`);
    }
    if (typeof value !== "string" || !SAFE_NAME.test(value)) {
      throw new Error(`invalid ${label}: ${JSON.stringify(value)} (expected ^[a-z0-9]([a-z0-9-]*[a-z0-9])?$)`);
    }
  }
  return [
    ["preview", "delete", "--name", previewName, "--env", "production", "--config", CANARY_CI_CONFIG],
    ["delete", "--name", workerName, "--config", CANARY_CI_CONFIG],
  ];
}

function wrangler(args, env = process.env) {
  const command = env.WRANGLER
    ? env.WRANGLER.split(" ")
    : [process.execPath, resolve("node_modules/wrangler/bin/wrangler.js")];
  const [bin, ...prefix] = command;
  const result = spawnSync(bin, [...prefix, ...args], {
    encoding: "utf8",
    env,
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const out = (result.stdout ?? "").trim();
    const err = (result.stderr ?? "").trim();
    const detail = [out, err].filter(Boolean).join("\n");
    throw new Error(
      `wrangler ${args.join(" ")} exited ${result.status}${detail ? `:\n${detail}` : ""}`,
    );
  }
  return result.stdout;
}

export function provisionCanaryConfig(env = process.env) {
  for (const key of ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"]) {
    if (!env[key]?.trim()) throw new Error(`${key} is empty`);
  }
  const id = findDatabase(wrangler(["d1", "list", "--json"], env), CANARY_D1_NAME);
  if (!id) throw new Error(`D1 ${CANARY_D1_NAME} not found; run push-d1-provision.mjs --env staging first`);
  if (!UUID.test(id)) throw new Error(`not a D1 uuid: ${JSON.stringify(id)}`);
  const toml = readFileSync(resolve(CANARY_CONFIG), "utf8");
  // The marker appears in both [env.production] and [env.production.previews]
  // D1 blocks. Replace every occurrence with the resolved id.
  const markerCount = toml.split(STAGING_MARKER).length - 1;
  if (markerCount < 2) {
    throw new Error(`expected ${STAGING_MARKER} in both worker and previews D1 blocks, found ${markerCount}`);
  }
  writeFileSync(resolve(CANARY_CI_CONFIG), toml.split(STAGING_MARKER).join(id));
  return id;
}

export function runCleanup({ workerName, previewName }, env = process.env) {
  const commands = cleanupCommands({ workerName, previewName });
  for (const args of commands) {
    console.log(`[canary] cleanup: wrangler ${args.join(" ")}`);
    try {
      wrangler(args, env);
    } catch (error) {
      console.error(`[canary] cleanup step failed (continuing): ${error instanceof Error ? error.message : error}`);
    }
  }
}

const SECURITY_HEADERS = [
  "strict-transport-security",
  "x-frame-options",
  "referrer-policy",
  "x-content-type-options",
  "permissions-policy",
  "cross-origin-opener-policy",
];

export async function runSmokeChecks(url, { attempts = 12, pauseMs = 5000 } = {}) {
  // Health check: the preview must report stage=staging. SHA and version are
  // reported but not asserted here — the canary proves the topology, not a
  // specific build. The real staging deploy asserts SHA and version.
  let health = null;
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetch(`${url}/api/health`, { signal: AbortSignal.timeout(10000) });
      const body = await res.json();
      if (body?.ok === true && body?.stage === "staging") {
        health = body;
        break;
      }
      console.log(`[canary] health attempt ${i}: not ready (ok=${body?.ok} stage=${body?.stage})`);
    } catch (error) {
      console.log(`[canary] health attempt ${i}: ${error instanceof Error ? error.message : error}`);
    }
    if (i < attempts) await new Promise((r) => setTimeout(r, pauseMs));
  }
  if (!health) throw new Error(`health check failed after ${attempts} attempts at ${url}/api/health`);
  console.log(`[canary] health OK: stage=${health.stage} sha=${health.sha} version=${health.version}`);

  // Security headers and X-Robots-Tag: noindex on the preview URL.
  // workers.dev Preview URLs include X-Robots-Tag: noindex automatically.
  let headers = null;
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetch(`${url}/`, { method: "HEAD", signal: AbortSignal.timeout(10000) });
      headers = res.headers;
      const missing = SECURITY_HEADERS.filter((h) => !headers.get(h));
      if (missing.length === 0) break;
      console.log(`[canary] headers attempt ${i}: missing ${missing.join(", ")}`);
      headers = null;
    } catch (error) {
      console.log(`[canary] headers attempt ${i}: ${error instanceof Error ? error.message : error}`);
    }
    if (i < attempts) await new Promise((r) => setTimeout(r, pauseMs));
  }
  if (!headers) throw new Error(`security headers missing after ${attempts} attempts at ${url}`);
  for (const h of SECURITY_HEADERS) {
    console.log(`[canary] header OK: ${h}=${headers.get(h)}`);
  }
  const robots = headers.get("x-robots-tag");
  if (!robots?.includes("noindex")) {
    throw new Error(`X-Robots-Tag: noindex missing on preview URL (got: ${JSON.stringify(robots)})`);
  }
  console.log(`[canary] header OK: x-robots-tag=${robots}`);
}

async function main() {
  const env = process.env;
  for (const key of ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"]) {
    if (!env[key]?.trim()) {
      console.error(`[canary] ${key} is empty`);
      process.exit(1);
    }
  }

  const toml = readFileSync(resolve(CANARY_CONFIG), "utf8");
  const validation = validateCanaryConfig(toml);
  if (!validation.ok) {
    for (const error of validation.errors) console.error(`[canary] config: ${error}`);
    process.exit(1);
  }
  console.log("[canary] config valid: inert top level, explicit names, non-production resources");

  let exitCode = 0;
  try {
    console.log(`[canary] resolving D1 id for ${CANARY_D1_NAME}`);
    const d1Id = provisionCanaryConfig(env);
    console.log(`[canary] wrote ${CANARY_CI_CONFIG} with D1 id ${d1Id}`);

    console.log(`[canary] deploying ${CANARY_WORKER_NAME} (disposable)`);
    wrangler(["deploy", "--env", "production", "--config", CANARY_CI_CONFIG]);

    console.log(`[canary] creating Preview named ${CANARY_PREVIEW_NAME}`);
    const previewOut = wrangler([
      "preview",
      "--env",
      "production",
      "--worker-name",
      CANARY_WORKER_NAME,
      "--name",
      CANARY_PREVIEW_NAME,
      "--json",
      "--config",
      CANARY_CI_CONFIG,
    ]);
    const preview = parsePreviewJson(previewOut);
    console.log(`[canary] preview URL: ${preview.url}`);
    console.log(`[canary] preview id: ${preview.previewId}`);
    console.log(`[canary] deployment id: ${preview.deploymentId}`);

    console.log("[canary] secret names to verify (names only, never values):");
    for (const name of CANARY_SECRET_NAMES) console.log(`[canary]   ${name}`);

    console.log("[canary] token permissions required:");
    for (const permission of TOKEN_PERMISSIONS) console.log(`[canary]   - ${permission}`);
    console.log("[canary] token permissions that must be absent:");
    for (const permission of TOKEN_EXCLUDED_PERMISSIONS) console.log(`[canary]   - ${permission}`);

    console.log(`[canary] running smoke checks against ${preview.url}`);
    await runSmokeChecks(preview.url);
    console.log("[canary] all smoke checks passed");
  } catch (error) {
    console.error(`[canary] failed: ${error instanceof Error ? error.message : error}`);
    exitCode = 1;
  } finally {
    console.log("[canary] removing canary resources:");
    runCleanup({ workerName: CANARY_WORKER_NAME, previewName: CANARY_PREVIEW_NAME }, env);
  }
  process.exit(exitCode);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((error) => {
    console.error(`[canary] unexpected: ${error instanceof Error ? error.message : error}`);
    process.exit(1);
  });
}
