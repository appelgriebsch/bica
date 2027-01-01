#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const STAGING_MARKER = "${BICA_STAGING_PUSH_D1_ID}";
export const PRODUCTION_MARKER = "${BICA_PRODUCTION_PUSH_D1_ID}";
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ENVIRONMENTS = {
  staging: { name: "bica-push-staging", marker: STAGING_MARKER },
  production: { name: "bica-push-production", marker: PRODUCTION_MARKER },
};

function wrangler(args, env = process.env) {
  if (env.WRANGLER) {
    const [command, ...prefix] = env.WRANGLER.split(" ");
    return execFileSync(command, [...prefix, ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "inherit"],
      env,
    });
  }
  return execFileSync(
    process.execPath,
    [resolve("node_modules/wrangler/bin/wrangler.js"), ...args],
    { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], env },
  );
}

export function findDatabase(listJson, name) {
  const at = listJson.search(/^\[\s*[{\]]/m);
  let list;
  try {
    list = at < 0 ? undefined : JSON.parse(listJson.slice(at));
  } catch {
    list = undefined;
  }
  if (!Array.isArray(list)) throw new Error("wrangler d1 list --json did not return a list");
  const hits = list.filter((database) => database?.name === name);
  if (hits.length > 1) throw new Error(`more than one D1 named ${name}`);
  return hits[0]?.uuid;
}

export function injectId(toml, env, marker, id) {
  if (!UUID.test(id ?? "")) throw new Error(`not a D1 uuid: ${JSON.stringify(id)}`);
  const header = env === null ? "[[d1_databases]]" : `[[env.${env}.d1_databases]]`;
  const blocks = toml.split(/^(?=\[)/m);
  const at = blocks.findIndex((block) => block.startsWith(header));
  if (at < 0) throw new Error(`${header} not found`);
  const line = `database_id = "${marker}"`;
  if (!blocks[at].includes(line)) throw new Error(`${header} has no ${line}`);
  blocks[at] = blocks[at].replace(line, `database_id = "${id}"`);
  return blocks.join("");
}

export function provision(envName, options = {}, env = process.env) {
  const config = ENVIRONMENTS[envName];
  if (!config) throw new Error(`unknown environment: ${envName}`);
  for (const key of ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"]) {
    if (!env[key]?.trim()) throw new Error(`${key} is empty`);
  }
  const input = options.input ?? "wrangler.toml";
  const output = options.output ?? "wrangler.ci.toml";
  let id = findDatabase(wrangler(["d1", "list", "--json"], env), config.name);
  if (!id && envName === "production") {
    throw new Error(`D1 ${config.name} not found; provision the existing production database first`);
  }
  if (!id) {
    wrangler(["d1", "create", config.name, "--location", "weur"], env);
    id = findDatabase(wrangler(["d1", "list", "--json"], env), config.name);
  }
  if (!id) throw new Error(`D1 ${config.name} was not found after creation`);
  writeFileSync(output, injectId(readFileSync(input, "utf8"), envName, config.marker, id));
  return id;
}

export function provisionPreview(options = {}, env = process.env) {
  for (const key of ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"]) {
    if (!env[key]?.trim()) throw new Error(`${key} is empty`);
  }
  const config = ENVIRONMENTS.staging;
  const id = findDatabase(wrangler(["d1", "list", "--json"], env), config.name);
  if (!id) {
    throw new Error(`D1 ${config.name} not found; provision the existing staging database first`);
  }
  const input = options.input ?? "wrangler.toml";
  const output = options.output ?? "wrangler.preview.ci.toml";
  const migrationsInput = options.migrationsInput ?? "wrangler.preview-migrations.toml";
  const migrationsOutput = options.migrationsOutput ?? "wrangler.preview-migrations.ci.toml";
  const preview = injectId(readFileSync(input, "utf8"), "production.previews", config.marker, id);
  const migrations = injectId(readFileSync(migrationsInput, "utf8"), null, config.marker, id);
  writeFileSync(output, preview);
  writeFileSync(migrationsOutput, migrations);
  return id;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const args = process.argv.slice(2);
  const envAt = args.indexOf("--env");
  const inputAt = args.indexOf("--input");
  const outputAt = args.indexOf("--output");
  const migrationsInputAt = args.indexOf("--migrations-input");
  const migrationsOutputAt = args.indexOf("--migrations-output");
  const envName = envAt >= 0 ? args[envAt + 1] : undefined;
  const preview = args.includes("--preview");
  try {
    if (!preview && envName === undefined) {
      throw new Error("specify --env production or --preview");
    }
    if (preview && envName !== undefined && envName !== "staging") {
      throw new Error("--preview only uses the staging D1 database");
    }
    const options = {
      input: inputAt >= 0 ? args[inputAt + 1] : undefined,
      output: outputAt >= 0 ? args[outputAt + 1] : undefined,
      migrationsInput: migrationsInputAt >= 0 ? args[migrationsInputAt + 1] : undefined,
      migrationsOutput: migrationsOutputAt >= 0 ? args[migrationsOutputAt + 1] : undefined,
    };
    if (preview) provisionPreview(options);
    else provision(envName, options);
  } catch (error) {
    console.error(`[push-d1] ${error instanceof Error ? error.message : error}`);
    process.exit(1);
  }
}
