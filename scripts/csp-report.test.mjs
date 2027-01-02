/** #28: /api/csp-report rate cap (20/60 s) and 8 KB body cap. */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  MAX_BODY_BYTES,
  WINDOW_MS,
  createCspReportHandler,
  readCapped,
} from "../src/lib/csp-report.mjs";

const URL_ = "https://bica.test/api/csp-report";
const report = () =>
  new Request(URL_, {
    method: "POST",
    headers: { "content-type": "application/csp-report" },
    body: JSON.stringify({ "csp-report": { "violated-directive": "script-src" } }),
  });

function setup() {
  const logged = [];
  let t = 1_000_000;
  const handle = createCspReportHandler({ log: (...a) => logged.push(a), now: () => t });
  return { logged, handle, advance: (ms) => (t += ms) };
}

test("a small report is logged and answered 204", async () => {
  const { logged, handle } = setup();
  const res = await handle(report());
  assert.equal(res.status, 204);
  assert.equal(logged.length, 1);
  assert.match(logged[0][1], /violated-directive/);
});

test("reports with an unexpected content type or invalid JSON are not logged", async () => {
  const { logged, handle } = setup();
  const wrongType = await handle(
    new Request(URL_, {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: JSON.stringify({ "csp-report": { "violated-directive": "script-src" } }),
    }),
  );
  const invalid = await handle(
    new Request(URL_, {
      method: "POST",
      headers: { "content-type": "application/csp-report" },
      body: '{"csp-report":{"document-uri":"https://bica.test/me"}}\nFAKE LOG ENTRY',
    }),
  );
  assert.equal(wrongType.status, 204);
  assert.equal(invalid.status, 204);
  assert.equal(logged.length, 0);
});

test("report logs are single-line, allowlisted, and strip URL secrets", async () => {
  const { logged, handle } = setup();
  const res = await handle(
    new Request(URL_, {
      method: "POST",
      headers: { "content-type": "application/csp-report" },
      body: JSON.stringify({
        "csp-report": {
          "document-uri": "https://user:pass@bica.test/me?code=private#fragment",
          "blocked-uri": "https://cdn.test/lib.js?token=secret#fragment",
          "violated-directive": "script-src",
          "script-sample": "secret",
          "original-policy": "secret",
        },
      }),
    }),
  );
  assert.equal(res.status, 204);
  assert.equal(logged.length, 1);
  assert.equal(logged[0][1].includes("\n"), false);
  const parsed = JSON.parse(logged[0][1]);
  assert.equal(parsed["document-uri"], "https://bica.test/me");
  assert.equal(parsed["blocked-uri"], "https://cdn.test/lib.js");
  assert.equal(parsed["violated-directive"], "script-src");
  assert.equal("script-sample" in parsed, false);
  assert.equal("original-policy" in parsed, false);
  assert.doesNotMatch(logged[0][1], /private|secret|user|pass|fragment/);
});

test("Reporting API violations use the same URL sanitization", async () => {
  const { logged, handle } = setup();
  const res = await handle(
    new Request(URL_, {
      method: "POST",
      headers: { "content-type": "application/reports+json" },
      body: JSON.stringify([
        {
          type: "csp-violation",
          body: {
            "document-url": "https://bica.test/me?code=private",
            "effective-directive": "script-src",
          },
        },
      ]),
    }),
  );
  assert.equal(res.status, 204);
  const parsed = JSON.parse(logged[0][1]);
  assert.equal(parsed["document-uri"], "https://bica.test/me");
  assert.equal(parsed["effective-directive"], "script-src");
});

test("#433: Chrome Reporting API field names retain every sanitized CSP field", async () => {
  const { logged, handle } = setup();
  const res = await handle(
    new Request(URL_, {
      method: "POST",
      headers: { "content-type": "application/reports+json" },
      body: JSON.stringify([
        {
          type: "csp-violation",
          body: {
            documentURL: "https://bica.test/me?code=private#fragment",
            blockedURL: "https://cdn.test/lib.js?token=secret#fragment",
            effectiveDirective: "script-src",
            sourceFile: "https://bica.test/assets/app.js?map=private",
            statusCode: 200,
            lineNumber: 12,
            columnNumber: 34,
            disposition: "enforce",
          },
        },
      ]),
    }),
  );
  assert.equal(res.status, 204);
  assert.equal(logged.length, 1);
  assert.deepEqual(JSON.parse(logged[0][1]), {
    "document-uri": "https://bica.test/me",
    "blocked-uri": "https://cdn.test/lib.js",
    "effective-directive": "script-src",
    "source-file": "https://bica.test/assets/app.js",
    "status-code": 200,
    "line-number": 12,
    "column-number": 34,
    disposition: "enforce",
  });
});

test("#433: a batched Reporting API body logs each violation up to the rate cap", async () => {
  const { logged, handle } = setup();
  const res = await handle(
    new Request(URL_, {
      method: "POST",
      headers: { "content-type": "application/reports+json" },
      body: JSON.stringify(
        Array.from({ length: 25 }, (_, index) => ({
          type: "csp-violation",
          body: { "effective-directive": `script-src-${index}` },
        })),
      ),
    }),
  );
  assert.equal(res.status, 204);
  assert.equal(logged.length, 20);
  assert.equal(JSON.parse(logged[0][1])["effective-directive"], "script-src-0");
  assert.equal(JSON.parse(logged[19][1])["effective-directive"], "script-src-19");
});

