import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { Pt } from "@/components/pt";
import { PLAYBACK_ERROR_NOTE } from "@/components/pt-voice-notice";
import { ProgressLoading } from "@/components/progress-state";
import { SpeakButton } from "@/components/speak-button";
import { Button } from "@/components/ui/button";
import { dueVocab, levels, reviewPool, type ReviewItem } from "@/data/curriculum";
import type { CefrLevel } from "@/data/types";
import { announce } from "@/lib/online";
import { useProgress } from "@/lib/progress-store";
import { useStoreReady } from "@/lib/transfer-merge";
import { REVIEW_SESSION_CAP, type Grade } from "@/lib/srs";
import { SPEAK_RATE, speakPt, stopSpeaking } from "@/lib/tts";
import { answersMatch, cn, todayKey } from "@/lib/utils";

export const Route = createFileRoute("/review")({ component: ReviewPage });

type Mode = "mix" | "flip" | "type";
type Filter = "all" | CefrLevel;
type SourceFilter = "all" | "words" | "grammar";
type CardKind = "flip" | "type" | "cloze";
type QueueCard = ReviewItem & { kind: CardKind; seen: number };

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function acceptFor(pt: string): string[] {
  const list = [pt];
  const stripped = pt.replace(/^(o|a|os|as|um|uma)\s+/i, "");
  if (stripped !== pt) list.push(stripped);
  return list;
}

function buildQueue(items: ReviewItem[], mode: Mode): QueueCard[] {
  return shuffle(items)
    .slice(0, REVIEW_SESSION_CAP)
    .map((item, i) => ({
      ...item,
      // #331: grammar SRS items are always cloze cards (prompt → tap to reveal answer).
      kind: item.grammarPrompt
        ? "cloze"
        : mode === "type"
          ? "type"
          : mode === "flip"
            ? "flip"
            : i % 2 === 0
              ? "flip"
              : "type",
      seen: 0,
    }));
}

