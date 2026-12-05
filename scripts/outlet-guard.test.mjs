/**
 * #277: a file route that calls `_addFileChildren` is a parent. Without
 * `<Outlet />` its children match the URL and never mount (the
 * `/ciple/listening` bug). No server — this only reads the generated tree
 * and the route files it names.
 * Run with `bun run test` (node --test scripts/*.test.mjs).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tree = readFileSync(join(root, "src/routeTree.gen.ts"), "utf8");

test("every route that calls _addFileChildren renders Outlet (#277)", () => {
  const imports = new Map();
  for (const m of tree.matchAll(/import \{ Route as (\w+) \} from '(\.\/routes\/[^']+)'/g)) {
    imports.set(m[1], m[2]);
  }
  const aliases = new Map();
  for (const m of tree.matchAll(/const (\w+) = (\w+)\.update\(/g)) {
    aliases.set(m[1], m[2]);
  }

  const parents = [...tree.matchAll(/(\w+)\._addFileChildren\(/g)].map((m) => m[1]);
  assert.ok(parents.length > 0, "expected at least one _addFileChildren call");

  const missing = [];
  for (const name of parents) {
    const importName = imports.has(name) ? name : aliases.get(name);
    const spec = importName ? imports.get(importName) : undefined;
    assert.ok(spec, `no src/routes file for ${name}`);
    const rel = `${spec.replace(/^\.\//, "src/")}.tsx`;
    const src = readFileSync(join(root, rel), "utf8");
    if (!/<Outlet[\s/>]/.test(src)) missing.push(rel);
  }
  assert.deepEqual(missing, []);
});
