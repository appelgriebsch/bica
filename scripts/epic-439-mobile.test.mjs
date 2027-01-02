import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const tmp = mkdtempSync(join(root, ".epic-439-mobile-test-"));
after(() => rmSync(tmp, { recursive: true, force: true }));
const compiled = new Map();
function compile(file) {
  if (compiled.has(file)) return compiled.get(file);
  const dest = join(tmp, file.replace(/\W/g, "_") + ".mjs");
  compiled.set(file, dest);
  const out = ts
    .transpileModule(read(file), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    })
    .outputText.replace(/import\.meta\.env/g, "({})")
    .replace(/from "(@\/|\.\.?\/)([^"]+)"/g, (_, lead, path) => {
      const base = lead === "@/" ? `src/${path}` : join(dirname(file), lead + path);
      const dep = (base.endsWith(".mjs") ? [base] : [".ts", ".tsx", ".mjs"].map((ext) => base + ext)).find(
        (file) => existsSync(join(root, file)),
      );
      assert.ok(dep, `resolve ${base}`);
      const href = dep.endsWith(".mjs")
        ? pathToFileURL(join(root, dep)).href
        : pathToFileURL(compile(dep)).href;
      return `from "${href}"`;
    });
  writeFileSync(dest, out);
  return dest;
}
const load = (file) => import(pathToFileURL(compile(file)).href);

test("#439 W37: the small button variant keeps a 44px touch target", () => {
  const source = read("src/components/ui/button.tsx");
  assert.match(source, /sm: "h-11 min-h-11 px-3 text-sm"/);
  assert.doesNotMatch(source, /sm: "h-9 min-h-9/);
});

test("#439 W37: bottom chrome is measured without double-counting safe-area padding", async () => {
  const { updateBottomChrome } = await load("src/lib/bottom-chrome.ts");
  const values = new Map();
  const rootStyle = {
    style: {
      setProperty: (key, value) => values.set(key, value),
      removeProperty: (key) => values.delete(key),
    },
  };
  globalThis.getComputedStyle = () => ({ paddingBottom: "20px" });
  const nav = { getBoundingClientRect: () => ({ height: 100 }) };
  updateBottomChrome(nav, rootStyle);
  assert.equal(values.get("--bottom-chrome"), "80px");
  updateBottomChrome(null, rootStyle);
  assert.equal(values.has("--bottom-chrome"), false);
});

test("#439 W37: the offline line uses the measured chrome variable", () => {
  const offline = read("src/components/offline-status.tsx");
  const shell = read("src/components/app-shell.tsx");
  assert.match(offline, /var\(--bottom-chrome,4\.5rem\)/);
  assert.match(shell, /data-bottom-nav/);
  assert.match(shell, /ResizeObserver/);
  assert.match(shell, /updateBottomChrome/);
});

test("#439 W36: visual viewport offset lifts the composer only by the occluded area", async () => {
  const { visualViewportKeyboardOffset } = await load("src/lib/visual-viewport.ts");
  assert.equal(visualViewportKeyboardOffset(800, 500, 0), 300);
  assert.equal(visualViewportKeyboardOffset(800, 500, 100), 200);
  assert.equal(visualViewportKeyboardOffset(800, 900, 0), 0);
  const source = read("src/lib/visual-viewport.ts");
  assert.match(source, /viewport\.addEventListener\("resize", update\)/);
  assert.match(source, /viewport\.addEventListener\("scroll", update\)/);
});

test("#439 W36-37: the Conversas composer uses keyboard offset and safe-area padding", () => {
  const source = read("src/routes/speak/$id.tsx");
  assert.match(source, /useVisualViewportKeyboardOffset/);
  assert.match(source, /style=\{\{ bottom: keyboardOffset \}\}/);
  assert.match(source, /pb-\[max\(0\.75rem,env\(safe-area-inset-bottom\)\)\]/);
});

test("#439 W36: Turnstile token requests reject after their deadline", async () => {
  const { createTurnstile } = await load("src/lib/turnstile.ts");
  globalThis.window = {
    turnstile: {
      render: () => "widget",
      execute: () => {},
      reset: () => {},
    },
  };
  const turnstile = createTurnstile("EL", "site-key", 20);
  const outcome = await Promise.race([
    turnstile.token().then(
      () => null,
      (error) => error,
    ),
    new Promise((resolve) => setTimeout(() => resolve("pending"), 60)),
  ]);
  assert.ok(outcome instanceof Error);
  assert.match(outcome.message, /turnstile-timeout/);
});

test("#439 W36: a late Turnstile script does not execute after the deadline", async () => {
  const { createTurnstile } = await load("src/lib/turnstile.ts");
  let onload;
  let renders = 0;
  let executions = 0;
  globalThis.window = {};
  globalThis.document = {
    createElement: () => ({}),
    head: {
      appendChild: (script) => {
        onload = script.onload;
      },
    },
  };
  const turnstile = createTurnstile("EL", "site-key", 20);
  const outcome = await turnstile.token().then(
    () => null,
    (error) => error,
  );
  assert.match(outcome.message, /turnstile-timeout/);
  window.turnstile = {
    render: () => {
      renders += 1;
      return "widget";
    },
    execute: () => {
      executions += 1;
    },
    reset: () => {},
  };
  onload();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(renders, 0);
  assert.equal(executions, 0);
});