test("only 20 reports per 60 s window are logged; the window resets", async () => {
  const { logged, handle, advance } = setup();
  for (let i = 0; i < 25; i++) assert.equal((await handle(report())).status, 204);
  assert.equal(logged.length, 20);
  advance(60_001);
  await handle(report());
  assert.equal(logged.length, 21);
});

test("413 when content-length is over 8 KB, without reading the body", async () => {
  const { logged, handle } = setup();
  let pulled = false;
  const body = new ReadableStream(
    {
      // A small body: only the header can trigger the 413.
      pull(c) {
        pulled = true;
        c.enqueue(new TextEncoder().encode("{}"));
        c.close();
      },
    },
    { highWaterMark: 0 },
  );
  const req = new Request(URL_, {
    method: "POST",
    headers: { "content-length": String(MAX_BODY_BYTES + 1) },
    body,
    duplex: "half",
  });
  const res = await handle(req);
  assert.equal(res.status, 413);
  assert.equal(pulled, false);
  assert.equal(logged.length, 0);
});

test("413 by streamed size: no/lying content-length, reading stops past 8 KB", async () => {
  const { logged, handle } = setup();
  let chunks = 0;
  const body = new ReadableStream({
    pull(c) {
      chunks++;
      if (chunks > 100) return c.close(); // 400 KB if read fully
      c.enqueue(new Uint8Array(4096).fill(120));
    },
  });
  const req = new Request(URL_, {
    method: "POST",
    headers: { "content-length": "10" },
    body,
    duplex: "half",
  });
  const res = await handle(req);
  assert.equal(res.status, 413);
  assert.ok(chunks <= 5, `read ${chunks} chunks`);
  assert.equal(logged.length, 0);
});

test("a body of exactly 8 KB is accepted", async () => {
  const { handle } = setup();
  const req = new Request(URL_, { method: "POST", body: "x".repeat(MAX_BODY_BYTES) });
  assert.equal((await handle(req)).status, 204);
});

test("25 concurrent reports log exactly 20", async () => {
  const { logged, handle } = setup();
  const results = await Promise.all(Array.from({ length: 25 }, () => handle(report())));
  assert.equal(results.length, 25);
  assert.ok(results.every((r) => r.status === 204));
  assert.equal(logged.length, 20);
});

test("oversized streams do not consume a rate-limit slot", async () => {
  const { logged, handle } = setup();
  const big = () =>
    new Request(URL_, {
      method: "POST",
      headers: { "content-length": "10" },
      body: new ReadableStream({
        pull(c) {
          c.enqueue(new Uint8Array(4096));
        },
      }),
      duplex: "half",
    });
  for (let i = 0; i < 25; i++) assert.equal((await handle(big())).status, 413);
  assert.equal((await handle(report())).status, 204);
  assert.equal(logged.length, 1);
});

test("readCapped cancels the reader once the stream passes 8 KB", async () => {
  let cancelled = false;
  let reads = 0;
  const body = await readCapped({
    body: {
      getReader() {
        return {
          async read() {
            reads++;
            return { done: false, value: new Uint8Array(4096) };
          },
          async cancel() {
            cancelled = true;
          },
        };
      },
    },
  });
  assert.equal(body, null);
  assert.equal(cancelled, true);
  assert.ok(reads <= 3, `read ${reads} times`);
});

test("the window does not reset at exactly WINDOW_MS (`>` not `>=`)", async () => {
  const { logged, handle, advance } = setup();
  for (let i = 0; i < 20; i++) assert.equal((await handle(report())).status, 204);
  assert.equal(logged.length, 20);
  advance(WINDOW_MS);
  await handle(report());
  assert.equal(logged.length, 20);
  advance(1);
  await handle(report());
  assert.equal(logged.length, 21);
});

test("the structured log line stays within 2048 characters", async () => {
  const { logged, handle } = setup();
  const req = new Request(URL_, {
    method: "POST",
    headers: { "content-type": "application/csp-report" },
    body: JSON.stringify({ "csp-report": { "violated-directive": "y".repeat(3000) } }),
  });
  assert.equal((await handle(req)).status, 204);
  assert.ok(logged[0][1].length <= 2048);
  assert.equal(JSON.parse(logged[0][1])["violated-directive"].length <= 256, true);
});

test("a full window answers 204 without reading the body", async () => {
  const { logged, handle } = setup();
  for (let i = 0; i < 20; i++) await handle(report());
  assert.equal(logged.length, 20);
  let pulled = false;
  const req = new Request(URL_, {
    method: "POST",
    // highWaterMark 0: pull() runs only when someone reads.
    body: new ReadableStream(
      {
        pull(c) {
          pulled = true;
          c.enqueue(new TextEncoder().encode("{}"));
          c.close();
        },
      },
      { highWaterMark: 0 },
    ),
    duplex: "half",
  });
  assert.equal((await handle(req)).status, 204);
  assert.equal(pulled, false);
  assert.equal(logged.length, 20);
});
