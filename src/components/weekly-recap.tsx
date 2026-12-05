import { Minus, Plus } from "lucide-react";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useProgress } from "@/lib/progress-store";
import { todayKey } from "@/lib/utils";
import { WEEK_DAYS, weeklyRecap } from "@/lib/weekly-recap";

/**
 * #280 (ADR 0043): You's "This week" recap — finished Lessons, Palavras reviews
 * and Streak over the last 7 days, plus an optional personal sessions goal.
 * The counts are derived from stored progress at render time; the goal is the
 * only new stored field, device-only. No leaderboards, no other learners (#89).
 */
export function WeeklyRecap({ status }: { status: "loading" | "failed" | "ok" }) {
  const completed = useProgress((s) => s.completed);
  const cards = useProgress((s) => s.cards);
  const streak = useProgress((s) => s.streak);
  const weeklyGoal = useProgress((s) => s.weeklyGoal);
  const setWeeklyGoal = useProgress((s) => s.setWeeklyGoal);
  const recap = useMemo(() => weeklyRecap(completed, cards, todayKey()), [completed, cards]);
  const loading = status !== "ok";
  const goal = weeklyGoal ?? 0;
  const goalPct = goal > 0 ? Math.min(100, (recap.sessionDays / goal) * 100) : 0;

  const stat = (label: string, value: number | string) => (
    <div className="rounded-[var(--radius-lg)] bg-surface p-3 shadow-[var(--shadow-border)]">
      <p className="text-xs text-muted">{label}</p>
      <p className="font-display text-2xl tabular-nums">{loading ? "–" : value}</p>
    </div>
  );

  return (
    <section
      aria-labelledby="weekly-recap-heading"
      aria-busy={loading || undefined}
      className="paper-card rounded-[var(--radius-lg)] p-4"
    >
      <h2 id="weekly-recap-heading" className="font-display text-xl font-medium">
        This week
      </h2>
      <p className="mt-1 text-sm text-muted">
        The last {WEEK_DAYS} days on this device, from what is stored here. Just you — no leagues,
        no other learners.
      </p>

      <div className="mt-4 grid grid-cols-3 gap-2">
        {stat("Lessons finished", recap.lessons)}
        {stat("Palabras reviews", recap.reviews)}
        {stat("Streak", `${streak}d`)}
      </div>

      <div className="mt-4 rounded-[var(--radius-lg)] bg-surface p-3 shadow-[var(--shadow-border)]">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium">Personal goal</p>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Fewer sessions per week"
              disabled={loading || goal <= 0}
              onClick={() => setWeeklyGoal(goal - 1)}
            >
              <Minus aria-hidden />
            </Button>
            <p className="w-24 text-center text-sm tabular-nums">
              {goal > 0 ? `${goal} session${goal === 1 ? "" : "s"} / week` : "No goal"}
            </p>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="More sessions per week"
              disabled={loading || goal >= WEEK_DAYS}
              onClick={() => setWeeklyGoal(goal + 1)}
            >
              <Plus aria-hidden />
            </Button>
          </div>
        </div>
        {goal > 0 && (
          <div className="mt-2">
            <Progress
              value={goalPct}
              label={`Sessions this week: ${recap.sessionDays} of ${goal}`}
            />
            <p className="mt-1 text-xs text-subtle">
              {loading
                ? "Counts appear once your saved progress can be read."
                : `${recap.sessionDays} of ${goal} session${goal === 1 ? "" : "s"} this week.`}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