function ReviewPage() {
  const completed = useProgress((s) => s.completed);
  const cards = useProgress((s) => s.cards);
  const savedWords = useProgress((s) => s.savedWords);
  const gradeVocab = useProgress((s) => s.gradeVocab);
  const touchStudy = useProgress((s) => s.touchStudy);
  const setLastActive = useProgress((s) => s.setLastActive);
  const clearLastActive = useProgress((s) => s.clearLastActive);
  const ready = useStoreReady();
  const today = todayKey();
  const phaseRef = useRef<"hub" | "session" | "done">("hub");

  useEffect(
    () => () => {
      // Keep the Continue marker when a session is left unfinished so the learner
      // can resume; only clear it from the hub or after a finished session.
      if (phaseRef.current !== "session") clearLastActive("review", "review");
      stopSpeaking();
    },
    [clearLastActive],
  );
  const doneIds = useMemo(() => Object.keys(completed), [completed]);

  const pool = useMemo(() => reviewPool(doneIds, cards, savedWords), [doneIds, cards, savedWords]);
  const [filter, setFilter] = useState<Filter>("all");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const due = useMemo(() => {
    const all = dueVocab(doneIds, cards, today, filter === "all" ? undefined : filter, savedWords);
    // #331: group vocabulary and grammar items distinctly.
    if (sourceFilter === "words") return all.filter((item) => !item.grammarPrompt);
    if (sourceFilter === "grammar") return all.filter((item) => item.grammarPrompt);
    return all;
  }, [doneIds, cards, today, filter, savedWords, sourceFilter]);
  const dueAll = useMemo(
    () => dueVocab(doneIds, cards, today, undefined, savedWords),
    [doneIds, cards, today, savedWords],
  );
  const dueWords = useMemo(
    () => dueAll.filter((item) => !item.grammarPrompt),
    [dueAll],
  );
  const dueGrammar = useMemo(
    () => dueAll.filter((item) => item.grammarPrompt),
    [dueAll],
  );

  const [phase, setPhase] = useState<"hub" | "session" | "done">("hub");
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  const [queue, setQueue] = useState<QueueCard[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [typed, setTyped] = useState("");
  const [typedChecked, setTypedChecked] = useState(false);
  const [known, setKnown] = useState(0);

  const card = queue[index];
  const cardId = card?.id;
  const cardKind = card?.kind;
  const cardPt = card?.pt;
  const totalPlanned = Math.min(due.length, REVIEW_SESSION_CAP);

  const levelsWithVocab = levels.filter((lv) => pool.some((item) => item.level === lv.id));

  function start(mode: Mode) {
    const next = buildQueue(due, mode);
    if (next.length === 0) return;
    setLastActive("review", "review");
    setQueue(next);
    setIndex(0);
    setFlipped(false);
    setTyped("");
    setTypedChecked(false);
    setKnown(0);
    setPhase("session");
  }

  function finishSession(knewCount: number) {
    clearLastActive("review", "review");
    stopSpeaking();
    touchStudy(4 + knewCount);
    setPhase("done");
  }

  function advance(grade: Grade, current: QueueCard) {
    gradeVocab(current.id, grade);
    const nextKnown = grade === "knew" ? known + 1 : known;
    if (grade === "knew") setKnown(nextKnown);

    let nextQueue = queue;
    // #254: only "again" re-queues the card for one more try today.
    if (grade === "again" && current.seen < 1) {
      nextQueue = [...queue, { ...current, seen: current.seen + 1 }];
      setQueue(nextQueue);
    }

    if (index >= nextQueue.length - 1) {
      finishSession(nextKnown);
      return;
    }
    setIndex((n) => n + 1);
    setFlipped(false);
    setTyped("");
    setTypedChecked(false);
  }

  // `card` omitted: a new object with the same id/kind/pt must not re-speak.
  // #331: cloze cards never auto-speak — that would reveal the answer.
  useEffect(() => {
    if (phase !== "session" || !cardId || cardKind !== "flip" || flipped || cardPt == null) return;
    let live = true;
    void speakPt(cardPt, SPEAK_RATE)
      .catch(() => "failed" as const)
      .then((result) => {
        if (!live) return;
        if (result === "failed") {
          toast(PLAYBACK_ERROR_NOTE, { id: "playback-error" });
          announce(PLAYBACK_ERROR_NOTE);
        }
      });
    return () => {
      live = false;
      stopSpeaking();
    };
  }, [phase, cardId, cardKind, cardPt, flipped]);

  return (
    <AppShell>
      <h1 className="font-display text-3xl font-medium tracking-tight">
        <Pt>Palavras</Pt>
      </h1>
      <p className="mt-2 text-muted">
        Words from finished lessons, saved trip phrases, your conversas, and grammar points from
        finished drills. Due today come back. New ones join the pile. Flip, or type the Portuguese.
      </p>

      {ready === "loading" ? (
        <ProgressLoading />
      ) : pool.length === 0 ? (
        <div className="mt-8 rounded-[var(--radius-lg)] bg-surface p-5 shadow-[var(--shadow-border)]">
          <p className="font-medium">Nothing to review yet.</p>
          <p className="mt-1 text-sm text-muted">Finish a lesson on the path first.</p>
          <Button asChild className="mt-4">
            <Link to="/path">Open the path</Link>
          </Button>
        </div>
      ) : phase === "done" ? (
        <div className="mt-8">
          <h2 className="font-display text-2xl font-medium">
            <Pt>Boa.</Pt>
          </h2>
          <p className="mt-2 text-muted">
            {known} felt ready. Again waits until later today — then three days, a week, a month,
            and further out.
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Button asChild>
              <Link to="/">Today</Link>
            </Button>
            <Button type="button" variant="outline" onClick={() => setPhase("hub")}>
              <Pt>Palavras</Pt>
            </Button>
          </div>
        </div>
      ) : phase === "session" && card ? (
        <SessionCard
          card={card}
          position={index + 1}
          remaining={queue.length}
          flipped={flipped}
          typed={typed}
          typedChecked={typedChecked}
          onFlip={() => setFlipped((v) => !v)}
          onTyped={setTyped}
          onCheck={() => setTypedChecked(true)}
          onGrade={(grade) => advance(grade, card)}
        />
      ) : (
        <div className="mt-8">
          <p className="text-xs font-medium uppercase tracking-wider text-accent">
            Due today · {dueAll.length}
            {dueGrammar.length > 0 && (
              <span className="ml-2 normal-case tracking-normal text-subtle">
                ({dueWords.length} words · {dueGrammar.length} grammar)
              </span>
            )}
          </p>
          <p className="mt-1 text-sm text-muted">
            {totalPlanned > 0
              ? `A sip of ${Math.min(due.length, REVIEW_SESSION_CAP)} from this pile.`
              : "Caught up in this pile. Switch level, or come back tomorrow."}
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            <FilterChip
              label="Today"
              on={filter === "all"}
              count={dueAll.length}
              onClick={() => setFilter("all")}
            />
            {levelsWithVocab.map((lv) => (
              <FilterChip
                key={lv.id}
                label={lv.id}
                on={filter === lv.id}
                count={dueVocab(doneIds, cards, today, lv.id, savedWords).length}
                onClick={() => setFilter(lv.id)}
              />
            ))}
          </div>

          {dueGrammar.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              <FilterChip
                label="All"
                on={sourceFilter === "all"}
                count={dueAll.length}
                onClick={() => setSourceFilter("all")}
              />
              <FilterChip
                label="Words"
                on={sourceFilter === "words"}
                count={dueWords.length}
                onClick={() => setSourceFilter("words")}
              />
              <FilterChip
                label="Grammar"
                on={sourceFilter === "grammar"}
                count={dueGrammar.length}
                onClick={() => setSourceFilter("grammar")}
              />
            </div>
          )}

          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Button disabled={due.length === 0} onClick={() => start("mix")}>
              Start · mix
            </Button>
            <Button variant="outline" disabled={due.length === 0} onClick={() => start("flip")}>
              Listen and flip
            </Button>
            <Button variant="outline" disabled={due.length === 0} onClick={() => start("type")}>
              Type Portuguese
            </Button>
          </div>
          <p className="mt-3 text-sm text-subtle">
            Mix plays Portuguese first, then asks you to type it. Honest taps schedule tomorrow,
            three days, a week.
          </p>
        </div>
      )}
    </AppShell>
  );
}

