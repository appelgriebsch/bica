import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "rolldown";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".request-body-test-"));
after(() => rmSync(tmp, { recursive: true, force: true }));

const bundle = await build({
  input: "entry",
  cwd: root,
  write: false,
  platform: "node",
  plugins: [
    {
      name: "entry",
      resolveId: (id) => (id === "entry" ? "\0entry" : null),
      load: (id) =>
        id === "\0entry"
          ? `export { default as middleware } from ${JSON.stringify(join(root, "server/middleware/server-fn-errors.ts"))};`
          : null,
    },
  ],
  output: { format: "esm" },
});
const file = join(tmp, "entry.mjs");
writeFileSync(file, bundle.output[0].code);
const { middleware } = await import(pathToFileURL(file).href);

function streamRequest(declaredLength) {
  let pulls = 0;
  const body = new ReadableStream({
    pull(controller) {
      pulls += 1;
      if (pulls > 100) controller.close();
      else controller.enqueue(new Uint8Array(4096).fill(120));
    },
  });
  const request = new Request("https://bica.test/_serverFn/test", {
    method: "POST",
    headers: { "content-type": "application/json", "content-length": String(declaredLength) },
    body,
    duplex: "half",
  });
  return { request, pulls: () => pulls };
}

async function run(request) {
  let called = false;
  const response = await middleware(
    { url: new URL(request.url), req: request },
    async () => {
      called = true;
      return new Response("ok", { status: 200 });
    },
  );
  return { response, called };
}

test("server-function middleware rejects a declared oversized body before reading it", async () => {
  const { request, pulls } = streamRequest(1_000_000);
  const { response, called } = await run(request);
  assert.equal(response.status, 413);
  assert.equal(called, false);
  assert.ok(pulls() <= 1, `read ${pulls()} chunks`);
});

test("server-function middleware stops a chunked body at the byte cap", async () => {
  const { request, pulls } = streamRequest(10);
  const { response, called } = await run(request);
  assert.equal(response.status, 413);
  assert.equal(called, false);
  assert.ok(pulls() <= 20, `read ${pulls()} chunks`);
});

test("#433: a 100 KiB text/plain server-function POST is rejected before next", async () => {
  const request = new Request("https://bica.test/_serverFn/test", {
    method: "POST",
    headers: { "content-type": "text/plain" },
    body: "x".repeat(100 * 1024),
  });
  const { response, called } = await run(request);
  assert.equal(response.status, 415);
  assert.equal(called, false);
});

test("server-function middleware passes a small JSON body to the next handler", async () => {
  const request = new Request("https://bica.test/_serverFn/test", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ok: true }),
  });
  const { response, called } = await run(request);
  assert.equal(response.status, 200);
  assert.equal(called, true);
});
