import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const wrangler = read("wrangler.toml");

function table(source, name) {
  const marker = `[${name}]`;
  const start = source.indexOf(marker);
  assert.ok(start >= 0, `${marker} missing`);
  const rest = source.slice(start + marker.length);
  const end = rest.search(/^\[/m);
  return rest.slice(0, end < 0 ? undefined : end);
}

test("Workers Logs and traces have explicit sampling and query redaction", () => {
  const rootObservability = table(wrangler, "observability");
  const logs = table(wrangler, "observability.logs");
  const traces = table(wrangler, "observability.traces");
  assert.match(rootObservability, /^enabled = true$/m);
  assert.match(rootObservability, /^redact_query_string = true$/m);
  assert.match(logs, /^enabled = true$/m);
  assert.match(logs, /^head_sampling_rate = 1\.0$/m);
  assert.match(traces, /^enabled = false$/m);
  assert.match(traces, /^head_sampling_rate = 0\.0$/m);
});

test("Workers documentation records sampling, redaction, and the owner-pending alert", () => {
  const docs = read("docs/cloudflare-workers.md");
  assert.match(docs, /Logs are enabled with `head_sampling_rate = 1\.0`/);
  assert.match(docs, /traces are disabled with `head_sampling_rate = 0\.0`/);
  assert.match(docs, /`redact_query_string = true`/);
  assert.match(docs, /Daily reminder alert: pending, owner Andreas \(repository owner\)/);
  assert.match(docs, /not recorded as configured until dashboard evidence exists/);
});

test("the cutover record distinguishes completed propagation from pending owner actions", () => {
  const docs = read("docs/production-cutover-395.md");
  assert.match(docs, /- \[x\] Propagation observed/);
  assert.match(docs, /- \[ \] Monitoring and alert targets moved to `bica`/);
  assert.match(docs, /Owner: Andreas \(repository owner\);\s+no alert is recorded as configured/);
  assert.match(docs, /Status reviewed 2027-01-01: the soak remains in progress until 2027-01-05/);
});

test("ADR 0011 reflects the enforced CSP", () => {
  const docs = read("docs/adr/0011-cookieless-web-analytics.md");
  assert.match(docs, /CSP_ENFORCE=1/);
  assert.match(docs, /enforced `Content-Security-Policy`/);
  assert.doesNotMatch(docs, /Production currently sends CSP Report-Only/);
});
