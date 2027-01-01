import { Link } from "@tanstack/react-router";
import { Ear, Play, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { DetailHeader, DetailScreen } from "@/components/detail-header";
import { Pt } from "@/components/pt";
import { NO_VOICE_NOTE, PLAYBACK_ERROR_NOTE } from "@/components/pt-voice-notice";
import { Button } from "@/components/ui/button";
import type { CipleListeningSet } from "@/data/ciple-listening";
import { isLevelComplete } from "@/data/curriculum";
import { announce, useOnline } from "@/lib/online";
import { LISTEN_NATURAL_RATE, speakPt, stopSpeaking, usePtVoiceStatus } from "@/lib/tts";
import { useProgress } from "@/lib/progress-store";
import { cn } from "@/lib/utils";

/** #256: the CIPLE A2 listening practice set — at least 6 announcements and
 * short dialogues, each played twice on the selected voice (device pt-PT, or
 * Online voice while online, #425); without an available voice it becomes a
 * reading set and says so (D2). #279 (ADR 0046) reuses this
 * page for the DEPLE B1 set. Labelled as practice. */
export function CipleListeningPage({ set }: { set: CipleListeningSet }) {
  const completed = useProgress((s) => s.completed);
  if (!isLevelComplete(completed, set.level)) {
    return (
      <DetailScreen
        header={
          <DetailHeader back={{ to: "/practice", label: "Back" }}>
            <h1 className="truncate font-display text-xl font-medium">{set.title}</h1>
          </DetailHeader>
        }
      >
        <div className="rounded-[var(--radius-lg)] bg-surface p-4 shadow-[var(--shadow-border)]">
          <p className="text-xs font-medium uppercase tracking-wider text-accent">
            <Pt>{set.practiceLabel}</Pt>
          </p>
          <p className="mt-2 font-display text-lg">Locked until Level {set.level} is complete.</p>
          <Button asChild className="mt-4 w-full">
            <Link to="/path">Go to the path</Link>
          </Button>
        </div>
      </DetailScreen>
    );
  }
  return <ListeningRunner key={set.id} set={set} />;
}

function ListeningRunner({ set }: { set: CipleListeningSet }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const playingRef = useRef(false);
  const playbackGeneration = useRef(0);
  const [phase, setPhase] = useState<"listen" | "answer">("listen");
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  // #425: same availability rule as Rádio — Online voice counts while online.
  const status = usePtVoiceStatus();
  const engine = useProgress((s) => s.ttsEngine);
  const online = useOnline();
  const onlineVoiceAvailable = engine === "cloud" && online;
  const noVoice = status === "none" && !onlineVoiceAvailable;
  const item = set.items[index];
  const done = index >= set.items.length;

  function cancelPlayback() {
    playbackGeneration.current += 1;
    playingRef.current = false;
    stopSpeaking();
    setPlaying(false);
  }

  function playbackFailed() {
    toast(PLAYBACK_ERROR_NOTE, { id: "playback-error" });
    announce(PLAYBACK_ERROR_NOTE);
  }

  async function playTwice() {
    if (playing) {
      cancelPlayback();
      return;
    }
    const generation = ++playbackGeneration.current;
    playingRef.current = true;
    setPlaying(true);
    setPhase("listen");
    let passes = 1;
    let result = await speakPt(item.text, LISTEN_NATURAL_RATE);
    if (generation !== playbackGeneration.current) return;
    if (result === "spoke" && playingRef.current) {
      passes = 2;
      result = await speakPt(item.text, LISTEN_NATURAL_RATE);
      if (generation !== playbackGeneration.current) return;
    }
    playingRef.current = false;
    setPlaying(false);
    if (result === "failed") playbackFailed();
    else if (result === "spoke" && passes === 2) setPhase("answer");
  }

  function reveal() {
    cancelPlayback();
    setPhase("answer");
  }

  function pick(i: number) {
    if (picked !== null) return;
    setPicked(i);
    if (i === item.question.answer) setCorrect((c) => c + 1);
  }

  function next() {
    if (picked === null) return;
    cancelPlayback();
    setIndex((n) => n + 1);
    setPicked(null);
    setPhase("listen");
  }

  useEffect(
    () => () => {
      playbackGeneration.current += 1;
      stopSpeaking();
    },
    [],
  );

  return (
    <DetailScreen
      header={
        <DetailHeader
          back={{ to: "/practice", label: "Back" }}
          meta={`${Math.min(index + 1, set.items.length)} / ${set.items.length}`}
        >
          <p className="text-xs font-medium uppercase tracking-wider text-accent">
            <Pt>{set.practiceLabel}</Pt>
          </p>
          <h1 className="truncate font-display text-xl font-medium">{set.title}</h1>
        </DetailHeader>
      }
    >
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
              {phase === "listen" && !playing && (
                <Button type="button" variant="ghost" className="mt-2" onClick={reveal}>
                  Show text and question
                </Button>
              )}
            </div>
          )}

          {(noVoice || phase === "answer") && (
            <>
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
                            picked !== null &&
                              picked === i &&
                              !isAnswer &&
                              "bg-danger text-danger-fg",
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
            </>
          )}
        </article>
      )}
    </DetailScreen>
  );
}
