import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");

test("#359: the Rádio card states the bulletin duration without Under", () => {
  const source = read("src/routes/practice.tsx");
  assert.doesNotMatch(source, /Under \{nextRadio\.minutes\}/);
  assert.match(source, /\{nextRadio\.minutes\}\{" "\}\s*minutes/);
});

test("#359: the Path review button uses the shared press scale", () => {
  const source = read("src/routes/path.tsx");
  assert.match(source, /active:scale-\[0\.98\]/);
  assert.doesNotMatch(source, /active:scale-\[0\.96\]/);
});

test("#359: the offline Hide button has the larger horizontal padding", () => {
  const source = read("src/components/offline-status.tsx");
  assert.match(source, /className="min-h-11 shrink-0 px-3 text-sm font-medium"[\s\S]{0,160}Hide/);
});

test("#359: the unused 2xs text token is removed", () => {
  assert.doesNotMatch(read("src/styles.css"), /--text-2xs/);
});
