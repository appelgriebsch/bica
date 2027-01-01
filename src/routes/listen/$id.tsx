import { createFileRoute, Link } from "@tanstack/react-router";
import { Pause, Play, Repeat, RotateCcw, Snail, Square } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { DetailHeader, DetailScreen } from "@/components/detail-header";
import { DoneCard } from "@/components/lesson-player";
import { Pt } from "@/components/pt";
import { NO_VOICE_NOTE, PLAYBACK_ERROR_NOTE } from "@/components/pt-voice-notice";
import { QuizBlock } from "@/components/quiz-block";
import { Button } from "@/components/ui/button";
import { getBulletin, radioBulletins } from "@/data/curriculum";
import type { RadioBulletin } from "@/data/types";
import { announce, useOnline } from "@/lib/online";
import { useProgress } from "@/lib/progress-store";
import { persistCompletion } from "@/lib/record-progress";
import {
  LISTEN_NATURAL_RATE,
  LISTEN_SLOW_RATE,
  speakPt,
  stopSpeaking,
  usePtVoiceStatus,
} from "@/lib/tts";
import { answersMatch, cn, splitSentences } from "@/lib/utils";

export const Route = createFileRoute("/listen/$id")({ component: ListenPage });

function playbackFailed() {
  toast(PLAYBACK_ERROR_NOTE, { id: "playback-error" });
  announce(PLAYBACK_ERROR_NOTE);
}

function ListenPage() {
  const { id } = Route.useParams();
  const bulletin = getBulletin(id);
  if (!bulletin) {
    return (
      <main className="p-6">
        <p>Bulletin not found.</p>
        <Link to="/practice" className="text-accent">
          Back
        </Link>
      </main>
    );
  }
  return <ListenPlayer key={bulletin.id} bulletin={bulletin} />;
}

