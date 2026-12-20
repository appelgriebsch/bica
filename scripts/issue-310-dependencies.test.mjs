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
  assert.match(bom, /Review of the stack at `b536430c3f140b36ce0a5246ade4d5709e4f0e66`/);
  assert.doesNotMatch(bom, /Review of `main` at `188691f`/);
  const row = bom.split("\n").find((line) => line.startsWith("| seroval "));
  assert.ok(row, "seroval has a BOM row");
  assert.equal(row.split("|")[2].trim(), lockedVersion("seroval"), row);
  assert.match(row, /GHSA-f86p-h4j2-7qgj/);
  assert.match(row, /GHSA-9wx9-5pv9-3349/);
});

test("#310 review: the BOM records open transitive advisories", () => {
  const rows = new Map(
    read("THIRD-PARTY.md")
      .split("## Assets")[0]
      .split("\n")
      .filter((line) => line.startsWith("| "))
      .map((line) => [line.split("|")[1].trim(), line]),
  );
  const expected = {
    "@tanstack/react-start": ["semver@6.3.1", "GHSA-rfgr-cjwv-66j6"],
    "@tanstack/router-plugin": ["semver@6.3.1", "GHSA-rfgr-cjwv-66j6"],
    "@vitejs/plugin-react": ["semver@6.3.1", "GHSA-rfgr-cjwv-66j6"],
    "license-checker-rseidelsohn": [
      "glob@10.5.0",
      "GHSA-3g3m-2fjr-6pw4",
      "GHSA-c6wh-w8c3-cv3g",
      "minimatch@9.0.9",
      "GHSA-g3hv-75wg-m249",
      "GHSA-c859-jr93-m5j4",
      "semver@7.8.5",
      "semver@6.3.1",
      "GHSA-rfgr-cjwv-66j6",
    ],
    "typescript-eslint": [
      "minimatch@10.2.6",
      "GHSA-g3hv-75wg-m249",
      "GHSA-c859-jr93-m5j4",
      "semver@7.8.5",
      "GHSA-rfgr-cjwv-66j6",
    ],
    wrangler: ["semver@7.8.5", "GHSA-rfgr-cjwv-66j6"],
  };
  for (const [name, notes] of Object.entries(expected)) {
    const row = rows.get(name);
    assert.ok(row, `${name} has a BOM row`);
    assert.doesNotMatch(row, /none found/, `${name} does not claim a clean audit`);
    for (const note of notes) assert.ok(row.includes(note), `${name} records ${note}`);
  }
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
