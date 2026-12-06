import { addDays } from "@/lib/srs";
import { asDayKey } from "@/lib/utils";

/** #280 (ADR 0043): the recap window — the last 7 days including today. */
export const WEEK_DAYS = 7;

/** First day key of the 7-day window ending on `today` (inclusive). */
export function weekStartKey(today: string): string {
  return addDays(today, -(WEEK_DAYS - 1));
}

export type WeeklyRecap = {
  /** First and last day key of the window, inclusive. */
  start: string;
  end: string;
  /** Lessons finished inside the window (from `completed[].completedAt`). */
  lessons: number;
  /** Palavras cards graded inside the window (from `cards[].lastGraded`). */
  reviews: number;
  /** Distinct days with any lesson or review inside the window — the goal's "sessions". */
  sessionDays: number;
};

/**
 * Derive You's weekly recap at render time from stored progress only — nothing
 * new is stored for the recap itself (#280, ADR 0043). `today` is a day key.
 */
export function weeklyRecap(
  completed: Record<string, { completedAt: string }>,
  cards: Record<string, { lastGraded?: string }>,
  today: string,
): WeeklyRecap {
  const start = weekStartKey(today);
  const days = new Set<string>();
  let lessons = 0;
  for (const row of Object.values(completed)) {
    const day = asDayKey(row.completedAt);
    if (day && day >= start && day <= today) {
      lessons += 1;
      days.add(day);
    }
  }
  let reviews = 0;
  for (const card of Object.values(cards)) {
    const day = card.lastGraded;
    if (day && day >= start && day <= today) {
      reviews += 1;
      days.add(day);
    }
  }
  return { start, end: today, lessons, reviews, sessionDays: days.size };
}
