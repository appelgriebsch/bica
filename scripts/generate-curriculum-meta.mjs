import { Buffer } from "node:buffer";
import { writeFileSync } from "node:fs";
import * as C from "../src/data/curriculum.ts";
import { normalizePt } from "../src/lib/utils.ts";

const pick = (item, keys) =>
  Object.fromEntries(keys.filter((key) => item[key] !== undefined).map((key) => [key, item[key]]));
const encodeCardId = (id) => Buffer.from(id, "utf8").toString("base64");

const lessonKeys = ["id", "level", "unitId", "unit", "order", "minutes", "title", "titlePt", "skill", "summary", "goals", "image"];
const radioKeys = ["id", "level", "minutes", "station", "title", "titlePt", "kicker", "image"];
const readingKeys = ["id", "level", "minutes", "kind", "source", "title", "titlePt", "image"];
const grammarKeys = ["id", "level", "minutes", "title", "titlePt", "focus"];
const scenarioKeys = ["id", "level", "minutes", "title", "titlePt", "topic", "register", "image"];
const sceneKeys = ["id", "situation", "level", "minutes", "title", "titlePt", "image", "lessonId", "scenarioId"];

const data = {
  cefrRank: C.cefrRank,
  levels: C.levels,
  units: C.units,
  lessons: C.lessons.map((lesson) => ({
    ...pick(lesson, lessonKeys),
    vocabIds: [...new Set(lesson.sections
      .filter((section) => section.type === "vocab")
      .flatMap((section) => section.items.map((item) => `${lesson.id}:${normalizePt(item.pt)}`)))].map(encodeCardId),
  })),
  radioBulletins: C.radioBulletins.map((item) => pick(item, radioKeys)),
  readingPieces: C.readingPieces.map((item) => pick(item, readingKeys)),
  grammarDrills: C.grammarDrills.map((drill) => ({
    ...pick(drill, grammarKeys),
    srsIds: (drill.srsItems ?? []).map((item) => encodeCardId(C.grammarSrsCardId(drill.id, item.answer))),
  })),
  verbDesks: C.verbDesks.map((item) => pick(item, grammarKeys)),
  speakScenarios: C.speakScenarios.map((item) => pick(item, scenarioKeys)),
  travelScenes: C.travelScenes.map((item) => pick(item, sceneKeys)),
  socialScenes: C.socialScenes.map((item) => pick(item, sceneKeys)),
  serviceScenes: C.serviceScenes.map((item) => pick(item, sceneKeys)),
  travelPhrases: C.travelPhrases.map((item) => pick(item, ["id", "level"])),
};

const types = [
  "CefrLevel",
  "GrammarDrillMetadata",
  "LessonMetadata",
  "LevelMetadata",
  "RadioBulletinMetadata",
  "ReadingPieceMetadata",
  "ServiceSceneMetadata",
  "SocialSceneMetadata",
  "SpeakScenarioMetadata",
  "TravelPhraseMetadata",
  "TravelSceneMetadata",
  "Unit",
  "VerbDeskMetadata",
];

const declarations = [
  ["cefrRank", "Record<CefrLevel, number>"],
  ["levels", "LevelMetadata[]"],
  ["units", "Unit[]"],
  ["lessons", "LessonMetadata[]"],
  ["radioBulletins", "RadioBulletinMetadata[]"],
  ["readingPieces", "ReadingPieceMetadata[]"],
  ["grammarDrills", "GrammarDrillMetadata[]"],
  ["verbDesks", "VerbDeskMetadata[]"],
  ["speakScenarios", "SpeakScenarioMetadata[]"],
  ["travelScenes", "TravelSceneMetadata[]"],
  ["socialScenes", "SocialSceneMetadata[]"],
  ["serviceScenes", "ServiceSceneMetadata[]"],
  ["travelPhrases", "TravelPhraseMetadata[]"],
];

const output = `import type {\n${types.map((name) => `  ${name},`).join("\n")}\n} from "./types";\n\n${declarations.map(([name, type]) => `export const ${name}: ${type} = ${JSON.stringify(data[name], null, 2)};`).join("\n\n")}\n`;

writeFileSync(new URL("../src/data/curriculum-meta-data.ts", import.meta.url), output);
console.log(`Wrote ${declarations.length} metadata collections.`);
