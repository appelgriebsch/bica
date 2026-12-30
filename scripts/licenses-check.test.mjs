import assert from "node:assert/strict";
import { test } from "node:test";
import { checkLicenses } from "./licenses-check.mjs";

test("license check accepts an allowed production inventory and counts packages", () => {
  const result = checkLicenses(
    { MIT: [{ name: "react", versions: ["19.3.0"] }], "Apache-2.0": [{ name: "jsqr", versions: ["1.4.0"] }] },
    ["MIT", "Apache-2.0"],
  );
  assert.deepEqual(result.violations, []);
  assert.deepEqual(result.counts, { MIT: 1, "Apache-2.0": 1 });
});

test("license check reports every package with a disallowed license", () => {
  const result = checkLicenses(
    { "GPL-3.0": [{ name: "example", versions: ["1.0.0", "1.1.0"] }] },
    ["MIT"],
  );
  assert.equal(result.violations.length, 1);
  assert.match(result.violations[0], /example/);
  assert.match(result.violations[0], /1\.0\.0, 1\.1\.0/);
  assert.match(result.violations[0], /GPL-3\.0/);
});

test("license check fails closed for empty or malformed inventories", () => {
  assert.throws(() => checkLicenses({}, ["MIT"]), /empty/);
  assert.throws(() => checkLicenses(null, ["MIT"]), /object/);
  assert.throws(() => checkLicenses({ MIT: "react" }, ["MIT"]), /array/);
});
