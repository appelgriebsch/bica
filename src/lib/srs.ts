import { todayKey } from "@/lib/utils";

export type SrsCard = {
  interval: number;
  ease: number;
  due: string;
  reps: number;
  lapses: number;
  /** #280 (ADR 0043): day key of the last grade, feeds the weekly recap. Absent on cards graded before #280. */
  lastGraded?: string;
};

/** #254: three grades — again, hard, knew. */
export type Grade = "again" | "hard" | "knew";

/** First know → tomorrow; then 3, 7, 14, 30 days — and past a month: 90, 180, 365. */
const STEPS = [1, 3, 7, 14, 30, 90, 180, 365] as const;
const MAX_INTERVAL = STEPS[STEPS.length - 1]!;

export const REVIEW_SESSION_CAP = 12;

export function addDays(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y!, (m ?? 1) - 1, d ?? 1);
  dt.setDate(dt.getDate() + days);
  return todayKey(dt);
}

export function isDue(card: SrsCard | undefined, today: string): boolean {
  return !card || card.due <= today;
}

export function gradeCard(card: SrsCard | undefined, grade: Grade, today: string): SrsCard {
  const cur = card ?? {
    interval: 0,
    ease: 0,
    due: today,
    reps: 0,
    lapses: 0,
  };
  if (grade === "again") {
    return {
      interval: 0,
      ease: 0,
      due: today,
      reps: cur.reps,
      lapses: cur.lapses + 1,
      lastGraded: today,
    };
  }
  if (grade === "hard") {
    // #254: hard keeps the ease but grows the interval only mildly (×1.2).
    // #383: guarantee monotonic growth — ×1.2 alone rounds back to the same
    // value at intervals 0, 1, 2, trapping the card at daily reviews forever.
    const grown = Math.round((cur.interval || 1) * 1.2);
    const interval = Math.min(MAX_INTERVAL, Math.max(cur.interval + 1, grown, 1));
    return {
      interval,
      ease: cur.ease,
      due: addDays(today, interval),
      reps: cur.reps + 1,
      lapses: cur.lapses,
      lastGraded: today,
    };
  }
  const ease = Math.min(cur.ease + 1, STEPS.length);
  const interval = STEPS[ease - 1] ?? 1;
  return {
    interval,
    ease,
    due: addDays(today, interval),
    reps: cur.reps + 1,
    lapses: cur.lapses,
    lastGraded: today,
  };
}
