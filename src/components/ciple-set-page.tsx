import { Link } from "@tanstack/react-router";
import { ArrowLeft, Clock, Flag } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { QuizBlock } from "@/components/quiz-block";
import { Button } from "@/components/ui/button";
import type { CipleSet } from "@/data/ciple";
import { getReading, isLevelComplete } from "@/data/curriculum";
import { TaskBlock } from "@/routes/read/$id";
import { useProgress } from "@/lib/progress-store";
import { cn } from "@/lib/utils";

/** #226: the CIPLE A2 practice set — unlocks after Level A2, optional timer,
 * reading then writing; the result names the weaker part. #279 (ADR 0046) reuses
 * this page for the DEPLE B1 set. Offline, labelled as practice, not an official
 * exam. */
export function CipleSetPage({ set }: { set: CipleSet }) {
  const completed = useProgress((s) => s.completed);
  const unlocked = isLevelComplete(completed, set.level);

  if (!unlocked) {
    return (
      <AppShell>
        <div className="mb-4 flex items-center gap-3">
          <Button asChild variant="ghost" size="icon" aria-label="Back">
            <Link to="/practice">
              <ArrowLeft />
            </Link>
          </Button>
          <h1 className="font-display text-xl font-medium">{set.title}</h1>
        </div>
        <div className="rounded-[var(--radius-lg)] bg-surface p-4 shadow-[var(--shadow-border)]">
          <p className="text-xs font-medium uppercase tracking-wider text-accent">
            {set.practiceLabel}
          </p>
          <p className="mt-2 font-display text-lg">Locked until Level {set.level} is complete.</p>
          <p className="mt-1 text-sm text-muted">
            Finish the {set.level} path first — the set reuses its texts and tasks.
          </p>
          <Button asChild className="mt-4 w-full">
            <Link to="/path">Go to the path</Link>
          </Button>
          <Button asChild variant="outline" className="mt-2 w-full">
            <Link to={set.listeningRoute}>Listening practice set</Link>
          </Button>
        </div>
      </AppShell>
    );
  }
  return <SetRunner key={set.id} set={set} />;
}

function SetRunner({ set }: { set: CipleSet }) {
  const [phase, setPhase] = useState<"reading" | "writing" | "result">("reading");
  const [readingIndex, setReadingIndex] = useState(0);
  const [writingIndex, setWritingIndex] = useState(0);
  const readingScore = useRef({ correct: 0, total: 0 });
  // Per-task self-check counts, summed for the result (each TaskBlock reports its own).
  const writingScore = useRef<Record<string, { done: number; total: number }>>({});
  const [timing, setTiming] = useState(false);
  const [left, setLeft] = useState(set.minutes * 60);

  useEffect(() => {
    if (!timing) return;
    const t = setInterval(() => setLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [timing]);

  const readingPiece = getReading(set.readingIds[readingIndex]);
  const taskPiece = getReading(set.taskIds[writingIndex]);

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");

  function finishReading(n: number) {
    readingScore.current.correct += n;
    readingScore.current.total += readingPiece?.quiz.length ?? 0;
    if (readingIndex >= set.readingIds.length - 1) setPhase("writing");
    else setReadingIndex((i) => i + 1);
  }

  const readingPct =
    readingScore.current.total > 0 ? readingScore.current.correct / readingScore.current.total : 0;
  const writingTotals = Object.values(writingScore.current).reduce(
    (acc, t) => ({ done: acc.done + t.done, total: acc.total + t.total }),
    { done: 0, total: 0 },
  );
  const writingPct = writingTotals.total > 0 ? writingTotals.done / writingTotals.total : 0;
  const weaker = readingPct <= writingPct ? "reading" : "writing";

  return (
    <AppShell>
      <div className="mb-4 flex items-center gap-3">
        <Button asChild variant="ghost" size="icon" aria-label="Back">
          <Link to="/practice">
            <ArrowLeft />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wider text-accent">
            {set.practiceLabel}
          </p>
          <h1 className="truncate font-display text-xl font-medium">{set.title}</h1>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-pressed={timing || undefined}
          className={cn(timing && "bg-soft text-accent")}
          onClick={() => setTiming((v) => !v)}
        >
          <Clock />
          {timing ? `${mm}:${ss}` : `${set.minutes} min timer`}
        </Button>
      </div>
      {timing && left === 0 && (
        <p className="mb-3 text-sm text-danger">Time is up — finish when you're ready.</p>
      )}

      {phase === "reading" && readingPiece ? (
        <article>
          <p className="text-xs font-medium uppercase tracking-wider text-accent">
            Reading · {readingIndex + 1} / {set.readingIds.length} · {readingPiece.source}
          </p>
          <h2 className="mt-2 font-display text-2xl font-medium">{readingPiece.titlePt}</h2>
          <div className="mt-3 space-y-2">
            {readingPiece.paragraphs.map((p) => (
              <p key={p.pt} className="font-display text-lg leading-relaxed">
                {p.pt}
              </p>
            ))}
          </div>
          <div className="mt-6">
            <QuizBlock questions={readingPiece.quiz} onFinished={finishReading} />
          </div>
        </article>
      ) : phase === "writing" && taskPiece?.task ? (
        <div>
          <p className="mb-3 text-xs font-medium uppercase tracking-wider text-accent">
            Writing · {writingIndex + 1} / {set.taskIds.length}
          </p>
          <TaskBlock
            task={taskPiece.task}
            onCheckedChange={(done, total) => {
              writingScore.current[taskPiece.id] = { done, total };
            }}
          />
          <Button
            className="mt-4 w-full"
            onClick={() => {
              if (writingIndex >= set.taskIds.length - 1) setPhase("result");
              else setWritingIndex((i) => i + 1);
            }}
          >
            {writingIndex === set.taskIds.length - 1 ? (
              <>
                <Flag /> Finish the set
              </>
            ) : (
              "Next task"
            )}
          </Button>
        </div>
      ) : (
        <div className="rounded-[var(--radius-lg)] bg-surface p-4 shadow-[var(--shadow-border)]">
          <p className="text-xs font-medium uppercase tracking-wider text-accent">
            {set.practiceLabel}
          </p>
          <h2 className="mt-2 font-display text-2xl font-medium">Your result</h2>
          <p className="mt-2 text-sm text-muted">
            Reading: {readingScore.current.correct}/{readingScore.current.total} · Writing
            self-check: {writingTotals.done}/{writingTotals.total}
          </p>
          <p className="mt-3 font-medium">
            The weaker part is {weaker} — revisit it on Uma página.
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <Button asChild>
              <Link to="/practice">Uma página on Practice</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/read/$id" params={{ id: set.readingIds[0] }}>
                Re-read the first text
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to={set.listeningRoute}>Listening practice set</Link>
            </Button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
