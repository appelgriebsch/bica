/** #334: Practice screen regrouped by modality — Listen (Rádio + Ditado), Read
 * (Uma página), Speak (Conversas + Travel/Social/Service Scenes), Review
 * (Palavras + Gramática + Verbos), with the CIPLE A2 / DEPLE B1 / DEPLE C1 exam
 * sets in their own section after the four. Source-level guard: section order,
 * group membership, preserved GLOSSARY feature labels, visible progress counts,
 * and the GLOSSARY.md Practice term. Run with `bun run test`. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const practice = readFileSync(join(root, "src/routes/practice.tsx"), "utf8");
const glossary = readFileSync(join(root, "GLOSSARY.md"), "utf8");

/** The source slice of one labelled section, from its aria-label to the next. */
function section(label) {
  const start = practice.indexOf(`aria-label="${label}"`);
  assert.notEqual(start, -1, `section aria-label="${label}" missing`);
  const next = practice.indexOf('aria-label="', start + 1);
  const end = next === -1 ? practice.length : next;
  return { start, text: practice.slice(start, end) };
}

const SECTIONS = [
  ["Listen", "Headphones"],
  ["Read", "BookOpen"],
  ["Speak", "MessageCircle"],
  ["Review", "RotateCcw"],
  ["CIPLE A2 / DEPLE B1 / DEPLE C1 practice", "GraduationCap"],
];

test("#334: five labelled sections exist, in order Listen → Read → Speak → Review → exam practice", () => {
  const positions = SECTIONS.map(([label]) => section(label).start);
  for (let i = 1; i < positions.length; i++) {
    assert.ok(
      positions[i - 1] < positions[i],
      `section ${SECTIONS[i][0]} must come after ${SECTIONS[i - 1][0]}`,
    );
  }
});

test("#334: each section header is an h2 with its lucide icon", () => {
  for (const [label, icon] of SECTIONS) {
    const { text } = section(label);
    assert.match(
      text,
      new RegExp(`<h2[^>]*>\\s*<${icon}[\\s/>]`),
      `${label}: h2 header with ${icon} icon missing`,
    );
  }
});

test("#334: Listen holds the Rádio card, the Ditado mention and the Bulletins list", () => {
  const { text } = section("Listen");
  assert.ok(text.includes('to="/listen/$id"'), "Rádio card link missing from Listen");
  assert.match(text, /Ditado/, "Ditado not mentioned in Listen");
  assert.ok(text.includes(">Bulletins<"), "Bulletins list missing from Listen");
  assert.ok(text.includes("radioBulletins.map"), "bulletin list not rendered in Listen");
  assert.ok(!text.includes('to="/read/$id"'), "Read card leaked into Listen");
});

test("#334: Read holds the Uma página card and the Pages list", () => {
  const { text } = section("Read");
  assert.ok(text.includes('to="/read/$id"'), "Uma página card link missing from Read");
  assert.ok(text.includes(">Pages<"), "Pages list missing from Read");
  assert.ok(text.includes("readingPieces.map"), "page list not rendered in Read");
  assert.ok(/p\.kind === "task"/.test(text) && /escrita/.test(text), "escrita pill lost");
  assert.ok(!text.includes('to="/speak"'), "Conversas card leaked into Read");
});

test("#334: Speak holds Conversas and all three Scene types", () => {
  const { text } = section("Speak");
  assert.ok(text.includes('to="/speak"'), "Conversas card link missing from Speak");
  assert.ok(
    text.includes('<OnlineOnly feature="conversas" placement="corner" onAccent>'),
    "Conversas OnlineOnly wrapper changed",
  );
  for (const marker of [
    ">Cenas de viagem<",
    ">Cenas sociais<",
    ">Cenas de serviço<",
    "travelScenes.map",
    "socialScenes.map",
    "serviceScenes.map",
  ]) {
    assert.ok(text.includes(marker), `${marker} missing from Speak`);
  }
  assert.ok(!text.includes('to="/grammar"'), "Gramática card leaked into Speak");
});

test("#334: Review holds Palavras, Gramática and Verbos with their level lists", () => {
  const { text } = section("Review");
  for (const marker of [
    'to="/review"',
    'to="/grammar"',
    'to="/verbs"',
    ">Grammar by level<",
    ">Verbs by level<",
    "grammarDrills.filter",
    "verbDesks.filter",
  ]) {
    assert.ok(text.includes(marker), `${marker} missing from Review`);
  }
  assert.ok(!text.includes('to="/ciple"'), "exam card leaked into Review");
});

test("#334: the exam section holds CIPLE A2, DEPLE B1 and DEPLE C1 cards after Review", () => {
  const { start, text } = section("CIPLE A2 / DEPLE B1 / DEPLE C1 practice");
  assert.ok(start > section("Review").start, "exam section must come after Review");
  assert.ok(text.includes('to="/ciple"'), "CIPLE A2 card link missing");
  assert.ok(text.includes('to="/ciple/b1"'), "DEPLE B1 card link missing");
  assert.ok(text.includes('to="/ciple/c1"'), "DEPLE C1 card link missing");
  assert.ok(text.includes("locked until B1"), "DEPLE B1 lock label lost");
  assert.ok(text.includes("locked until C1"), "DEPLE C1 lock label lost");
  assert.ok(
    text.includes("Reading 30 min, writing 60 min, practice — not the official exam."),
    "DEPLE B1 30+60 copy lost",
  );
  assert.ok(
    text.includes("Reading 40 min, writing 90 min, practice — not the official exam."),
    "DEPLE C1 40+90 copy lost",
  );
});

test("#334: GLOSSARY feature names stay as item labels", () => {
  for (const label of ["Rádio", "Uma página", "Gramática", "Verbos", "Conversas", "Palavras"]) {
    assert.ok(practice.includes(label), `feature label ${label} lost`);
  }
});

test("#334: progress counts stay visible per item", () => {
  for (const marker of [
    '{ready === "ok" ? radioDone : "–"}/{radioBulletins.length}',
    '{ready === "ok" ? readDone : "–"}/{readingPieces.length}',
    '{ready === "ok" ? gramDone : "–"}/{grammarDrills.length}',
    '{ready === "ok" ? verbDone : "–"}/{verbDesks.length}',
    "dueCount > 0",
  ]) {
    assert.ok(practice.includes(marker), `progress count ${marker} lost`);
  }
});

test("#334: GLOSSARY.md Practice term describes the four modality groups", () => {
  const term = glossary.split("## Practice\n")[1]?.split("\n## ")[0] ?? "";
  assert.ok(term.length > 0, "GLOSSARY.md Practice term missing");
  for (const word of ["Listen", "Read", "Speak", "Review"]) {
    assert.ok(term.includes(word), `Practice term does not mention ${word}`);
  }
  assert.ok(term.includes("#334"), "Practice term does not reference #334");
});
