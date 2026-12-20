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

for (const [file, to, label] of [
  ["src/routes/scene/$id.tsx", "/practice", "Back to Practice"],
  ["src/routes/speak/$id.tsx", "/speak", "Back"],
]) {
  test(`#355: ${file} leaves AppShell for the shared detail chrome`, () => {
    const source = read(file);
    assert.match(
      source,
      /import \{ DetailHeader, DetailScreen \} from "@\/components\/detail-header";/,
    );
    assert.match(source, /<DetailScreen\s+header=\{\s*<DetailHeader/);
    assert.ok(source.includes(`to: "${to}", label: "${label}"`));
    assert.match(source, /<h1/);
    assert.doesNotMatch(source, /AppShell/);
  });
}

test("#355: placement keeps its dynamic back destination and heading", () => {
  const source = read("src/routes/placement.tsx");
  assert.match(source, /<DetailScreen\s+header=\{\s*<DetailHeader/);
  assert.match(source, /to: fromOnboarding \? "\/onboarding" : "\/"/);
  assert.match(source, /label: fromOnboarding \? "Back to onboarding" : "Back to Today"/);
  assert.match(source, /search: fromOnboarding \? \{ step: 0 \} : undefined/);
  assert.match(source, /<h1/);
  assert.doesNotMatch(source, /AppShell/);
});

test("#355: transfer keeps its focused title and leaves AppShell", () => {
  const source = read("src/components/transfer.tsx");
  assert.match(
    source,
    /import \{ DetailHeader, DetailScreen \} from "@\/components\/detail-header";/,
  );
  assert.match(source, /to: "\/me", label: "Back to You"/);
  assert.match(source, /<h1\s+ref=\{ref\}\s+tabIndex=\{-1\}/);
  assert.match(source, /if \(focusKey\) ref\.current\?\.focus\(\)/);
  assert.match(source, /<DetailScreen header=\{<BackTitle/);
  assert.doesNotMatch(source, /AppShell/);
});

test("#355: the QR send screen also leaves AppShell and keeps title focus", () => {
  const source = read("src/routes/me_.send.tsx");
  assert.match(source, /import \{ DetailScreen \} from "@\/components\/detail-header";/);
  assert.match(
    source,
    /<DetailScreen\s+header=\{<BackTitle title="Send progress" focusKey="showing"/,
  );
  assert.doesNotMatch(source, /AppShell/);
});

for (const file of [
  "src/components/ciple-set-page.tsx",
  "src/components/ciple-listening-page.tsx",
]) {
  test(`#356: ${file} migrates both variants to the shared detail chrome`, () => {
    const source = read(file);
    assert.match(
      source,
      /import \{ DetailHeader, DetailScreen \} from "@\/components\/detail-header";/,
    );
    assert.equal(source.match(/<DetailScreen/g)?.length, 2);
    assert.equal(source.match(/<DetailHeader/g)?.length, 2);
    assert.equal(source.match(/to: "\/practice", label: "Back"/g)?.length, 2);
    assert.equal(source.match(/<h1/g)?.length, 2);
    assert.doesNotMatch(source, /AppShell|<header/);
  });
}

test("review: custom eyebrows wrap so exam-practice labels stay visible", () => {
  for (const file of [
    "src/routes/scene/$id.tsx",
    "src/routes/speak/$id.tsx",
    "src/components/ciple-set-page.tsx",
    "src/components/ciple-listening-page.tsx",
  ]) {
    assert.doesNotMatch(
      read(file),
      /<p className="truncate text-xs font-medium uppercase tracking-wider text-accent">/,
      file,
    );
  }
});
