import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { DetailHeader, DetailScreen } from "@/components/detail-header";
import { QuizBlock } from "@/components/quiz-block";
import { StartLevelPicker } from "@/components/start-level";
import { Button } from "@/components/ui/button";
import { levels } from "@/data/curriculum";
import {
  CLEAR_THRESHOLD,
  PLACEMENT_PER_BAND,
  placementBands,
  placementQuestions,
  recommendLevel,
} from "@/data/placement";
import type { CefrLevel } from "@/data/types";
import { announce, useOnline } from "@/lib/online";
import { useProgress } from "@/lib/progress-store";
import { clearSessionValue, loadSessionValue, saveSessionValue } from "@/lib/session-storage";
import { usePtVoiceStatus } from "@/lib/tts";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/placement")({
  component: PlacementPage,
  validateSearch: (search: Record<string, unknown>): { from?: string; fresh: boolean } => ({
    from: typeof search.from === "string" ? search.from : undefined,
    fresh: search.fresh === true || search.fresh === "true",
  }),
});

const ALL_ZERO: Record<CefrLevel, number> = { A1: 0, A2: 0, B1: 0, B2: 0, C1: 0, C2: 0 };
const PLACEMENT_DRAFT_KEY = "bica.placement.draft.v1";
const placementScore = z.number().int().min(0).max(PLACEMENT_PER_BAND).optional();
const placementDraftSchema = z.object({
  bandIndex: z.number().int().min(0).max(placementBands.length),
  scores: z.object({
    A1: placementScore,
    A2: placementScore,
    B1: placementScore,
    B2: placementScore,
    C1: placementScore,
    C2: placementScore,
  }),
  showPicker: z.boolean(),
  readingPreferred: z.boolean(),
  attempt: z.number().int().nonnegative(),
  bandModes: z.record(z.string(), z.boolean()),
});

const focusable =
  "outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

function PlacementPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const setFloor = useProgress((s) => s.setFloor);
  const voiceStatus = usePtVoiceStatus();
  const engine = useProgress((s) => s.ttsEngine);
  const online = useOnline();
  const noVoice = voiceStatus === "none" && !(engine === "cloud" && online);
  const [restored] = useState(() =>
    search.fresh ? null : loadSessionValue(PLACEMENT_DRAFT_KEY, placementDraftSchema),
  );
  const [bandIndex, setBandIndex] = useState(restored?.bandIndex ?? 0);
  const [scores, setScores] = useState<Partial<Record<CefrLevel, number>>>(
    restored?.scores ?? {},
  );
  const [showPicker, setShowPicker] = useState(restored?.showPicker ?? false);
  const [readingPreferred, setReadingPreferred] = useState(restored?.readingPreferred ?? false);
  const [attempt, setAttempt] = useState(restored?.attempt ?? 0);
  const resultRef = useRef<HTMLHeadingElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const [bandModes, setBandModes] = useState<Record<number, boolean>>(() => {
    const modes: Record<number, boolean> = { ...restored?.bandModes };
    const index = restored?.bandIndex ?? 0;
    if (!(index in modes)) {
      modes[index] = readingPreferred || noVoice || voiceStatus === "loading";
    }
    return modes;
  });
  const useReading =
    bandModes[bandIndex] ?? (readingPreferred || noVoice || voiceStatus === "loading");

  const running = bandIndex < placementBands.length;
  const band = placementBands[bandIndex];
  const full = { ...ALL_ZERO, ...scores };
  const recommended = recommendLevel(full);
  const meta = levels.find((l) => l.id === recommended)!;
  const fromOnboarding = search.from === "onboarding";

  useEffect(() => {
    if (search.fresh) {
      void navigate({
        to: "/placement",
        search: { from: search.from, fresh: false },
        replace: true,
      });
    }
  }, [navigate, search.from, search.fresh]);

  useEffect(() => {
    saveSessionValue(PLACEMENT_DRAFT_KEY, {
      bandIndex,
      scores,
      showPicker,
      readingPreferred,
      attempt,
      bandModes,
    });
  }, [bandIndex, scores, showPicker, readingPreferred, attempt, bandModes]);

  function finishBand(correct: number) {
    const level = band.level;
    const nextIndex = bandIndex + 1;
    setScores((prev) => ({ ...prev, [level]: correct }));
    setBandModes((prev) => ({
      ...prev,
      [nextIndex]: readingPreferred || noVoice || voiceStatus === "loading",
    }));
    setAttempt(0);
    setBandIndex(nextIndex);
  }

  // #328 review: when the learner came from onboarding, return them to onboarding
  // step 2 (persona) instead of Today — otherwise Today's redirect sends them back
  // to onboarding step 1 and the flow loops.
  function exitAfterAccept() {
    if (fromOnboarding) {
      void navigate({ to: "/onboarding", search: { step: 1 } });
    } else {
      void navigate({ to: "/" }).then(() => {
        document.getElementById("today-heading")?.focus();
      });
    }
  }

  // #158: accepting writes floor + floorUpdatedAt (setFloor) and leaves for Today.
  function accept() {
    clearSessionValue(PLACEMENT_DRAFT_KEY);
    setFloor(recommended);
    // ponytail: #158 keeps both. The toast is the sighted line; announce() is the
    // live region. They use the same words, so a screen reader hears it twice.
    announce(`Start level set to ${recommended}.`);
    toast(`Start level set to ${recommended}.`);
    exitAfterAccept();
  }

  // See results replaces the quiz, and Choose another level replaces its button.
  useEffect(() => {
    if (!running) resultRef.current?.focus();
  }, [running]);
  useEffect(() => {
    if (showPicker) pickerRef.current?.focus();
  }, [showPicker]);

  return (
    <DetailScreen
      header={
        <DetailHeader
          back={{
            to: fromOnboarding ? "/onboarding" : "/",
            label: fromOnboarding ? "Back to onboarding" : "Back to Today",
            search: fromOnboarding ? { step: 0 } : undefined,
            onClick: () => clearSessionValue(PLACEMENT_DRAFT_KEY),
          }}
        >
          <h1 className="truncate font-display text-3xl font-medium tracking-tight">
            Placement check
          </h1>
        </DetailHeader>
      }
    >
      {running ? (
        <>
          <p className="mt-2 text-sm text-muted">
            Fifteen quick questions in five short bands, about five minutes. Answer what you know —
            there is no timer.
          </p>
          <p className="mt-6 text-xs font-medium uppercase tracking-wider text-accent">
            {band.level} · Band {bandIndex + 1} of {placementBands.length}
          </p>
          <div className="mt-2">
            {voiceStatus === "loading" && (
              <p role="status" className="mb-3 text-sm text-muted">
                Checking audio availability… Reading questions are used for this band. You can
                restart it with listening questions when audio is ready.
              </p>
            )}
            <QuizBlock
              key={`${band.level}:${bandIndex}:${attempt}`}
              questions={placementQuestions(band, useReading)}
              onFinished={finishBand}
              lastLabel={bandIndex === placementBands.length - 1 ? "See results" : "Next band"}
              autoFocusOnMount={bandIndex > 0}
            />
            {voiceStatus !== "loading" && (!noVoice || !useReading) && (
              <Button
                type="button"
                variant="ghost"
                className="mt-3 w-full"
                onClick={() => {
                  const next = !useReading;
                  setReadingPreferred(next);
                  setBandModes((prev) => ({ ...prev, [bandIndex]: next }));
                  setAttempt((current) => current + 1);
                  announce(
                    next
                      ? "Reading questions. This band restarts."
                      : "Listening questions. This band restarts.",
                  );
                }}
              >
                {useReading
                  ? "Restart band with listening questions"
                  : "Restart band with reading questions"}
              </Button>
            )}
          </div>
        </>
      ) : (
        <>
          <p className="mt-2 text-sm text-muted">Your recommended start level.</p>
          <div className="mt-4 rounded-[var(--radius-lg)] bg-surface p-5 shadow-[var(--shadow-border)]">
            <h2
              ref={resultRef}
              tabIndex={-1}
              className={cn("font-display text-4xl font-medium", focusable)}
            >
              {recommended}
            </h2>
            <p className="mt-1 font-medium">{meta.title}</p>
            <p className="mt-1 text-sm text-muted">{meta.blurb}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {placementBands.map((b) => {
                const score = scores[b.level] ?? 0;
                return (
                  <span
                    key={b.level}
                    className={cn(
                      "rounded-[var(--radius-md)] px-2.5 py-1 text-xs font-medium tabular-nums",
                      score >= CLEAR_THRESHOLD
                        ? "bg-success text-success-fg"
                        : "bg-soft text-muted",
                    )}
                  >
                    {b.level} · {score}/{PLACEMENT_PER_BAND}
                  </span>
                );
              })}
            </div>
          </div>

          {showPicker ? (
            <div
              ref={pickerRef}
              role="group"
              aria-labelledby="placement-level-label"
              tabIndex={-1}
              className={cn("mt-6", focusable)}
            >
              <StartLevelPicker label="Start from" labelId="placement-level-label" />
              <Button asChild variant="outline" className="mt-4 w-full">
                <Link
                  to={fromOnboarding ? "/onboarding" : "/"}
                  search={fromOnboarding ? { step: 1 } : undefined}
                  onClick={() => clearSessionValue(PLACEMENT_DRAFT_KEY)}
                  className="no-underline"
                >
                  Done
                </Link>
              </Button>
            </div>
          ) : (
            <div className="mt-6 flex flex-col gap-2">
              <Button className="w-full" onClick={accept}>
                Start at {recommended}
                <ArrowRight />
              </Button>
              <Button variant="outline" className="w-full" onClick={() => setShowPicker(true)}>
                Choose another level
              </Button>
            </div>
          )}

          <p className="mt-4 text-sm text-subtle">
            Today will offer the next unfinished lesson from this level up. You can retake the check
            any time from You.
          </p>
        </>
      )}
    </DetailScreen>
  );
}
