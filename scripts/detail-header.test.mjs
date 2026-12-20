import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const read = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");

test("#353: shared DetailHeader and DetailScreen exist", () => {
  assert.ok(existsSync(new URL("../src/components/detail-header.tsx", import.meta.url)));
  const source = read("src/components/detail-header.tsx");
  assert.match(source, /export function DetailHeader\(/);
  assert.match(source, /export function DetailScreen\(/);
});

test("#353: DetailHeader uses the shared sticky token-based chrome", () => {
  const source = read("src/components/detail-header.tsx");
  assert.match(source, /sticky top-0 z-20 border-b border-border\/80 bg-bg\/90 backdrop-blur-md/);
  assert.match(source, /mx-auto flex max-w-2xl items-center gap-3 px-3 py-3/);
  assert.match(source, /<Button asChild variant="ghost" size="icon" aria-label=\{back\.label\}>/);
  assert.match(source, /<Link to=\{back\.to\}/);
});

test("#353: DetailScreen provides the page and content scaffolds", () => {
  const source = read("src/components/detail-header.tsx");
  assert.match(source, /flex min-h-dvh flex-col bg-bg text-fg/);
  assert.match(source, /mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-5/);
});

test("#353: listen uses the shared scaffold and keeps its accessible back link", () => {
  const source = read("src/routes/listen/$id.tsx");
  assert.match(
    source,
    /import \{ DetailHeader, DetailScreen \} from "@\/components\/detail-header";/,
  );
  assert.match(source, /<DetailScreen\s+header=\{\s*<DetailHeader/);
  assert.match(source, /back=\{\{\s*to: "\/practice", label: "Back"\s*\}\}/);
  assert.doesNotMatch(source, /<header/);
  assert.match(source, /Bulletin not found\./);
});

for (const [file, to, label] of [
  ["src/components/lesson-player.tsx", "/path", "Close lesson"],
  ["src/routes/read/$id.tsx", "/practice", "Back"],
  ["src/routes/grammar/$id.tsx", "/grammar", "Back"],
  ["src/routes/verbs/$id.tsx", "/verbs", "Back"],
]) {
  test(`#354: ${file} uses the shared detail chrome`, () => {
    const source = read(file);
    assert.match(
      source,
      /import \{ DetailHeader, DetailScreen \} from "@\/components\/detail-header";/,
    );
    assert.match(source, /<DetailScreen\s+header=\{\s*<DetailHeader/);
    assert.ok(source.includes(`to: "${to}", label: "${label}"`));
    assert.doesNotMatch(source, /<header/);
  });
}
