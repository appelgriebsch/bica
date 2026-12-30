import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const STAGING_ID = "11111111-1111-4111-8111-111111111111";
const tmp = mkdtempSync(join(tmpdir(), "bica-staging-preview-"));

after(() => rmSync(tmp, { recursive: true, force: true }));

test("#396: the production Preview uses only staging resources and keeps old staging unchanged", () => {
  const wrangler = read("wrangler.toml");
  const staging = wrangler.slice(
    wrangler.indexOf("[env.staging]"),
    wrangler.indexOf("[env.production]"),
  );
  const production = wrangler.slice(wrangler.indexOf("[env.production]"));
  const previewsAt = production.indexOf("[env.production.previews.vars]");
  assert.ok(previewsAt >= 0);
  const previews = production.slice(previewsAt);

  assert.match(
    production,
    /^\[env\.production\]\nname = "bica"\nworkers_dev = true$/m,
  );
  assert.match(previews, /^BICA_STAGE = "staging"$/m);
  assert.match(previews, /^CSP_ENFORCE = "1"$/m);
  assert.match(
    previews,
    /^VAPID_SUBJECT = "https:\/\/staging-bica\.appelgriebsch\.workers\.dev"$/m,
  );
  assert.match(previews, /^PUBLIC_HOSTNAME = "staging-bica\.appelgriebsch\.workers\.dev"$/m);
  assert.match(previews, /^TURNSTILE_HOSTNAMES = "staging-bica\.appelgriebsch\.workers\.dev"$/m);
  assert.match(
    previews,
    /\[\[env\.production\.previews\.d1_databases\]\]\nbinding = "DB"\ndatabase_name = "bica-push-staging"\ndatabase_id = "\$\{BICA_STAGING_PUSH_D1_ID\}"\nmigrations_dir = "migrations"/,
  );
  assert.match(
    previews,
    /\[\[env\.production\.previews\.ratelimits\]\]\nname = "CHAT_RATE"\nnamespace_id = "1301"\nsimple = \{ limit = 6, period = 60 \}/,
  );
  assert.match(
    previews,
    /\[\[env\.production\.previews\.durable_objects\.bindings\]\]\nname = "CHAT_BUDGET"\nclass_name = "ChatBudget"/,
  );
  assert.match(
    previews,
    /\[env\.production\.previews\.version_metadata\]\nbinding = "CF_VERSION_METADATA"/,
  );
  assert.doesNotMatch(
    previews,
    /bica-push-production|BICA_PRODUCTION_PUSH_D1_ID|namespace_id = "1302"/,
  );
  assert.doesNotMatch(
    previews,
    /BICA_STAGE = "production"|routes?\s*=|crons?\s*=|\[env\.production\.previews\.triggers\]/,
  );
  assert.match(wrangler, /\[assets\]\nbinding = "ASSETS"\ndirectory = "\.output\/public"/);

  assert.match(staging, /^\[env\.staging\]\nname = "bica-staging"\nworkers_dev = true$/m);
  assert.match(staging, /^PUBLIC_HOSTNAME = "bica-staging\.appelgriebsch\.workers\.dev"$/m);
  assert.match(staging, /^TURNSTILE_HOSTNAMES = "bica-staging\.appelgriebsch\.workers\.dev"$/m);
  assert.match(staging, /\[env\.staging\.triggers\]\ncrons = \["0 \* \* \* \*"\]/);
  assert.doesNotMatch(staging, /preview_urls|previews/);
});

test("#396: the migration config targets only the shared staging database", () => {
  const migration = read("wrangler.preview-migrations.toml");
  assert.match(
    migration,
    /^\[\[d1_databases\]\]\nbinding = "PREVIEW_DB"\ndatabase_name = "bica-push-staging"\ndatabase_id = "\$\{BICA_STAGING_PUSH_D1_ID\}"\nmigrations_dir = "migrations"$/m,
  );
  assert.doesNotMatch(
    migration,
    /env\.|BICA_PRODUCTION|bica-push-production|routes?\s*=|crons?\s*=/,
  );
  const ignore = read(".gitignore");
  assert.match(ignore, /^wrangler\.preview\.ci\.toml$/m);
  assert.match(ignore, /^wrangler\.preview-migrations\.ci\.toml$/m);
  assert.match(ignore, /^\.preview-secrets\.env$/m);
});

