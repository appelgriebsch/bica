import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(root, path), "utf8");
const lock = JSON.parse(read("bun.lock").replace(/,(\s*[}\]])/g, "$1"));

function packageName(key) {
  const scoped = key.lastIndexOf("/@");
  if (scoped !== -1) return key.slice(scoped + 1);
  const slash = key.lastIndexOf("/");
  if (slash === -1 || (key.startsWith("@") && key.indexOf("/") === slash)) return key;
  return key.slice(slash + 1);
}

function lockedVersion(name) {
  const entry = Object.entries(lock.packages).find(([key]) => packageName(key) === name);
  assert.ok(entry, `${name} is present in bun.lock`);
  const ident = entry[1][0];
  return ident.slice(ident.lastIndexOf("@") + 1);
}

function versionAtLeast(actual, minimum) {
  const a = actual.split(".").map(Number);
  const b = minimum.split(".").map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return true;
}

test("#310 critical: the Vite and cross-spawn fixes remain in the lockfile", () => {
  assert.ok(versionAtLeast(lockedVersion("vite"), "8.3.7"), lockedVersion("vite"));
  assert.ok(versionAtLeast(lockedVersion("cross-spawn"), "7.1.1"), lockedVersion("cross-spawn"));
});

test("the ws override and BOM clear all four high-severity advisories", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.equal(pkg.overrides.ws, "8.23.4");
  assert.ok(versionAtLeast(lockedVersion("ws"), "8.23.4"), lockedVersion("ws"));
  const bom = read("THIRD-PARTY.md");
  const row = bom.split("\n").find((line) => line.startsWith("| ws "));
  assert.ok(row, "ws has a BOM row");
  assert.equal(row.split("|")[2].trim(), "8.23.4");
  for (const id of [
    "GHSA-rx28-c24h-x234",
    "GHSA-w7p6-25gg-jppr",
    "GHSA-8862-65x6-997w",
    "GHSA-25qv-j4h4-x525",
  ]) {
    assert.match(row, new RegExp(id));
  }
});

test("#310 warning: the production audit has no withdrawn picomatch exception", () => {
  const ci = read(".github/workflows/ci.yml");
  assert.match(ci, /run: bun audit --prod --audit-level=high$/m);
  assert.doesNotMatch(ci, /GHSA-fc5q-39xc-vjpf/);
  assert.doesNotMatch(ci, /--ignore/);
});

test("#310 warning: Seroval is at least 1.6.11", () => {
  const version = lockedVersion("seroval");
  assert.ok(versionAtLeast(version, "1.6.11"), `seroval ${version} is vulnerable`);
});

test("#310 warning: the BOM names the current stack base and records the Seroval fix", () => {
  const bom = read("THIRD-PARTY.md");
  assert.match(bom, /Review of the stack at `6e2240d74e048d29516ce1168958962189b65953`/);
  assert.doesNotMatch(bom, /Review of `main` at `188691f`/);
  const row = bom.split("\n").find((line) => line.startsWith("| seroval "));
  assert.ok(row, "seroval has a BOM row");
  assert.equal(row.split("|")[2].trim(), lockedVersion("seroval"), row);
  assert.match(row, /GHSA-f86p-h4j2-7qgj/);
  assert.match(row, /GHSA-9wx9-5pv9-3349/);
});

test("#310 review: the BOM records dependency remediation without stale vulnerable pins", () => {
  const bom = read("THIRD-PARTY.md");
  assert.doesNotMatch(bom, /^\| license-checker-rseidelsohn\s/m);
  for (const stale of [
    "semver@6.3.1",
    "semver@7.8.5",
    "minimatch@10.2.6",
    "minimatch@9.0.9",
    "glob@10.5.0",
  ]) {
    assert.ok(!bom.includes(stale), `${stale} remains in the BOM`);
  }
});

