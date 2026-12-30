import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { buildOutput } from "./build-output.mjs";
import { injectShellCsp, injectShellHeaders } from "./precache.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const hash = (text) => createHash("sha256").update(text).digest("base64");

test("shell CSP hashes each inline script and is shared by HTML and headers", () => {
  const first = "globalThis.first=true;";
  const second = "globalThis.second=true;";
  const source = `<!doctype html><html><head><script>${first}</script><script src="/assets/app.js"></script><script>${second}</script></head><body></body></html>`;
  const { html, csp } = injectShellCsp(source);
  assert.ok(html.indexOf('http-equiv="Content-Security-Policy"') < html.indexOf("<script>"));
  assert.ok(csp.includes(`'sha256-${hash(first)}'`));
  assert.ok(csp.includes(`'sha256-${hash(second)}'`));
  assert.ok(!csp.includes(hash("/assets/app.js")));
  assert.ok(html.includes(`content="${csp}"`));
  const headers = injectShellHeaders("/*\n  x-frame-options: DENY\n/_shell\n  content-type: text/html; charset=utf-8\n  cache-control: no-cache\n", csp);
  assert.match(headers, /\/_shell\n {2}content-type: text\/html; charset=utf-8\n {2}cache-control: no-cache\n {2}content-security-policy: /);
  assert.ok(headers.includes(csp));
});

test(
  "built shell HTML and headers carry hashes for every inline script",
  { skip: !process.env.BICA_BUILT && "set BICA_BUILT=1 after bun run build" },
  async () => {
    const dir = join(root, buildOutput().publicDir);
    const html = await readFile(join(dir, "_shell"), "utf8");
    const headers = await readFile(join(dir, "_headers"), "utf8");
    const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)?.[1];
    assert.ok(csp, "shell meta CSP");
    assert.ok(headers.includes(`content-security-policy: ${csp}`), "shell header CSP");
    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].filter(
      ([, attrs]) => !/\bsrc\s*=/.test(attrs),
    );
    assert.ok(scripts.length > 0);
    for (const [, , body] of scripts) assert.ok(csp.includes(`'sha256-${hash(body)}'`));
  },
);