test("#396: the Preview deploy command migrates once before upload and requires a secrets file", () => {
  const pkg = JSON.parse(read("package.json"));
  const command = pkg.scripts["deploy:staging:preview"];
  assert.ok(command);
  const steps = [
    "bun run build:cf",
    "node scripts/push-d1-provision.mjs --preview",
    "wrangler d1 migrations apply PREVIEW_DB --remote --config wrangler.preview-migrations.ci.toml",
    "wrangler preview --env production --worker-name bica --name staging --json --config wrangler.preview.ci.toml",
  ];
  const positions = steps.map((step) => command.indexOf(step));
  assert.ok(
    positions.every((position) => position >= 0),
    command,
  );
  assert.ok(
    positions.every((position, index) => index === 0 || position > positions[index - 1]),
    command,
  );
  assert.equal(command.match(/d1 migrations apply/g).length, 1);
  assert.ok(command.startsWith('test -n "${BICA_PREVIEW_SECRETS_FILE:?'));
  assert.ok(command.includes('&& test -f "$BICA_PREVIEW_SECRETS_FILE" && bun run build:cf'));
  assert.match(command, /--secrets-file "\$BICA_PREVIEW_SECRETS_FILE"/);
  assert.match(command, /BICA_PREVIEW_SECRETS_FILE/);
  assert.doesNotMatch(command, /--env staging/);
});

test("#396: D1 injection changes only the requested binding block", async () => {
  const { injectId, STAGING_MARKER, PRODUCTION_MARKER } = await import("./push-d1-provision.mjs");
  const source = [
    "[[env.staging.d1_databases]]",
    'binding = "DB"',
    `database_id = "${STAGING_MARKER}"`,
    "",
    "[[env.production.d1_databases]]",
    'binding = "DB"',
    `database_id = "${PRODUCTION_MARKER}"`,
    "",
    "[[env.production.previews.d1_databases]]",
    'binding = "DB"',
    `database_id = "${STAGING_MARKER}"`,
    "",
  ].join("\n");
  const preview = injectId(source, "production.previews", STAGING_MARKER, STAGING_ID);
  assert.equal(preview.match(new RegExp(STAGING_ID, "g")).length, 1);
  assert.ok(preview.includes(`database_id = "${STAGING_MARKER}"`));
  assert.ok(preview.includes(`database_id = "${PRODUCTION_MARKER}"`));

  const migration = injectId(
    `[[d1_databases]]\nbinding = "PREVIEW_DB"\ndatabase_id = "${STAGING_MARKER}"\n`,
    null,
    STAGING_MARKER,
    STAGING_ID,
  );
  assert.match(migration, /^\[\[d1_databases\]\]/m);
  assert.match(migration, new RegExp(`database_id = "${STAGING_ID}"`));
  assert.doesNotMatch(migration, /env\.null/);
});

