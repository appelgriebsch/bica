import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(root, path), "utf8");

function sourceFiles(dir) {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return sourceFiles(path);
    return entry.name.endsWith(".tsx") ? [path] : [];
  });
}

test("#310 warning: a shared Pt component marks European Portuguese", () => {
  const path = "src/components/pt.tsx";
  assert.ok(existsSync(join(root, path)), `${path} exists`);
  const source = read(path);
  assert.match(source, /export function Pt\b/);
  assert.match(source, /lang="pt-PT"/);
  for (const file of [
    "src/components/lesson-player.tsx",
    "src/components/quiz-block.tsx",
    "src/components/dialogue.tsx",
    "src/components/scene-review.tsx",
    "src/routes/speak/$id.tsx",
    "src/routes/review.tsx",
  ]) {
    assert.match(read(file), /@\/components\/pt"/, `${file} uses the shared Pt component`);
  }
  assert.match(read("src/components/register-pill.tsx"), /<span\b[^>]*\blang="pt-PT"/);
});

test("#310 warning: Portuguese fields are not rendered without a language boundary", () => {
  const direct =
    /<(p|span|h1|h2|h3|li|button)\b[^>]*>\s*\{[^{}\n]*\.(?:pt|titlePt|openerPt|examplePt|script|labelPt)\}\s*<\/\1>/g;
  const failures = [];
  for (const file of sourceFiles("src")) {
    const source = read(file);
    for (const match of source.matchAll(direct)) failures.push(`${file}: ${match[0]}`);
  }
  assert.deepEqual(failures, []);
});

test("#310 warning: Portuguese answer inputs declare their language", () => {
  for (const file of [
    "src/components/quiz-block.tsx",
    "src/routes/review.tsx",
    "src/routes/listen/$id.tsx",
    "src/routes/speak/$id.tsx",
  ]) {
    assert.match(read(file), /<input\b[^>]*\blang="pt-PT"/, file);
  }
  assert.match(read("src/routes/read/$id.tsx"), /<textarea\b[^>]*\blang="pt-PT"/);
});

test("#310 warning: Portugal notes distinguish European and Brazilian Portuguese", () => {
  const source = read("src/components/portugal-note.tsx");
  assert.match(source, /<Pt>{note\.pt}<\/Pt>/);
  assert.match(source, /lang="pt-BR"/);
  assert.match(source, /\{note\.br\}/);
});

test("#310 warning: corrections keep Brazilian learner input distinct from the pt-PT answer", () => {
  const source = read("src/components/scene-review.tsx");
  assert.match(source, /lang=\{c\.brazilian \? "pt-BR" : "pt-PT"\}/);
  assert.match(source, /<Pt>{c\.pt}<\/Pt>/);
});
