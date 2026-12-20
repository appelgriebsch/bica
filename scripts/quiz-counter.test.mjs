import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");

test("#358: QuizBlock labels the counter Question X of Y", () => {
  const source = read("src/components/quiz-block.tsx");
  assert.match(source, /Question \{index \+ 1\} of \{questions\.length\}/);
  assert.doesNotMatch(source, /Quiz · \{index \+ 1\} \/ \{questions\.length\}/);
});

test("#358: all seven quiz screens use the shared QuizBlock", () => {
  for (const file of [
    "src/components/lesson-player.tsx",
    "src/routes/listen/$id.tsx",
    "src/routes/read/$id.tsx",
    "src/routes/grammar/$id.tsx",
    "src/routes/verbs/$id.tsx",
    "src/routes/placement.tsx",
    "src/components/ciple-set-page.tsx",
  ]) {
    assert.match(read(file), /<QuizBlock/, file);
  }
});

test("#358: placement explains the five bands and labels each band", () => {
  const source = read("src/routes/placement.tsx");
  assert.ok(
    source
      .replace(/\s+/g, " ")
      .includes(
        "Fifteen quick questions in five short bands, about five minutes. Answer what you know — there is no timer.",
      ),
  );
  assert.match(source, /\{band\.level\} · Band \{bandIndex \+ 1\} of \{placementBands\.length\}/);
});
