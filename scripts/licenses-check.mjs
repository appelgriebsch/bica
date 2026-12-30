#!/usr/bin/env node
/**
 * Production license gate. Uses Bun's built-in `bun pm licenses --prod --json`
 * inventory instead of the removed license-checker-rseidelsohn dependency
 * (its chain pulled vulnerable glob/minimatch/semver versions; Node 22 also
 * excludes the newer major versions of that package).
 *
 * Fails closed: an empty, malformed, or unreadable inventory is an error, not
 * a pass. Disallowed licenses list every affected package and version.
 */
import { spawnSync } from "node:child_process";

export const ALLOWED_LICENSES = [
  "MIT",
  "ISC",
  "Apache-2.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "OFL-1.1",
  "MPL-2.0",
  "0BSD",
  "BlueOak-1.0.0",
  "CC0-1.0",
  "Python-2.0",
  "MIT OR Apache-2.0",
  "MIT AND ISC",
  "CC-BY-4.0",
  "Unlicense",
];

/**
 * @param {Record<string, Array<{name: string, versions: string[]}>>} inventory
 * @param {string[]} allowed
 * @returns {{counts: Record<string, number>, violations: string[]}}
 */
export function checkLicenses(inventory, allowed) {
  if (!inventory || typeof inventory !== "object" || Array.isArray(inventory)) {
    throw new Error("license inventory must be an object keyed by license name");
  }
  const entries = Object.entries(inventory);
  if (entries.length === 0) throw new Error("license inventory is empty");
  const counts = {};
  const violations = [];
  for (const [license, packages] of entries) {
    if (!Array.isArray(packages)) {
      throw new Error(`license inventory entry for ${license} must be an array`);
    }
    counts[license] = packages.length;
    if (allowed.includes(license)) continue;
    for (const pkg of packages) {
      const name = pkg?.name ?? "(unknown)";
      const versions = Array.isArray(pkg?.versions) ? pkg.versions.join(", ") : "(unknown)";
      violations.push(`${name} (${versions}) — ${license}`);
    }
  }
  return { counts, violations };
}

function loadInventory() {
  const result = spawnSync(process.execPath, ["pm", "licenses", "--prod", "--json"], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`bun pm licenses exited ${result.status}: ${result.stderr}`);
  }
  try {
    return JSON.parse(result.stdout);
  } catch {
    throw new Error("bun pm licenses did not return valid JSON");
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const inventory = loadInventory();
    const { counts, violations } = checkLicenses(inventory, ALLOWED_LICENSES);
    const total = Object.values(counts).reduce((n, c) => n + c, 0);
    if (violations.length > 0) {
      console.error("[licenses] disallowed production licenses:");
      for (const v of violations) console.error(`  ${v}`);
      process.exit(1);
    }
    console.log(`[licenses] ${total} production packages, all licenses allowed.`);
    for (const [license, count] of Object.entries(counts).sort()) {
      console.log(`  ${license}: ${count}`);
    }
  } catch (err) {
    console.error(`[licenses] ${err instanceof Error ? err.message : err}`);
    process.exit(1);
  }
}
