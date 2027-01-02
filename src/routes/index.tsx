import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  Clock3,
  Headphones,
  Landmark,
  MessageCircle,
  PenLine,
  Plane,
  RotateCcw,
  Users,
  WholeWord,
} from "lucide-react";
import { flushSync } from "react-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Pt } from "@/components/pt";
import { StartLevelPicker } from "@/components/start-level";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ProgressLoading } from "@/components/progress-state";
import {
  dueVocabCount,
  firstIncomplete,
  firstIncompleteOf,
  getBulletin,
  getLesson,
  getReading,
  getScriptedScene,
  grammarDrills,
  lessons,
  levels,
  progressByLevel,
  radioBulletins,
  readingPieces,
  serviceScenes,
  socialScenes,
  travelScenes,
  verbDesks,
  workingLevel,
} from "@/data/curriculum-meta";
import { loadPtVoice } from "@/lib/tts";
import { useProgress, type LastActive } from "@/lib/progress-store";
import { useStoreReady } from "@/lib/transfer-merge";
import { greetingForHour, todayKey } from "@/lib/utils";

/** #333: how long a lastActive item stays on the Today "Continue" card. */
const CONTINUE_CARD_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** #333: resolve a lastActive entry to display data for the Continue card. */
function resolveLastActive(lastActive: LastActive | null): {
  href: string;
  params?: Record<string, string>;
  icon: typeof BookOpen;
  label: string;
  titlePt: string;
  title: string;
} | null {
  if (!lastActive) return null;
  switch (lastActive.type) {
    case "lesson": {
      const lesson = getLesson(lastActive.id);
      if (!lesson) return null;
      return {
        href: "/lesson/$id",
        params: { id: lesson.id },
        icon: BookOpen,
        label: `Lesson · ${lesson.level}`,
        titlePt: lesson.titlePt,
        title: lesson.title,
      };
    }
    case "scene": {
      const found = getScriptedScene(lastActive.id);
      if (!found) return null;
      return {
        href: "/scene/$id",
        params: { id: found.scene.id },
        icon: MessageCircle,
        label: `Scene · ${found.scene.level}`,
        titlePt: found.scene.titlePt,
        title: found.scene.title,
      };
    }
    case "radio": {
      const bulletin = getBulletin(lastActive.id);
      if (!bulletin) return null;
      return {
        href: "/listen/$id",
        params: { id: bulletin.id },
        icon: Headphones,
        label: `Rádio · ${bulletin.level}`,
        titlePt: bulletin.titlePt,
        title: bulletin.title,
      };
    }
    case "reading": {
      const piece = getReading(lastActive.id);
      if (!piece) return null;
      return {
        href: "/read/$id",
        params: { id: piece.id },
        icon: BookOpen,
        label: `Reading · ${piece.level}`,
        titlePt: piece.titlePt,
        title: piece.title,
      };
    }
    case "review": {
      return {
        href: "/review",
        icon: RotateCcw,
        label: "Palavras",
        titlePt: "Palavras",
        title: "Review session",
      };
    }
  }
}

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const navigate = useNavigate();
  const store = useProgress();
  const ready = useStoreReady();
  const progress = ready === "ok" ? store : useProgress.getInitialState();
  const { completed, xp, streak, floor, cards, savedWords, persona, lastActive } = progress;
  const { hydrated, onboarded } = store;
  const [hour, setHour] = useState(9);
  const [showPicker, setShowPicker] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setHour(new Date().getHours());
    void loadPtVoice();
  }, []);

  // #328: new users see the onboarding flow first; returning users never see it again.
  useEffect(() => {
    if (hydrated && !onboarded) {
      void navigate({ to: "/onboarding", search: { step: 0 } });
    }
  }, [hydrated, onboarded, navigate]);

  // #158: move focus in the click, not in an effect. A mount effect runs twice
  // under StrictMode and would land focus on this toggle on a fresh Today load.
  function togglePicker() {
    const open = !showPicker;
    flushSync(() => setShowPicker(open));
    (open ? pickerRef : toggleRef).current?.focus();
  }

  const greet = greetingForHour(hour);
  const doneIds = useMemo(() => new Set(Object.keys(completed)), [completed]);
  const next = firstIncomplete(doneIds, floor);
  const level = workingLevel(doneIds, floor);
  const nextRadio = firstIncompleteOf(radioBulletins, doneIds, level);
  const nextRead = firstIncompleteOf(readingPieces, doneIds, level);
  const nextGram = firstIncompleteOf(grammarDrills, doneIds, level);
  const nextVerb = firstIncompleteOf(verbDesks, doneIds, level);
  const dueCount = dueVocabCount(
    Object.keys(completed),
    cards,
    todayKey(),
    undefined,
    savedWords,
  );
  const doneCount = lessons.filter((l) => doneIds.has(l.id)).length;
  // #229 (ADR 0033): the Levels line reads Lessons and Gramática from the same
  // helper as You's Progress by Level; the rendered text is unchanged.
  const byLevel = useMemo(
    () => new Map(progressByLevel(completed).map((row) => [row.level, row.areas])),
    [completed],
  );
  // #328: persona-based personalization — surface the most relevant scene type.
  const personaScene = useMemo(() => {
    if (!persona) return null;
    const pools = {
      resident: { scenes: serviceScenes, label: "Service scene", icon: Landmark },
      traveller: { scenes: travelScenes, label: "Travel scene", icon: Plane },
      social: { scenes: socialScenes, label: "Social scene", icon: Users },
    } as const;
    const pool = pools[persona];
    if (!pool) return null;
    const scene = pool.scenes.find((s) => !doneIds.has(s.lessonId)) ?? pool.scenes[0];
    if (!scene) return null;
    return { scene, label: pool.label, icon: pool.icon };
  }, [persona, doneIds]);

  const pct = Math.round((doneCount / lessons.length) * 100);
  const todayDone = Object.values(completed).some((r) => {
    const d = new Date(r.completedAt);
    const now = new Date();
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    );
  });

  // #333: the "Continue where you left off" card. Shows when lastActive exists,
  // is fresh (< 7 days), is not finished, and is not the already-suggested next lesson.
  const continueCard = useMemo(() => {
    if (!lastActive) return null;
    const ageMs = Date.now() - new Date(lastActive.timestamp).getTime();
    if (ageMs > CONTINUE_CARD_TTL_MS) return null;
    // #378: hide the card when its item is already finished.
    if (doneIds.has(lastActive.id)) return null;
    // Don't duplicate the next-lesson card: if lastActive is that lesson, skip.
    if (lastActive.type === "lesson" && lastActive.id === next.id) return null;
    return resolveLastActive(lastActive);
  }, [lastActive, next.id, doneIds]);

  return (
    <AppShell>
      <p className="text-sm font-medium tracking-wide text-accent">
        <Pt>{greet.pt}</Pt>
      </p>
      <h1
        id="today-heading"
        tabIndex={-1}
        className="mt-1 font-display text-3xl font-medium tracking-tight outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Portuguese in sips.
      </h1>
      <p className="mt-2 max-w-prose text-muted">
        European Portuguese, under twenty minutes. Built for the gap between meetings — then the
        café, the book, the radio.
      </p>

      {ready === "loading" && <ProgressLoading />}

      {continueCard && (
        <section className="mt-6">
          <Link
            to={continueCard.href}
            params={continueCard.params}
            className="flex items-start gap-3 rounded-[var(--radius-lg)] bg-accent p-4 text-accent-fg no-underline shadow-[var(--shadow-border)] transition-shadow duration-[var(--motion-quick)] hover:shadow-[var(--shadow-border-hover)]"
          >
            <continueCard.icon className="mt-0.5 size-5 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-medium uppercase tracking-wider text-accent-fg/80">
                Continue where you left off · {continueCard.label}
              </span>
              <span className="mt-1 block font-display text-xl font-medium">
                <Pt>{continueCard.titlePt}</Pt>
              </span>
              <span className="mt-1 block text-sm text-accent-fg/80">{continueCard.title}</span>
            </span>
            <ArrowRight className="mt-1 size-5 shrink-0" />
          </Link>
        </section>
      )}

      {doneCount === 0 && (
        <section className="mt-6">
          {!showPicker && (
            <>
              <Button asChild className="w-full sm:w-auto">
                <Link to="/placement" search={{ fresh: true }} className="no-underline">
                  Take the five-minute check
                  <ArrowRight />
                </Link>
              </Button>
              <p className="mt-2 text-sm text-subtle">
                Fifteen quick questions and we recommend where to start.
              </p>
            </>
          )}
          <button
            ref={toggleRef}
            type="button"
            aria-expanded={showPicker}
            aria-controls="today-level-picker"
            onClick={togglePicker}
            className="mt-2 text-sm font-medium text-accent underline-offset-2 hover:underline"
          >
            {showPicker ? "Hide levels" : "or choose yourself"}
          </button>
          <div
            id="today-level-picker"
            ref={pickerRef}
            role="group"
            aria-labelledby="today-level-label"
            tabIndex={-1}
            hidden={!showPicker}
            className="mt-4 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <StartLevelPicker label="I am starting at" labelId="today-level-label" />
            <p className="mt-2 text-sm text-subtle">
              Jump the early units if you already greet and order. The path stays open.
            </p>
          </div>
        </section>
      )}

      <section className="mt-6 overflow-hidden rounded-[var(--radius-xl)] bg-surface shadow-[var(--shadow-border)]">
        <img src={next.image} alt="" className="scene h-44 w-full object-cover" />
        <div className="p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            {todayDone ? "Done for today — or one more" : "Continue"} · {next.level} ·{" "}
            {next.minutes} min
          </p>
          <h2 className="mt-1 font-display text-2xl font-medium">
            <Pt>{next.titlePt}</Pt>
          </h2>
          <p className="mt-1 text-muted">{next.title}</p>
          <p className="mt-2 text-sm text-muted">{next.summary}</p>
          <Button asChild className="mt-4 w-full sm:w-auto">
            <Link to="/lesson/$id" params={{ id: next.id }}>
              {doneIds.has(next.id) ? "Revise" : "Start lesson"}
              <ArrowRight />
            </Link>
          </Button>
        </div>
      </section>

      <section className="mt-5 grid grid-cols-3 gap-2">
        <Stat label="Streak" value={ready === "ok" ? `${streak}` : "–"} hint="days" />
        <Stat
          label="Lessons"
          value={ready === "ok" ? `${doneCount}` : "–"}
          hint={`of ${lessons.length}`}
        />
        <Stat label="Sips" value={ready === "ok" ? `${xp}` : "–"} hint="quiet points" />
      </section>

      <div className="mt-4">
        <div className="mb-1.5 flex justify-between text-xs text-muted">
          <span>Path</span>
          <span className="tabular-nums">{ready === "ok" ? `${pct}%` : "–"}</span>
        </div>
        <Progress
          value={ready === "ok" ? pct : 0}
          label={`${ready === "ok" ? doneCount : 0} of ${lessons.length} lessons`}
        />
      </div>

      <Link
        to="/review"
        className="mt-5 flex items-start gap-3 rounded-[var(--radius-lg)] bg-surface p-4 no-underline shadow-[var(--shadow-border)] transition-shadow duration-[var(--motion-quick)] hover:shadow-[var(--shadow-border-hover)]"
      >
        <RotateCcw className="mt-0.5 size-5 shrink-0 text-accent" />
        <span className="min-w-0">
          <span className="block text-xs font-medium uppercase tracking-wider text-accent">
            <Pt>Palavras</Pt>
            {ready === "ok" && dueCount > 0 ? ` · ${dueCount} due` : ""}
          </span>
          <span className="mt-1 block font-medium text-fg">
            {ready === "loading"
              ? "Loading reviews…"
              : dueCount > 0
                ? "Words waiting"
                : "Caught up"}
          </span>
          <span className="mt-1 block text-sm text-muted">
            {ready === "loading"
              ? "Your saved review queue appears after this device is read."
              : dueCount > 0
                ? "Flip, listen, type. Three minutes, then back to the path."
                : "Finish a lesson and new words join the pile."}
          </span>
        </span>
      </Link>

      <section className="mt-8 grid gap-3 sm:grid-cols-2">
        <Link
          to="/listen/$id"
          params={{ id: nextRadio.id }}
          className="flex items-start gap-3 rounded-[var(--radius-lg)] bg-accent p-4 text-accent-fg no-underline"
        >
          <Headphones className="mt-0.5 size-5 shrink-0" />
          <span>
            <span className="block font-medium">Listen</span>
            <span className="mt-1 block text-sm text-accent-fg/80">
              {nextRadio.station} · <Pt>{nextRadio.titlePt}</Pt>
            </span>
          </span>
        </Link>
        <Link
          to="/read/$id"
          params={{ id: nextRead.id }}
          className="flex items-start gap-3 rounded-[var(--radius-lg)] bg-surface p-4 no-underline shadow-[var(--shadow-border)]"
        >
          <BookOpen className="mt-0.5 size-5 shrink-0 text-accent" />
          <span>
            <span className="block font-medium text-fg">Read</span>
            <span className="mt-1 block text-sm text-muted">
              <Pt>{nextRead.titlePt}</Pt>
            </span>
          </span>
        </Link>
        <Link
          to="/grammar"
          className="flex items-start gap-3 rounded-[var(--radius-lg)] bg-surface p-4 no-underline shadow-[var(--shadow-border)]"
        >
          <PenLine className="mt-0.5 size-5 shrink-0 text-accent" />
          <span>
            <span className="block font-medium text-fg">Grammar</span>
            <span className="mt-1 block text-sm text-muted">
              {nextGram.level} · <Pt>{nextGram.titlePt}</Pt>
            </span>
          </span>
        </Link>
        <Link
          to="/verbs"
          className="flex items-start gap-3 rounded-[var(--radius-lg)] bg-surface p-4 no-underline shadow-[var(--shadow-border)]"
        >
          <WholeWord className="mt-0.5 size-5 shrink-0 text-accent" />
          <span>
            <span className="block font-medium text-fg">Verbs</span>
            <span className="mt-1 block text-sm text-muted">
              {nextVerb.level} · <Pt>{nextVerb.titlePt}</Pt>
            </span>
          </span>
        </Link>
        <Link
          to="/speak"
          className="flex items-start gap-3 rounded-[var(--radius-lg)] bg-surface p-4 no-underline shadow-[var(--shadow-border)]"
        >
          <MessageCircle className="mt-0.5 size-5 shrink-0 text-accent" />
          <span>
            <span className="block font-medium text-fg">Speak</span>
            <span className="mt-1 block text-sm text-muted">A short scene</span>
          </span>
        </Link>
      </section>

      {personaScene && (
        <section className="mt-5">
          <Link
            to="/scene/$id"
            params={{ id: personaScene.scene.id }}
            className="flex items-start gap-3 rounded-[var(--radius-lg)] bg-surface p-4 no-underline shadow-[var(--shadow-border)] transition-shadow duration-[var(--motion-quick)] hover:shadow-[var(--shadow-border-hover)]"
          >
            <personaScene.icon className="mt-0.5 size-5 shrink-0 text-accent" />
            <span className="min-w-0">
              <span className="block text-xs font-medium uppercase tracking-wider text-accent">
                Picked for you · {personaScene.label}
              </span>
              <span className="mt-1 block font-medium text-fg">
                <Pt>{personaScene.scene.titlePt}</Pt>
              </span>
              <span className="mt-1 block text-sm text-muted">
                {personaScene.scene.title} · {personaScene.scene.minutes} min
              </span>
            </span>
          </Link>
        </section>
      )}

      <section className="mt-8">
        <h2 className="font-display text-xl font-medium">Levels</h2>
        <ul className="mt-3 grid gap-3">
          {levels.map((lv) => {
            const areas = byLevel.get(lv.id)!;
            const done = areas.lessons.done;
            const inLevelTotal = areas.lessons.total;
            const gDone = areas.grammar.done;
            const gramsTotal = areas.grammar.total;
            const desks = verbDesks.filter((d) => d.level === lv.id);
            const vDone = desks.filter((d) => doneIds.has(d.id)).length;
            return (
              <li key={lv.id}>
                <Link
                  to="/path"
                  className="flex items-start gap-4 rounded-[var(--radius-lg)] bg-surface p-4 no-underline shadow-[var(--shadow-border)] transition-shadow duration-[var(--motion-quick)] hover:shadow-[var(--shadow-border-hover)]"
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-[var(--radius-md)] bg-soft font-display text-sm font-semibold text-accent">
                    {lv.id}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-medium text-fg">{lv.title}</span>
                    <span className="mt-0.5 block text-sm text-muted">{lv.blurb}</span>
                    <span className="mt-2 block text-xs tabular-nums text-subtle">
                      {ready === "ok" ? (
                        <>
                          {done}/{inLevelTotal} lessons · {gDone}/{gramsTotal} grammar · {vDone}/
                          {desks.length} verbs
                        </>
                      ) : (
                        <>
                          –/{inLevelTotal} lessons · –/{gramsTotal} grammar · –/{desks.length}{" "}
                          verbs
                        </>
                      )}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <p className="mt-8 flex items-center gap-2 text-sm text-subtle">
        <Clock3 className="size-4" />
        {lessons.length} lessons · {grammarDrills.length} grammar · {verbDesks.length} verb desks ·
        none over 18 minutes
      </p>
    </AppShell>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-[var(--radius-lg)] bg-surface px-3 py-3 shadow-[var(--shadow-border)]">
      <p className="text-xs font-medium uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-1 font-display text-2xl font-medium tabular-nums leading-none">{value}</p>
      <p className="mt-1 text-xs text-subtle">{hint}</p>
    </div>
  );
}