test("#396: Preview provisioning writes matching staging deploy and migration configs", async () => {
  const { provisionPreview, STAGING_MARKER, PRODUCTION_MARKER } =
    await import("./push-d1-provision.mjs");
  assert.equal(typeof provisionPreview, "function");
  const input = join(tmp, "wrangler.toml");
  const migrationsInput = join(tmp, "wrangler.preview-migrations.toml");
  const output = join(tmp, "wrangler.preview.ci.toml");
  const migrationsOutput = join(tmp, "wrangler.preview-migrations.ci.toml");
  const stub = join(tmp, "wrangler-stub.mjs");
  writeFileSync(
    input,
    [
      "[[env.staging.d1_databases]]",
      `database_id = "${STAGING_MARKER}"`,
      "",
      "[[env.production.d1_databases]]",
      `database_id = "${PRODUCTION_MARKER}"`,
      "",
      "[[env.production.previews.d1_databases]]",
      `database_id = "${STAGING_MARKER}"`,
      "",
    ].join("\n"),
  );
  writeFileSync(
    migrationsInput,
    `[[d1_databases]]\nbinding = "PREVIEW_DB"\ndatabase_id = "${STAGING_MARKER}"\n`,
  );
  writeFileSync(
    stub,
    `console.log(JSON.stringify([{ name: "bica-push-staging", uuid: "${STAGING_ID}" }]));\n`,
  );
  chmodSync(stub, 0o755);
  const env = {
    ...process.env,
    CLOUDFLARE_API_TOKEN: "test-token",
    CLOUDFLARE_ACCOUNT_ID: "test-account",
    WRANGLER: `${process.execPath} ${stub}`,
  };

  assert.equal(
    provisionPreview({ input, migrationsInput, output, migrationsOutput }, env),
    STAGING_ID,
  );
  const preview = readFileSync(output, "utf8");
  assert.equal(preview.match(new RegExp(STAGING_ID, "g")).length, 1);
  assert.ok(preview.includes(`database_id = "${STAGING_MARKER}"`));
  assert.ok(preview.includes(`database_id = "${PRODUCTION_MARKER}"`));
  const migration = readFileSync(migrationsOutput, "utf8");
  assert.match(migration, new RegExp(`database_id = "${STAGING_ID}"`));
  assert.doesNotMatch(migration, /\$\{BICA_/);
  assert.ok(readFileSync(input, "utf8").includes(STAGING_MARKER));
  assert.ok(readFileSync(migrationsInput, "utf8").includes(STAGING_MARKER));
});

test("#396: Preview provisioning refuses to create a replacement staging database", async () => {
  const { provisionPreview } = await import("./push-d1-provision.mjs");
  const input = join(tmp, "missing-input.toml");
  const migrationsInput = join(tmp, "missing-migrations.toml");
  const output = join(tmp, "missing-output.toml");
  const migrationsOutput = join(tmp, "missing-migrations-output.toml");
  const stub = join(tmp, "wrangler-empty-stub.mjs");
  writeFileSync(input, "[[env.production.previews.d1_databases]]\n");
  writeFileSync(migrationsInput, "[[d1_databases]]\n");
  writeFileSync(stub, 'console.log("[]");\n');
  chmodSync(stub, 0o755);
  const env = {
    ...process.env,
    CLOUDFLARE_API_TOKEN: "test-token",
    CLOUDFLARE_ACCOUNT_ID: "test-account",
    WRANGLER: `${process.execPath} ${stub}`,
  };

  assert.throws(
    () => provisionPreview({ input, migrationsInput, output, migrationsOutput }, env),
    /bica-push-staging.*not found/i,
  );
  assert.equal(existsSync(output), false);
  assert.equal(existsSync(migrationsOutput), false);
});

test("#396: shared migrations are additive and run once before the Preview upload", () => {
  const sql =
    read("migrations/0005-push-subscriptions.sql") + read("migrations/0006-push-time-zone.sql");
  assert.match(sql, /CREATE TABLE IF NOT EXISTS push_subscriptions/i);
  assert.match(sql, /ADD COLUMN time_zone TEXT NOT NULL DEFAULT 'UTC'/i);
  assert.doesNotMatch(sql, /\bDROP\b|\bDELETE\b|\bTRUNCATE\b/i);
  const pkg = JSON.parse(read("package.json"));
  const command = pkg.scripts["deploy:staging:preview"];
  assert.equal(command.match(/d1 migrations apply/g).length, 1);
  assert.ok(command.indexOf("d1 migrations apply") < command.indexOf("wrangler preview"));
});

const deploy = read(".github/workflows/deploy.yml");
const ci = read(".github/workflows/ci.yml");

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

test("#397: the Deploy staging job uploads the Preview with wrangler preview --json", () => {
  const staging = job("staging");
  assert.match(staging, /wrangler\.js" preview --env production --worker-name bica --name staging --json/);
  assert.doesNotMatch(staging, /wrangler\.js" deploy --env staging/);
  assert.doesNotMatch(staging, /wrangler deploy --env staging/);
});

test("#397: the Deploy staging job provisions through the Preview path", () => {
  const staging = job("staging");
  assert.match(staging, /push-d1-provision\.mjs --preview/);
  assert.match(staging, /d1 migrations apply PREVIEW_DB --remote --config wrangler\.preview-migrations\.ci\.toml/);
  assert.doesNotMatch(staging, /push-d1-provision\.mjs --env staging/);
  assert.doesNotMatch(staging, /d1 migrations apply bica-push-staging --remote --env staging/);
});

test("#397: Preview URL and deployment identity come from JSON output, not log scraping", () => {
  const staging = job("staging");
  assert.match(staging, /deploy\.json/);
  assert.match(staging, /jq -r 'select\(\.type == "preview"\) \| \.preview_urls\[0\]'/);
  assert.doesNotMatch(staging, /grep -oE 'https:\/\/bica-staging/);
  assert.doesNotMatch(staging, /Current Version ID: /);
});

test("#397: wrangler writes the deploy JSON to WRANGLER_OUTPUT_FILE_PATH, not stdout", () => {
  const st = step("staging", "Deploy staging Preview");
  assert.match(st, /WRANGLER_OUTPUT_FILE_PATH/);
  assert.match(st, /rm -f "\$RUNNER_TEMP\/deploy\.json"/);
  assert.doesNotMatch(st, /> "\$RUNNER_TEMP\/deploy\.json"/);
});

test("#397: the staging environment URL is the Preview hostname", () => {
  const staging = job("staging");
  assert.match(staging, /url: https:\/\/staging-bica\.appelgriebsch\.workers\.dev/);
  assert.doesNotMatch(staging, /url: https:\/\/bica-staging\.appelgriebsch\.workers\.dev/);
});

test("#397: the security-header smoke checks X-Robots-Tag noindex on the Preview", () => {
  const st = step("staging", "Smoke security headers");
  assert.match(st, /x-robots-tag/i);
  assert.match(st, /noindex/i);
});

test("#397: the Deploy staging job writes a Preview secrets file from environment secrets", () => {
  const staging = job("staging");
  assert.match(staging, /preview-secrets\.env/);
  assert.match(staging, /--secrets-file/);
  for (const name of [
    "TURNSTILE_SECRET_KEY",
    "CHAT_SESSION_SECRET",
    "MISTRAL_API_KEY",
    "VAPID_PUBLIC_KEY",
    "VAPID_PRIVATE_KEY",
  ]) {
    assert.match(staging, new RegExp(`secrets\\.${name}`), name);
  }
});

test("#397: the Preview secrets file is deleted after the deploy step", () => {
  const staging = job("staging");
  const deployStep = step("staging", "Deploy staging Preview");
  assert.match(deployStep, /rm -f "\$RUNNER_TEMP\/preview-secrets\.env"/);
});

test("#397: CI does not claim an unsupported Preview dry-run", () => {
  assert.doesNotMatch(ci, /wrangler deploy --dry-run --env staging/);
  assert.doesNotMatch(ci, /wrangler preview [^\n]*--dry-run/);
  assert.match(ci, /wrangler deploy --dry-run --env production/);
});

test("#397: deploy:staging is the Preview deploy command", () => {
  const pkg = JSON.parse(read("package.json"));
  const command = pkg.scripts["deploy:staging"];
  assert.match(command, /wrangler preview --env production --worker-name bica --name staging --json/);
  assert.doesNotMatch(command, /wrangler deploy --env staging/);
});