test("review warning: vulnerable dependency chains are removed or patched", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.equal(pkg.devDependencies["license-checker-rseidelsohn"], undefined);
  assert.ok(versionAtLeast(lockedVersion("typescript-eslint"), "8.79.0"));
  const versions = Object.entries(lock.packages)
    .filter(([key]) => packageName(key) === "semver")
    .map(([, entry]) => entry[0].slice(entry[0].lastIndexOf("@") + 1));
  assert.ok(versions.includes("6.3.2"), versions.join(", "));
  assert.ok(versions.includes("7.8.6"), versions.join(", "));
  assert.ok(!versions.includes("6.3.1"), versions.join(", "));
  assert.ok(!versions.includes("7.8.5"), versions.join(", "));
});

test("review warning: nf3 uses the patched 0.4.5 bundle", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.equal(pkg.overrides.nf3, "0.4.5");
  assert.equal(lockedVersion("nf3"), "0.4.5");
  const installed = JSON.parse(read("node_modules/nf3/package.json"));
  assert.equal(installed.version, "0.4.5");
  assert.equal(installed.devDependencies.semver, "^7.8.6");
});

test("review warning: the nf3 bundle omits vulnerable glob and semver range parsing", () => {
  const dist = join(root, "node_modules/nf3/dist");
  assert.equal(existsSync(join(dist, "node_modules/glob")), false, "bundled glob is absent");
  assert.equal(
    existsSync(join(dist, "node_modules/semver")),
    false,
    "separate semver package is absent",
  );
  const source = readdirSync(dist, { recursive: true })
    .filter((file) => /\.(?:js|mjs)$/.test(file))
    .map((file) => readFileSync(join(dist, file), "utf8"))
    .join("\n");
  assert.doesNotMatch(source, /Invalid SemVer Range|parseRange/);
});

test("review warning: the BOM records the nf3 bundle remediation", () => {
  const row = read("THIRD-PARTY.md")
    .split("\n")
    .find((line) => line.startsWith("| nf3 "));
  assert.ok(row, "nf3 has a BOM row");
  assert.equal(row.split("|")[2].trim(), lockedVersion("nf3"), row);
  assert.match(row, /semver 7\.8\.6/);
  assert.match(row, /tinyglobby/);
  assert.match(row, /GHSA-rfgr-cjwv-66j6/);
  assert.match(row, /GHSA-3g3m-2fjr-6pw4/);
  assert.match(row, /GHSA-c6wh-w8c3-cv3g/);
  assert.match(row, /Range parsing and glob are absent/);
  assert.doesNotMatch(row, /none found/);
});

test("#436: undici and Wrangler clear the vulnerable CLI fetch stack", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.equal(pkg.overrides.undici, "7.30.4");
  assert.equal(lockedVersion("undici"), "7.30.4");
  assert.equal(JSON.parse(read("node_modules/undici/package.json")).version, "7.30.4");
  assert.ok(versionAtLeast(lockedVersion("wrangler"), "4.177.0"));
  const wrangler = JSON.parse(read("node_modules/wrangler/package.json"));
  // W#22: the declared version is informational only. The `overrides` pin above
  // is the enforcement mechanism — it forces undici 7.30.4 regardless of what
  // wrangler declares. The installed-version check above proves the override
  // landed. This check only verifies wrangler declares an undici dependency.
  assert.equal(typeof wrangler.dependencies.undici, "string");
  assert.ok(versionAtLeast(wrangler.dependencies.undici, "7.30.4"));
  const cli = read("node_modules/wrangler/wrangler-dist/cli.js");
  const vendored = [...cli.matchAll(/undici@(\d+\.\d+\.\d+)/g)].map((match) => match[1]);
  for (const version of vendored) assert.ok(versionAtLeast(version, "7.30.4"), version);
  if (vendored.length === 0) assert.match(cli, /require\("undici"\)/);
  const row = read("THIRD-PARTY.md")
    .split("\n")
    .find((line) => line.startsWith("| wrangler "));
  assert.ok(row, "wrangler has a BOM row");
  assert.equal(row.split("|")[2].trim(), lockedVersion("wrangler"), row);
  assert.match(row, /7\.30\.4/);
  assert.match(row, /13 NVD CVE entries/);
  assert.match(row, /CVE-2026-141997/);
  assert.match(row, /CVE-2026-133890/);
});