function ListenPlayer({ bulletin }: { bulletin: RadioBulletin }) {
  const setLastActive = useProgress((s) => s.setLastActive);
  const [phase, setPhase] = useState<"listen" | "ditado" | "quiz" | "done">("listen");

  // #333: record this bulletin as the last active content item for the Today "Continue" card.
  useEffect(() => {
    setLastActive("radio", bulletin.id);
  }, [setLastActive, bulletin.id]);
  const [playing, setPlaying] = useState(false);
  const playingRef = useRef(false);
  const playbackGeneration = useRef(0);
  const [twice, setTwice] = useState(false);
  const [slow, setSlow] = useState(bulletin.level !== "C1" && bulletin.level !== "C2");
  const [showScript, setShowScript] = useState(false);
  const [correct, setCorrect] = useState(0);
  const next = radioBulletins[radioBulletins.findIndex((b) => b.id === bulletin.id) + 1];
  const sentences = useMemo(() => splitSentences(bulletin.script), [bulletin.script]);

  // #425: Online voice keeps playback and Ditado available with no local voice while online.
  const status = usePtVoiceStatus();
  const engine = useProgress((s) => s.ttsEngine);
  const online = useOnline();
  const onlineVoiceAvailable = engine === "cloud" && online;
  const noVoice = status === "none" && !onlineVoiceAvailable;

  function cancelPlayback() {
    playbackGeneration.current += 1;
    playingRef.current = false;
    stopSpeaking();
    setPlaying(false);
  }

  async function play() {
    if (playing) {
      cancelPlayback();
      return;
    }
    const generation = ++playbackGeneration.current;
    playingRef.current = true;
    setPlaying(true);
    const rate = slow ? LISTEN_SLOW_RATE : LISTEN_NATURAL_RATE;
    let result = await speakPt(bulletin.script, rate);
    if (generation !== playbackGeneration.current) return;
    if (twice && generation === playbackGeneration.current) {
      if (result === "spoke" && playingRef.current) {
        result = await speakPt(bulletin.script, rate);
        if (generation !== playbackGeneration.current) return;
      }
    }
    playingRef.current = false;
    setPlaying(false);
    if (result === "failed") playbackFailed();
  }

  function finish(n: number) {
    cancelPlayback();
    setCorrect(n);
    persistCompletion(bulletin.id, n, bulletin.quiz.length);
    setPhase("done");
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
          eyebrow={`${bulletin.level} · ${bulletin.station}`}
          title={<Pt>{bulletin.titlePt}</Pt>}
          meta={`${bulletin.minutes} min`}
        />
      }
    >
      {phase === "done" ? (
        <DoneCard titlePt={bulletin.titlePt} correct={correct} total={bulletin.quiz.length}>
          {next && (
            <Button asChild>
              <Link to="/listen/$id" params={{ id: next.id }}>
                Next bulletin
              </Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link to="/practice">Practice</Link>
          </Button>
        </DoneCard>
      ) : phase === "ditado" ? (
        <DitadoBlock
          sentences={sentences}
          onDone={() => {
            cancelPlayback();
            setPhase("quiz");
          }}
        />
      ) : phase === "quiz" ? (
        <QuizBlock questions={bulletin.quiz} onFinished={(n) => finish(n)} />
      ) : (
        <article>
          <img
            src={bulletin.image}
            alt=""
            className="scene h-40 w-full rounded-[var(--radius-lg)] object-cover"
          />
          <p className="mt-5 text-xs font-medium uppercase tracking-wider text-accent">
            {bulletin.kicker}
          </p>
          <h1 className="mt-2 font-display text-3xl font-medium tracking-tight">
            {bulletin.title}
          </h1>
          <p className="mt-2 text-sm text-muted">
            European Portuguese. Play it once — or twice — without the script. Then the quiz.
          </p>

          {noVoice ? (
            <p className="mt-6 rounded-[var(--radius-md)] bg-soft px-3 py-2.5 text-sm text-fg">
              {NO_VOICE_NOTE} The transcript below is still yours.
            </p>
          ) : (
            <div className="mt-6 flex flex-col items-center gap-3">
              <button
                type="button"
                onClick={() => void play()}
                className="grid size-20 place-items-center rounded-full bg-accent text-accent-fg shadow-[var(--shadow-border)]"
                aria-label={playing ? "Stop" : "Play bulletin"}
              >
                {playing ? (
                  <Pause className="size-8" />
                ) : (
                  <Play className="size-8 translate-x-0.5" />
                )}
              </button>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-pressed={slow || undefined}
                  className={cn(slow && "bg-soft text-accent")}
                  onClick={() => setSlow(true)}
                >
                  <Snail />
                  Slower
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-pressed={!slow || undefined}
                  className={cn(!slow && "bg-soft text-accent")}
                  onClick={() => setSlow(false)}
                >
                  Natural
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-pressed={twice || undefined}
                  className={cn(twice && "bg-soft text-accent")}
                  onClick={() => setTwice((v) => !v)}
                >
                  <Repeat />
                  Play twice
                </Button>
              </div>
            </div>
          )}

          <div className="mt-8">
            <Button type="button" variant="ghost" onClick={() => setShowScript((v) => !v)}>
              {showScript ? "Hide transcript" : "Show transcript"}
            </Button>
            {showScript && (
              <div className="mt-3 rounded-[var(--radius-lg)] bg-surface p-4 shadow-[var(--shadow-border)]">
                <p className="font-display text-lg leading-relaxed">
                  <Pt>{bulletin.script}</Pt>
                </p>
                <p className="mt-3 text-sm text-muted">{bulletin.translation}</p>
              </div>
            )}
          </div>

          <div className="mt-8 flex flex-col gap-2">
            {!noVoice && (
              <Button
                className="w-full"
                onClick={() => {
                  cancelPlayback();
                  setPhase("ditado");
                }}
              >
                <Pt>Ditado</Pt>: type what you hear
              </Button>
            )}
            <Button
              className="w-full"
              variant={noVoice ? undefined : "outline"}
              onClick={() => {
                cancelPlayback();
                setPhase("quiz");
              }}
            >
              Start the quiz
            </Button>
          </div>
        </article>
      )}
    </DetailScreen>
  );
}

/** #237 Ditado: one bulletin sentence at a time at the slow rate, replayable;
 * the learner types it and `answersMatch` marks it. Only rendered when the
 * selected voice is available: the device pt-PT voice, or Online voice while
 * online (#425). */
function DitadoBlock({ sentences, onDone }: { sentences: string[]; onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const playbackGeneration = useRef(0);
  const [typed, setTyped] = useState("");
  const [checked, setChecked] = useState(false);
  const sentence = sentences[index];
  const ok = answersMatch(typed, [sentence]);
  const promptRef = useRef<HTMLHeadingElement>(null);
  const feedbackRef = useRef<HTMLParagraphElement>(null);
  const seenFocus = useRef<string | null>(null);

  // Same focus move as QuizBlock (#158): the Check button unmounts on reveal,
  // so focus the result line; on the next sentence, focus the new prompt.
  useEffect(() => {
    const key = `${index}:${checked ? 1 : 0}`;
    const prev = seenFocus.current;
    seenFocus.current = key;
    if (prev === key) return;
    if (checked) feedbackRef.current?.focus();
    else promptRef.current?.focus();
  }, [index, checked]);

  function cancelPlayback() {
    playbackGeneration.current += 1;
    stopSpeaking();
    setPlaying(false);
  }

  async function playSentence() {
    const generation = ++playbackGeneration.current;
    stopSpeaking();
    setPlaying(true);
    const result = await speakPt(sentence, LISTEN_SLOW_RATE);
    if (generation !== playbackGeneration.current) return;
    setPlaying(false);
    if (result === "failed") playbackFailed();
  }

  async function play() {
    if (playing) {
      cancelPlayback();
      return;
    }
    await playSentence();
  }

  async function replay() {
    await playSentence();
  }

  function check() {
    if (checked || !typed.trim()) return;
    cancelPlayback();
    setChecked(true);
  }

  function goNext() {
    if (!checked) return;
    cancelPlayback();
    if (index >= sentences.length - 1) {
      onDone();
      return;
    }
    setIndex((n) => n + 1);
    setTyped("");
    setChecked(false);
  }

  useEffect(
    () => () => {
      playbackGeneration.current += 1;
      stopSpeaking();
    },
    [],
  );

  return (
    <article>
      <p className="text-xs font-medium uppercase tracking-wider text-accent">
        <Pt>Ditado</Pt> · {index + 1} / {sentences.length}
      </p>
      <h2
        ref={promptRef}
        tabIndex={-1}
        className="mt-2 font-display text-2xl font-medium tracking-tight outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Type the sentence you hear.
      </h2>
      <p className="mt-2 text-sm text-muted">
        One sentence, slow. Replay it as often as you like before you check.
      </p>

      <div className="mt-5 flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          aria-label={playing ? "Stop" : "Play the sentence"}
          aria-pressed={playing || undefined}
          className={cn("[&_svg]:size-5", playing && "bg-soft text-accent")}
          onClick={() => void play()}
        >
          {playing ? <Square className="fill-current" /> : <Play />}
          {playing ? "Stop" : "Play the sentence"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="[&_svg]:size-5"
          onClick={() => void replay()}
        >
          <RotateCcw />
          Replay
        </Button>
      </div>

      <form
        className="mt-5"
        onSubmit={(e) => {
          e.preventDefault();
          check();
        }}
      >
        <label className="sr-only" htmlFor="ditado-answer">
          Your answer
        </label>
        <input
          id="ditado-answer"
          lang="pt-PT"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          disabled={checked}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Type in Portuguese…"
          className="h-12 min-h-12 w-full rounded-[var(--radius-md)] border border-border bg-surface px-3 text-base text-fg outline-none ring-accent placeholder:text-subtle focus:ring-2"
        />
        {!checked && (
          <Button type="submit" className="mt-3 w-full" disabled={!typed.trim()}>
            Check
          </Button>
        )}
      </form>

      {checked && (
        <div className="mt-4">
          <p
            ref={feedbackRef}
            tabIndex={-1}
            className={cn(
              "text-sm font-medium outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
              ok ? "text-success" : "text-danger",
            )}
          >
            {ok ? "That's it." : "Not quite."}
          </p>
          <div className="mt-3 rounded-[var(--radius-lg)] bg-surface p-4 shadow-[var(--shadow-border)]">
            <p className="font-display text-lg leading-relaxed">
              <Pt>{sentence}</Pt>
            </p>
          </div>
          <Button className="mt-4 w-full" onClick={goNext}>
            {index === sentences.length - 1 ? "Start the quiz" : "Next sentence"}
          </Button>
        </div>
      )}
    </article>
  );
}
