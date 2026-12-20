import { Link } from "@tanstack/react-router";
import { ArrowLeft, Clock, Flag } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Pt } from "@/components/pt";
import { QuizBlock } from "@/components/quiz-block";
import { Button } from "@/components/ui/button";
import type { CipleSet } from "@/data/ciple";
import { getReading, isLevelComplete } from "@/data/curriculum";
import { TaskBlock } from "@/routes/read/$id";
import { useProgress } from "@/lib/progress-store";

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
            <Pt>{set.practiceLabel}</Pt>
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
  const [phase, setPhase] = useState<"reading" | "bridge" | "writing" | "result">("reading");
  const [readingIndex, setReadingIndex] = useState(0);
  const [writingIndex, setWritingIndex] = useState(0);
  const readingScore = useRef({ correct: 0, total: 0 });
  // Per-task self-check counts, summed for the result (each TaskBlock reports its own).
  const writingScore = useRef<Record<string, { done: number; total: number }>>({});
  // #292: optional per-part timer (DEPLE B1: 30 min reading + 60 min writing); A2 keeps
  // one timer for the whole set. The countdown is computed from an `endsAt` timestamp so
  // locking/unlocking the phone does not lose time.
  const part = set.partMinutes ?? null;
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [left, setLeft] = useState((part ? part.reading : set.minutes) * 60);
  const [status, setStatus] = useState("Optional. It never cuts you off.");
  const announced = useRef(new Set<number>());
  const bridgeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (endsAt === null || held) return;
    const tick = () => setLeft(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [endsAt, held]);

  useEffect(() => {
    if (!started) return;
    if (left === 0) {
      if (!announced.current.has(0)) {
        announced.current.add(0);
        setEndsAt(null);
        setStatus("Time is up. Keep going or finish.");
      }
    } else if (left <= 60) {
      if (!announced.current.has(60)) {
        announced.current.add(60);
        setStatus("1 minute left");
      }
    } else if (left <= 300) {
      if (!announced.current.has(300)) {
        announced.current.add(300);
        setStatus("5 minutes left");
      }
    }
  }, [left, started]);

  useEffect(() => {
    if (phase === "bridge") bridgeRef.current?.focus();
  }, [phase]);

  const readingPiece = getReading(set.readingIds[readingIndex]);
  const taskPiece = getReading(set.taskIds[writingIndex]);

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  const stripLabel = part
    ? phase === "reading"
      ? `Reading · ${part.reading} min`
      : `Writing · ${part.writing} min`
    : `Timer · ${set.minutes} min`;
  const timerButton = !started
    ? "Start timer"
    : left === 0
      ? "Restart timer"
      : paused
        ? "Resume timer"
        : "Pause timer";

  function toggleTimer() {
    if (!started) {
      setStarted(true);
      setPaused(false);
      setEndsAt(Date.now() + left * 1000);
      setStatus("Timer started.");
    } else if (left === 0) {
      const full = (part ? (phase === "reading" ? part.reading : part.writing) : set.minutes) * 60;
      announced.current.clear();
      setLeft(full);
      setPaused(false);
      setEndsAt(Date.now() + full * 1000);
      setStatus("Timer started.");
    } else if (paused) {
      setPaused(false);
      setEndsAt(Date.now() + left * 1000);
      setStatus("Timer resumed.");
    } else {
      setPaused(true);
      setEndsAt(null);
      setStatus("Paused.");
    }
  }

  function finishReading(n: number) {
    readingScore.current.correct += n;
    readingScore.current.total += readingPiece?.quiz.length ?? 0;
    if (readingIndex >= set.readingIds.length - 1) {
      // #292: the reading -> writing change goes through the "Reading done" interstitial.
      // With per-part minutes the timer is held at the writing time until "Start writing".
      if (part) {
        setHeld(true);
        setEndsAt(null);
        setLeft(part.writing * 60);
        announced.current.clear();
      }
      setPhase("bridge");
    } else setReadingIndex((i) => i + 1);
  }

  function startWriting() {
    if (part) {
      setHeld(false);
      announced.current.clear();
      setLeft(part.writing * 60);
      if (started && !paused) setEndsAt(Date.now() + part.writing * 60 * 1000);
      setStatus(`Writing · ${part.writing} min`);
    } else {
      setStatus("Writing.");
    }
    setPhase("writing");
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
            <Pt>{set.practiceLabel}</Pt>
          </p>
          <h1 className="font-display text-xl font-medium">{set.title}</h1>
        </div>
      </div>
      <div className="mb-3 flex h-[94px] items-center justify-between gap-3 rounded-[var(--radius-lg)] bg-surface px-4 shadow-[var(--shadow-border)]">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-accent">{stripLabel}</p>
          <p role="timer" className="mt-1 font-display text-2xl font-medium tabular-nums">
            {mm}:{ss}
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={toggleTimer}>
          <Clock />
          {timerButton}
        </Button>
      </div>
      <p aria-live="polite" className="mb-3 text-sm text-muted">
        {status}
      </p>

      {phase === "bridge" ? (
        <div
          ref={bridgeRef}
          tabIndex={-1}
          className="rounded-[var(--radius-lg)] bg-surface p-4 shadow-[var(--shadow-border)] outline-none"
        >
          <p className="text-xs font-medium uppercase tracking-wider text-accent">
            <Pt>{set.practiceLabel}</Pt>
          </p>
          <p className="mt-2 font-display text-lg leading-relaxed">
            {part
              ? `Next: writing, ${part.writing} min. Time left over from reading does not carry over.`
              : `Next: writing. Your ${set.minutes}-minute timer keeps running.`}
          </p>
          <Button className="mt-4 w-full" onClick={startWriting}>
            Start writing
          </Button>
        </div>
      ) : phase === "reading" && readingPiece ? (
        <article>
          <p className="text-xs font-medium uppercase tracking-wider text-accent">
            Reading · {readingIndex + 1} / {set.readingIds.length} · {readingPiece.source}
          </p>
          <h2 className="mt-2 font-display text-2xl font-medium">
            <Pt>{readingPiece.titlePt}</Pt>
          </h2>
          <div className="mt-3 space-y-2">
            {readingPiece.paragraphs.map((p) => (
              <p key={p.pt} className="font-display text-lg leading-relaxed">
                <Pt>{p.pt}</Pt>
              </p>
            ))}
          </div>
          <div className="mt-6">
            <QuizBlock
              key={readingPiece.id}
              questions={readingPiece.quiz}
              onFinished={finishReading}
            />
          </div>
        </article>
      ) : phase === "writing" && taskPiece?.task ? (
        <div>
          <p className="mb-3 text-xs font-medium uppercase tracking-wider text-accent">
            Writing · {writingIndex + 1} / {set.taskIds.length}
          </p>
          <TaskBlock
            key={taskPiece.id}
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
            <Pt>{set.practiceLabel}</Pt>
          </p>
          <h2 className="mt-2 font-display text-2xl font-medium">Your result</h2>
          <p className="mt-2 text-sm text-muted">
            Reading: {readingScore.current.correct}/{readingScore.current.total} · Writing
            self-check: {writingTotals.done}/{writingTotals.total}
          </p>
          <p className="mt-3 font-medium">
            The weaker part is {weaker} — revisit it on <Pt>Uma página</Pt>.
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <Button asChild>
              <Link to="/practice">
                <Pt>Uma página</Pt> on Practice
              </Link>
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
