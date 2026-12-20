import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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

test("#310 critical: the Vite and cross-spawn fixes on PR #323 remain in the lockfile", () => {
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
  assert.match(bom, /Review of the stack at `b8d352a15d0eda377aef3c803aa492c105d61a01`/);
  assert.doesNotMatch(bom, /Review of `main` at `188691f`/);
  const row = bom.split("\n").find((line) => line.startsWith("| seroval "));
  assert.ok(row, "seroval has a BOM row");
  assert.equal(row.split("|")[2].trim(), lockedVersion("seroval"), row);
  assert.match(row, /GHSA-f86p-h4j2-7qgj/);
  assert.match(row, /GHSA-9wx9-5pv9-3349/);
});