function FilterChip({
  label,
  on,
  count,
  onClick,
}: {
  label: string;
  on: boolean;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "min-h-11 rounded-[var(--radius-md)] px-4 text-sm font-medium transition-colors duration-[var(--motion-quick)]",
        on
          ? "bg-accent text-accent-fg"
          : "bg-surface text-fg shadow-[var(--shadow-border)] hover:shadow-[var(--shadow-border-hover)]",
      )}
    >
      {label}
      <span className={cn("ml-2 tabular-nums", on ? "text-accent-fg/80" : "text-subtle")}>
        {count}
      </span>
    </button>
  );
}

function SessionCard({
  card,
  position,
  remaining,
  flipped,
  typed,
  typedChecked,
  onFlip,
  onTyped,
  onCheck,
  onGrade,
}: {
  card: QueueCard;
  position: number;
  remaining: number;
  flipped: boolean;
  typed: string;
  typedChecked: boolean;
  onFlip: () => void;
  onTyped: (value: string) => void;
  onCheck: () => void;
  onGrade: (grade: Grade) => void;
}) {
  const typedOk = typedChecked && answersMatch(typed, acceptFor(card.pt));
  const revealed =
    card.kind === "flip" || card.kind === "cloze" ? flipped : typedChecked;

  return (
    <div className="mt-8">
      <p className="text-xs tabular-nums text-subtle">
        {position} / {remaining} · {card.level}
        {card.grammarPrompt ? " · Grammar" : ""}
      </p>

      {card.kind === "cloze" ? (
        <button
          type="button"
          onClick={onFlip}
          className="mt-3 min-h-48 w-full rounded-[var(--radius-xl)] bg-surface p-6 text-left shadow-[var(--shadow-border)]"
        >
          <p className="text-xs font-medium uppercase tracking-wider text-accent">Grammar</p>
          <p className="mt-2 font-display text-2xl font-medium">{card.grammarPrompt}</p>
          {flipped ? (
            <div className="mt-6">
              <p className="font-display text-3xl font-medium">
                <Pt>{card.pt}</Pt>
              </p>
              {card.en ? <p className="mt-2 text-lg text-fg">{card.en}</p> : null}
            </div>
          ) : (
            <p className="mt-10 text-sm text-subtle">Tap to reveal</p>
          )}
        </button>
      ) : card.kind === "flip" ? (
        <button
          type="button"
          onClick={onFlip}
          className="mt-3 min-h-48 w-full rounded-[var(--radius-xl)] bg-surface p-6 text-left shadow-[var(--shadow-border)]"
        >
          <p className="font-display text-3xl font-medium">
            <Pt>{card.pt}</Pt>
          </p>
          {card.hint ? <p className="mt-1 text-sm text-subtle">{card.hint}</p> : null}
          {flipped ? (
            <div className="mt-6">
              <p className="text-lg text-fg">{card.en}</p>
              {card.examplePt ? (
                <>
                  <p className="mt-3 text-sm text-muted">
                    <Pt>{card.examplePt}</Pt>
                  </p>
                  <p className="text-sm text-subtle">{card.exampleEn}</p>
                </>
              ) : null}
            </div>
          ) : (
            <p className="mt-10 text-sm text-subtle">Tap to flip</p>
          )}
        </button>
      ) : (
        <div className="mt-3 min-h-48 rounded-[var(--radius-xl)] bg-surface p-6 shadow-[var(--shadow-border)]">
          <p className="text-xs font-medium uppercase tracking-wider text-accent">
            Type the Portuguese
          </p>
          <p className="mt-2 font-display text-2xl font-medium">{card.en}</p>
          <form
            className="mt-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (typed.trim()) onCheck();
            }}
          >
            <label className="sr-only" htmlFor="palavras-type">
              Portuguese
            </label>
            <input
              id="palavras-type"
              lang="pt-PT"
              value={typed}
              onChange={(e) => onTyped(e.target.value)}
              disabled={typedChecked}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder="Type in Portuguese…"
              className="h-12 min-h-12 w-full rounded-[var(--radius-md)] border border-border bg-bg px-3 text-base text-fg outline-none ring-accent placeholder:text-subtle focus:ring-2"
            />
            {!typedChecked && (
              <Button type="submit" className="mt-3 w-full" disabled={!typed.trim()}>
                Check
              </Button>
            )}
          </form>
          {typedChecked && (
            <div className="mt-4">
              <p className={cn("text-sm font-medium", typedOk ? "text-success" : "text-danger")}>
                {typedOk ? "That's it." : "Not quite."}
              </p>
              <p className="mt-1 font-medium text-fg">
                <Pt>{card.pt}</Pt>
              </p>
              {card.examplePt ? (
                <>
                  <p className="mt-2 text-sm text-muted">
                    <Pt>{card.examplePt}</Pt>
                  </p>
                  <p className="text-sm text-subtle">{card.exampleEn}</p>
                </>
              ) : null}
            </div>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        {card.kind === "cloze" && !revealed ? (
          <span />
        ) : (
          <SpeakButton text={card.examplePt || card.pt} />
        )}
        <div className="grid grid-cols-3 gap-2 sm:flex">
          <Button variant="outline" disabled={!revealed} onClick={() => onGrade("again")}>
            Again
          </Button>
          <Button variant="outline" disabled={!revealed} onClick={() => onGrade("hard")}>
            Hard
          </Button>
          <Button disabled={!revealed} onClick={() => onGrade("knew")}>
            I know this
          </Button>
        </div>
      </div>
    </div>
  );
}
