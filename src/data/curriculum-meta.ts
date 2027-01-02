import type {
  CefrLevel,
  LessonMetadata,
  RadioBulletinMetadata,
  ReadingPieceMetadata,
  ServiceSceneMetadata,
  SocialSceneMetadata,
  TravelSceneMetadata,
} from "./types";
import {
  cefrRank,
  grammarDrills,
  lessons,
  levels,
  readingPieces,
  radioBulletins,
  serviceScenes,
  socialScenes,
  travelPhrases,
  travelScenes,
} from "./curriculum-meta-data";
import type { SavedWord } from "@/lib/progress-store";
import { isDue, type SrsCard } from "@/lib/srs";

export * from "./curriculum-meta-data";

const decoder = new TextDecoder();

function decodeCardId(encoded: string): string {
  const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
  return decoder.decode(bytes);
}

export function getLesson(id: string): LessonMetadata | undefined {
  return lessons.find((lesson) => lesson.id === id);
}

export function getBulletin(id: string): RadioBulletinMetadata | undefined {
  return radioBulletins.find((bulletin) => bulletin.id === id);
}

export function getReading(id: string): ReadingPieceMetadata | undefined {
  return readingPieces.find((piece) => piece.id === id);
}

export function getScriptedScene(
  id: string,
): {
  scene: TravelSceneMetadata | SocialSceneMetadata | ServiceSceneMetadata;
  kind: "travel" | "social" | "service";
} | undefined {
  const travel = travelScenes.find((scene) => scene.id === id);
  if (travel) return { scene: travel, kind: "travel" };
  const social = socialScenes.find((scene) => scene.id === id);
  if (social) return { scene: social, kind: "social" };
  const service = serviceScenes.find((scene) => scene.id === id);
  if (service) return { scene: service, kind: "service" };
  return undefined;
}

export function firstIncompleteOf<T extends { id: string; level: CefrLevel }>(
  items: T[],
  completedIds: Set<string>,
  prefer?: CefrLevel,
): T {
  if (prefer) {
    const inLevel = items.find((item) => item.level === prefer && !completedIds.has(item.id));
    if (inLevel) return inLevel;
  }
  return items.find((item) => !completedIds.has(item.id)) ?? items[items.length - 1]!;
}

export function firstIncomplete(completedIds: Set<string>, floor: CefrLevel = "A1"): LessonMetadata {
  const min = cefrRank[floor];
  const pool = lessons.filter((lesson) => cefrRank[lesson.level] >= min);
  return pool.find((lesson) => !completedIds.has(lesson.id)) ?? pool[pool.length - 1] ?? lessons[lessons.length - 1]!;
}

export function estimatedLevel(completedIds: Set<string>): CefrLevel {
  const found = [...levels].reverse().find((level) => {
    const inLevel = lessons.filter((lesson) => lesson.level === level.id);
    const done = inLevel.filter((lesson) => completedIds.has(lesson.id)).length;
    return done >= Math.ceil(inLevel.length * 0.5);
  });
  return found?.id ?? "A1";
}

export function workingLevel(completedIds: Set<string>, floor: CefrLevel = "A1"): CefrLevel {
  if (completedIds.size === 0) return floor;
  const estimated = estimatedLevel(completedIds);
  return cefrRank[estimated] >= cefrRank[floor] ? estimated : floor;
}

export function isLevelComplete(
  completed: Set<string> | Record<string, unknown>,
  level: CefrLevel,
): boolean {
  const has =
    completed instanceof Set
      ? (id: string) => completed.has(id)
      : (id: string) => Boolean((completed as Record<string, unknown>)[id]);
  const inLevel = lessons.filter((lesson) => lesson.level === level);
  return inLevel.length > 0 && inLevel.every((lesson) => has(lesson.id));
}

export const progressAreas = [
  { key: "lessons", label: "Lessons", items: lessons },
  { key: "grammar", label: "Gramática", items: grammarDrills },
  { key: "radio", label: "Rádio", items: radioBulletins },
  { key: "reading", label: "Uma página", items: readingPieces },
] as const;

export type ProgressAreaKey = (typeof progressAreas)[number]["key"];

export type LevelProgress = {
  level: CefrLevel;
  areas: Record<ProgressAreaKey, { done: number; total: number }>;
};

export function progressByLevel(
  completed: Set<string> | Record<string, unknown>,
): LevelProgress[] {
  const has =
    completed instanceof Set
      ? (id: string) => completed.has(id)
      : (id: string) => Boolean((completed as Record<string, unknown>)[id]);
  return levels.map((level) => ({
    level: level.id,
    areas: Object.fromEntries(
      progressAreas.map((area) => {
        const inLevel = area.items.filter((item) => item.level === level.id);
        return [
          area.key,
          { done: inLevel.filter((item) => has(item.id)).length, total: inLevel.length },
        ];
      }),
    ) as LevelProgress["areas"],
  }));
}

export function dueVocabCount(
  completedIds: string[],
  cards: Record<string, SrsCard>,
  today: string,
  level?: CefrLevel,
  savedWords: Record<string, SavedWord> = {},
): number {
  const done = new Set(completedIds);
  const count = (id: string, itemLevel: CefrLevel) =>
    (!level || itemLevel === level) && isDue(cards[id], today) ? 1 : 0;
  let total = 0;
  for (const lesson of lessons) {
    if (!done.has(lesson.id)) continue;
    for (const encoded of lesson.vocabIds) total += count(decodeCardId(encoded), lesson.level);
  }
  for (const phrase of travelPhrases) {
    if (cards[phrase.id]) total += count(phrase.id, phrase.level);
  }
  for (const [id, word] of Object.entries(savedWords)) {
    if (cards[id]) total += count(id, word.level);
  }
  for (const drill of grammarDrills) {
    if (!done.has(drill.id)) continue;
    for (const encoded of drill.srsIds) total += count(decodeCardId(encoded), drill.level);
  }
  return total;
}
