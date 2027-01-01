/**
 * #428: Sonner 2.0.8 injects its toaster CSS at module load — __insertCSS
 * appends an empty <style> element to <head>, then writes the CSS text into
 * it. CSP3 checks both states against style-src-elem, so every page logged two
 * CSP errors and the blocked sheet left toasts unstyled and off screen.
 *
 * The fix pins both SHA-256 hashes in style-src-elem (no 'unsafe-inline'):
 *   - the empty <style> element (the SHA-256 of the empty string)
 *   - the toaster CSS text sonner 2.0.8 writes into it
 *
 * The unit tests pin the hashes and fail when a sonner upgrade changes the
 * injected CSS. The browser tests run a dev server with CSP_ENFORCE=1 and
 * check that Today, a Lesson and a toast produce no CSP console error, and
 * that a toast is position: fixed and fully inside the viewport.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:net";
import { dirname, join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import * as security from "../src/lib/security-headers.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sha256 = (text) => createHash("sha256").update(text, "utf8").digest("base64");

/** The CSS text sonner's module-level __insertCSS("…") call writes into the <style>. */
function sonnerInjectedCss() {
  const src = readFileSync(join(root, "node_modules/sonner/dist/index.mjs"), "utf8");
  const m = src.match(/__insertCSS\("((?:[^"\\]|\\.)*)"\)/);
  assert.ok(m, "sonner dist calls __insertCSS with a string literal");
  return JSON.parse(`"${m[1]}"`);
}

// ------------------------------------------------------- unit (always run)

test("#428: style-src-elem pins both sonner style hashes and no unsafe-inline", () => {
  const csp = security.buildCsp("N0nce");
  const directives = Object.fromEntries(
    csp.split("; ").map((d) => [d.split(" ")[0], d.split(" ").slice(1).join(" ")]),
  );
  const elem = directives["style-src-elem"];
  assert.ok(elem, "style-src-elem directive present");
  assert.match(elem, /'self'/);
  assert.match(elem, /'nonce-N0nce'/);
  // The two hashes from the issue's console evidence: the empty <style> and
  // the sonner 2.0.8 toaster CSS.
  for (const h of [
    "47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=",
    "StEaX+se6YS7pqjzrzMIA0KaX9zF/8zAhvQXZAe5epY=",
  ]) {
    assert.ok(elem.includes(`'sha256-${h}'`), `style-src-elem missing 'sha256-${h}'`);
  }
  assert.doesNotMatch(elem, /unsafe-inline/, "style-src-elem must not widen to unsafe-inline");
});

test("#428: the pinned hashes match the sonner package in node_modules", () => {
  // __insertCSS appends the empty <style> first, then writes the CSS into it;
  // CSP3 checks both states, so both hashes must be pinned. A sonner upgrade
  // that changes the CSS fails here — update SONNER_STYLE_HASHES then.
  const pinned = security.SONNER_STYLE_HASHES;
  assert.ok(Array.isArray(pinned), "SONNER_STYLE_HASHES is exported");
  assert.deepEqual(
    [...pinned].sort(),
    [sha256(""), sha256(sonnerInjectedCss())].sort(),
    "pinned hashes must be the empty <style> and the injected toaster CSS",
  );
});

// ------------------------------------------- browser (dev server, CSP enforced)

const freePort = () =>
  new Promise((resolve) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });

let base, serverProc;

before(async () => {
  const port = await freePort();
  base = `http://127.0.0.1:${port}`;
  serverProc = spawn(
    process.execPath,
    [
      join(root, "node_modules/vite/bin/vite.js"),
      "dev",
      "--host",
      "127.0.0.1",
      "--port",
      String(port),
      "--strictPort",
    ],
    {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
      detached: true,
      env: { ...process.env, CSP_ENFORCE: "1" },
    },
  );
  let log = "";
  serverProc.stdout.on("data", (d) => (log += d));
  serverProc.stderr.on("data", (d) => (log += d));
  const deadline = Date.now() + 120_000;
  for (;;) {
    const ok = await fetch(`${base}/`, { signal: AbortSignal.timeout(5000) }).then(
      (r) => r.status === 200,
      () => false,
    );
    if (ok) return;
    if (Date.now() > deadline)
      throw new Error(`dev server did not come up on ${base}\n${log.slice(-2000)}`);
    await new Promise((r) => setTimeout(r, 500));
  }
});

after(() => {
  if (serverProc) {
    try {
      process.kill(-serverProc.pid, "SIGTERM");
    } catch {
      serverProc.kill("SIGTERM");
    }
  }
});

let browser = null;
before(async () => {
  try {
    const { chromium } = await import("playwright");
    browser = await chromium.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    });
  } catch {
    browser = null;
  }
});
after(async () => {
  if (browser) await browser.close();
});

const needBrowser = (t) => {
  if (browser) return false;
  t.skip("Chromium is not installed in this environment");
  return true;
};

const watchCspErrors = (page) => {
  const errors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error" && /Content Security Policy/.test(msg.text()))
      errors.push(msg.text());
  });
  return errors;
};

test("#428: no CSP console error on Today, a Lesson, or /practice (enforced)", { timeout: 180_000 }, async (t) => {
  if (needBrowser(t)) return;
  for (const path of ["/", "/lesson/a1-ola", "/practice"]) {
    const page = await browser.newPage();
    const errors = watchCspErrors(page);
    await page.goto(base + path, { waitUntil: "networkidle", timeout: 60_000 });
    await page.waitForTimeout(1000);
    await page.close();
    assert.deepEqual(errors, [], `${path}: CSP console errors`);
  }
});

test(
  "#428: a toast is position: fixed and fully inside the viewport, with no CSP error",
  { timeout: 180_000 },
  async (t) => {
    if (needBrowser(t)) return;
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 1280, height: 800 },
    ]) {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      const errors = watchCspErrors(page);
      await page.goto(`${base}/practice`, { waitUntil: "networkidle", timeout: 60_000 });
      // Offline, the OnlineOnly-gated card fires its explanation toast (#428:
      // this toast was invisible because the blocked sheet left it unstyled).
      await context.setOffline(true);
      await page.waitForTimeout(300);
      await page.evaluate(() => {
        const el = document.querySelector('a[aria-disabled="true"]');
        if (el) el.click();
      });
      await page.waitForSelector("[data-sonner-toast][data-mounted='true']", { timeout: 10_000 });
      // Let the 0.4s mount transition finish before measuring the position.
      await page.waitForTimeout(600);
      const res = await page.evaluate(() => {
        const toaster = document.querySelector("[data-sonner-toaster]");
        const toast = document.querySelector("[data-sonner-toast]");
        const r = toast.getBoundingClientRect();
        return {
          position: getComputedStyle(toaster).position,
          rect: { top: r.top, bottom: r.bottom, left: r.left, right: r.right },
          vw: window.innerWidth,
          vh: window.innerHeight,
        };
      });
      await context.close();
      const label = `@${viewport.width}x${viewport.height}`;
      assert.deepEqual(errors, [], `${label}: CSP console errors`);
      assert.equal(res.position, "fixed", `${label}: toaster position`);
      assert.ok(
        res.rect.top >= -0.5 && res.rect.left >= -0.5,
        `${label}: toast starts inside the viewport: ${JSON.stringify(res.rect)}`,
      );
      assert.ok(
        res.rect.bottom <= res.vh + 0.5 && res.rect.right <= res.vw + 0.5,
        `${label}: toast ends inside the viewport: ${JSON.stringify(res.rect)}`,
      );
    }
  },
);
