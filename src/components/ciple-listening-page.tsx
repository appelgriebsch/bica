import { Link } from "@tanstack/react-router";
import { ArrowLeft, Ear, Play, Square } from "lucide-react";
import { useRef, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Pt } from "@/components/pt";
import { NO_VOICE_NOTE } from "@/components/pt-voice-notice";
import { Button } from "@/components/ui/button";
import type { CipleListeningSet } from "@/data/ciple-listening";
import { isLevelComplete } from "@/data/curriculum";
import { LISTEN_NATURAL_RATE, speakPt, stopSpeaking, usePtVoiceStatus } from "@/lib/tts";
import { useProgress } from "@/lib/progress-store";
import { cn } from "@/lib/utils";

/** #256: the CIPLE A2 listening practice set — at least 6 announcements and
 * short dialogues, each played twice on the device pt-PT voice; without a
 * voice it becomes a reading set and says so (D2). #279 (ADR 0046) reuses this
 * page for the DEPLE B1 set. Labelled as practice. */
export function CipleListeningPage({ set }: { set: CipleListeningSet }) {
  const completed = useProgress((s) => s.completed);
  if (!isLevelComplete(completed, set.level)) {
    return (
      <AppShell>
        <div className="mb-4 flex items-center gap-3">
          <Button asChild variant="ghost" size="icon" aria-label="Back">
            <Link to={set.backRoute}>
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
          <Button asChild className="mt-4 w-full">
            <Link to="/path">Go to the path</Link>
          </Button>
        </div>
      </AppShell>
    );
  }
  return <ListeningRunner key={set.id} set={set} />;
}

function ListeningRunner({ set }: { set: CipleListeningSet }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const playingRef = useRef(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const noVoice = usePtVoiceStatus() === "none";
  const item = set.items[index];
  const done = index >= set.items.length;

  async function playTwice() {
    if (playing) {
      stopSpeaking();
      playingRef.current = false;
      setPlaying(false);
      return;
    }
    playingRef.current = true;
    setPlaying(true);
    // #256: CIPLE/DIPLE listening allows a second pass — play the item twice.
    await speakPt(item.text, LISTEN_NATURAL_RATE);
    if (playingRef.current) await speakPt(item.text, LISTEN_NATURAL_RATE);
    playingRef.current = false;
    setPlaying(false);
  }

  function pick(i: number) {
    if (picked !== null) return;
    setPicked(i);
    if (i === item.question.answer) setCorrect((c) => c + 1);
  }

  function next() {
    if (picked === null) return;
    setIndex((n) => n + 1);
    setPicked(null);
  }

  return (
    <AppShell>
      <div className="mb-4 flex items-center gap-3">
        <Button asChild variant="ghost" size="icon" aria-label="Back">
          <Link to={set.backRoute}>
            <ArrowLeft />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wider text-accent">
            <Pt>{set.practiceLabel}</Pt>
          </p>
          <h1 className="truncate font-display text-xl font-medium">{set.title}</h1>
        </div>
        <p className="text-xs tabular-nums text-subtle">
          {Math.min(index + 1, set.items.length)} / {set.items.length}
        </p>
      </div>

      {noVoice && (
        <p className="mb-3 rounded-[var(--radius-md)] bg-soft px-3 py-2.5 text-sm text-fg">
          {NO_VOICE_NOTE} Reading set instead — the texts and questions stay below.
        </p>
      )}

      {done ? (
        <div className="rounded-[var(--radius-lg)] bg-surface p-4 shadow-[var(--shadow-border)]">
          <p className="text-xs font-medium uppercase tracking-wider text-accent">
            <Pt>{set.practiceLabel}</Pt>
          </p>
          <h2 className="mt-2 font-display text-2xl font-medium">Your result</h2>
          <p className="mt-2 text-sm text-muted">
            {correct} / {set.items.length} — revisit <Pt>Rádio</Pt> for more listening.
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <Button asChild>
              <Link to="/practice">
                <Pt>Rádio</Pt> on Practice
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to={set.backRoute}>Back to the practice set</Link>
            </Button>
          </div>
        </div>
      ) : (
        <article>
          <p className="text-xs font-medium uppercase tracking-wider text-accent">
            {item.kind === "announcement" ? "Announcement" : "Dialogue"} · <Pt>{item.titlePt}</Pt>
          </p>
          <h2 className="mt-2 font-display text-2xl font-medium">{item.title}</h2>

          {!noVoice && (
            <div className="mt-5">
              <Button
                type="button"
                variant="outline"
                aria-label={playing ? "Stop" : "Play the item twice"}
                aria-pressed={playing || undefined}
                className={cn("[&_svg]:size-5", playing && "bg-soft text-accent")}
                onClick={() => void playTwice()}
              >
                {playing ? <Square className="fill-current" /> : <Play />}
                {playing ? "Stop" : "Play twice"}
                <Ear className="size-4 text-muted" aria-hidden />
              </Button>
            </div>
          )}

          <div className="mt-5 rounded-[var(--radius-lg)] bg-surface p-4 shadow-[var(--shadow-border)]">
            <p className="font-display text-lg leading-relaxed">
              <Pt>{item.text}</Pt>
            </p>
            <p className="mt-3 text-sm text-muted">{item.translation}</p>
          </div>

          <div className="mt-6">
            <h3 className="font-display text-lg font-medium">{item.question.prompt}</h3>
            <ul className="mt-3 space-y-2">
              {item.question.options.map((opt, i) => {
                const isAnswer = i === item.question.answer;
                return (
                  <li key={opt}>
                    <button
                      type="button"
                      onClick={() => pick(i)}
                      className={cn(
                        "flex min-h-12 w-full items-center rounded-[var(--radius-md)] px-4 py-3 text-left text-sm font-medium shadow-[var(--shadow-border)]",
                        picked === null && "bg-surface hover:bg-surface-2",
                        picked !== null && isAnswer && "bg-success text-success-fg",
                        picked !== null && picked === i && !isAnswer && "bg-danger text-danger-fg",
                        picked !== null && picked !== i && !isAnswer && "bg-surface text-muted",
                      )}
                    >
                      {opt}
                    </button>
                  </li>
                );
              })}
            </ul>
            {picked !== null && (
              <div className="mt-4">
                <p
                  className={cn(
                    "text-sm font-medium",
                    picked === item.question.answer ? "text-success" : "text-danger",
                  )}
                >
                  {picked === item.question.answer ? "That's it." : "Not quite."}
                </p>
                <p className="mt-1 text-sm text-muted">
                  <Pt>{item.question.explain}</Pt>
                </p>
                <Button className="mt-4 w-full" onClick={next}>
                  {index === set.items.length - 1 ? "See results" : "Next item"}
                </Button>
              </div>
            )}
          </div>
        </article>
      )}
    </AppShell>
  );
}
