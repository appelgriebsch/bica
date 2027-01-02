import { Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { z } from "zod";
import { DetailHeader, DetailScreen } from "@/components/detail-header";
import { DialogueView } from "@/components/dialogue";
import { Pt } from "@/components/pt";
import { LevelComplete } from "@/components/level-complete";
import { PortugalNote } from "@/components/portugal-note";
import { QuizBlock } from "@/components/quiz-block";
import { SpeakButton } from "@/components/speak-button";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { getLesson, newlyCompletedLevel, nextLesson } from "@/data/curriculum";
import type { CefrLevel, Lesson, LessonSection } from "@/data/types";
import { persistCompletion } from "@/lib/record-progress";
import { useProgress } from "@/lib/progress-store";
import { clearSessionValue, loadSessionValue, saveSessionValue } from "@/lib/session-storage";

const LESSON_DRAFT_KEY = "bica.lesson.draft.v1";
const lessonDraftSchema = z.object({
  id: z.string().min(1).max(128),
  step: z.number().int().nonnegative(),
});

export function LessonPlayer({ id }: { id: string }) {
  const lesson = getLesson(id);
  if (!lesson) {
    return (
      <div className="p-6">
        <p>Lesson not found.</p>
        <Link to="/path" className="text-accent">
          Back to path
        </Link>
      </div>
    );
  }
  return <Player key={lesson.id} lesson={lesson} />;
}

function Player({ lesson }: { lesson: Lesson }) {
  const setLastActive = useProgress((s) => s.setLastActive);
  const steps = useMemo(() => [...lesson.sections, { type: "quiz" as const }], [lesson]);
  const [restored] = useState(() => loadSessionValue(LESSON_DRAFT_KEY, lessonDraftSchema));
  const [step, setStep] = useState(() =>
    restored?.id === lesson.id ? Math.min(restored.step, steps.length - 1) : 0,
  );
  const [correctCount, setCorrectCount] = useState(0);
  const [done, setDone] = useState(false);
  const [levelUp, setLevelUp] = useState<CefrLevel | null>(null);

  // #333: record this lesson as the last active content item for the Today "Continue" card.
  useEffect(() => {
    setLastActive("lesson", lesson.id);
  }, [setLastActive, lesson.id]);

  useEffect(() => {
    if (done) {
      clearSessionValue(LESSON_DRAFT_KEY);
      return;
    }
    saveSessionValue(LESSON_DRAFT_KEY, { id: lesson.id, step });
  }, [done, lesson.id, step]);

  const totalSteps = steps.length;
  const current = steps[step];
  const pct = done ? 100 : Math.round((step / totalSteps) * 100);

  function goNext() {
    if (step < totalSteps - 1) setStep((s) => s + 1);
  }

  function finishQuiz(finalCorrect: number) {
    clearSessionValue(LESSON_DRAFT_KEY);
    const unlocked = newlyCompletedLevel(lesson.id, useProgress.getState().completed);
    setCorrectCount(finalCorrect);
    persistCompletion(lesson.id, finalCorrect, lesson.quiz.length);
    setLevelUp(unlocked);
    setDone(true);
  }

  const nxt = nextLesson(lesson.id);

  return (
    <DetailScreen
      header={
        <DetailHeader back={{ to: "/path", label: "Close lesson" }} meta={`${lesson.minutes} min`}>
          <p className="truncate text-xs font-medium text-muted">
            {levelUp ? (
              <>
                {levelUp} · <Pt>Concluído</Pt>
              </>
            ) : (
              <>
                {lesson.level} · <Pt>{lesson.titlePt}</Pt>
              </>
            )}
          </p>
          <Progress
            value={pct}
            className="mt-1"
            label={`Lesson progress: ${done ? totalSteps : step + 1} of ${totalSteps} steps`}
          />
        </DetailHeader>
      }
      footer={
        !done && current?.type !== "quiz" ? (
          <div className="sticky bottom-0 border-t border-border bg-bg/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="mx-auto flex max-w-2xl gap-2">
              {step > 0 && (
                <Button variant="outline" onClick={() => setStep((s) => s - 1)}>
                  Back
                </Button>
              )}
              <Button className="ml-auto min-w-32" onClick={goNext}>
                Continue
                <ArrowRight />
              </Button>
            </div>
          </div>
        ) : undefined
      }
    >
      {done ? (
        <DoneCard
          titlePt={lesson.titlePt}
          correct={correctCount}
          total={lesson.quiz.length}
          levelUp={levelUp}
        >
          {levelUp ? undefined : (
            <>
              {nxt && (
                <Button asChild>
                  <Link to="/lesson/$id" params={{ id: nxt.id }}>
                    Next lesson
                    <ArrowRight />
                  </Link>
                </Button>
              )}
              <Button asChild variant="outline">
                <Link to="/path">Path</Link>
              </Button>
            </>
          )}
        </DoneCard>
      ) : current?.type === "quiz" ? (
        <QuizBlock questions={lesson.quiz} onFinished={(n) => finishQuiz(n)} />
      ) : (
        <SectionStep section={current as LessonSection} goals={lesson.goals} />
      )}
    </DetailScreen>
  );
}

function SectionStep({ section, goals }: { section: LessonSection; goals: string[] }) {
  return (
    <>
      <SectionView section={section} />
      {section.type === "intro" && <LessonGoals goals={goals} />}
      {section.ptNote && <PortugalNote note={section.ptNote} />}
    </>
  );
}

function LessonGoals({ goals }: { goals: string[] }) {
  if (goals.length === 0) return null;
  return (
    <section aria-label="Lesson goals" className="mt-5">
      <h2 className="text-sm font-medium">Lesson goals</h2>
      <ul className="mt-2 space-y-1 text-sm text-muted">
        {goals.map((goal) => (
          <li key={goal} className="flex items-start gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-accent" />
            <span>{goal}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SectionView({ section }: { section: LessonSection }) {
  if (section.type === "intro") {
    return (
      <article>
        <p className="text-xs font-medium uppercase tracking-wider text-accent">{section.kicker}</p>
        <h1 className="mt-2 font-display text-3xl font-medium tracking-tight">{section.title}</h1>
        <p className="mt-3 text-muted">{section.body}</p>
        <div className="mt-6 rounded-[var(--radius-xl)] bg-accent p-5 text-accent-fg">
          <div className="flex items-start justify-between gap-2">
            <p className="font-display text-2xl font-medium">
              <Pt>{section.phrase.pt}</Pt>
            </p>
            <SpeakButton text={section.phrase.pt} tone="onAccent" />
          </div>
          <p className="mt-2 text-sm text-accent-fg/80">{section.phrase.en}</p>
        </div>
      </article>
    );
  }

  if (section.type === "vocab") {
    return (
      <article>
        <h2 className="font-display text-2xl font-medium">Words that work</h2>
        <p className="mt-1 text-sm text-muted">Press Speak to hear the example. Say it back.</p>
        <ul className="mt-4 space-y-2">
          {section.items.map((item) => (
            <li
              key={item.pt}
              className="rounded-[var(--radius-lg)] bg-surface p-3 shadow-[var(--shadow-border)]"
            >
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-display text-xl font-medium">
                    <Pt>{item.pt}</Pt>
                  </p>
                  <p className="text-xs text-subtle">{item.hint}</p>
                  <p className="mt-1 text-sm text-muted">{item.en}</p>
                  <p className="mt-2 text-sm">
                    <Pt className="text-fg">{item.examplePt}</Pt>
                    <span className="block text-subtle">{item.exampleEn}</span>
                  </p>
                </div>
                <SpeakButton text={item.examplePt || item.pt} />
              </div>
            </li>
          ))}
        </ul>
      </article>
    );
  }

  if (section.type === "grammar") {
    return (
      <article>
        <h2 className="font-display text-2xl font-medium">{section.title}</h2>
        <p className="mt-3 text-muted">{section.body}</p>
        <ul className="mt-4 space-y-2">
          {section.examples.map((ex) => (
            <li
              key={ex.pt}
              className="flex items-start gap-2 rounded-[var(--radius-md)] bg-surface p-3 shadow-[var(--shadow-border)]"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  <Pt>{ex.pt}</Pt>
                </p>
                <p className="text-sm text-muted">{ex.en}</p>
              </div>
              <SpeakButton text={ex.pt} />
            </li>
          ))}
        </ul>
      </article>
    );
  }

  if (section.type === "dialogue") {
    return <DialogueView heading="A short scene" setting={section.setting} lines={section.lines} />;
  }

  return (
    <article>
      <p className="text-xs font-medium uppercase tracking-wider text-accent">Portugal</p>
      <h2 className="mt-1 font-display text-2xl font-medium">{section.title}</h2>
      <p className="mt-3 text-muted">{section.body}</p>
    </article>
  );
}

export function DoneCard({
  titlePt,
  correct,
  total,
  levelUp,
  children,
}: {
  titlePt: string;
  correct: number;
  total: number;
  levelUp?: CefrLevel | null;
  children?: ReactNode;
}) {
  if (levelUp) {
    return (
      <LevelComplete
        level={levelUp}
        footnote={
          <>
            <Pt>{titlePt}</Pt> · {correct}/{total} on the quiz
          </>
        }
      >
        {children}
      </LevelComplete>
    );
  }
  const pass = total > 0 && correct / total >= 0.6;
  return (
    <article className="flex flex-1 flex-col">
      <div className="grid size-14 place-items-center rounded-full bg-success text-success-fg">
        <Check className="size-6" />
      </div>
      <h1 className="mt-4 font-display text-3xl font-medium">
        {pass ? <Pt>Boa.</Pt> : "Keep the cup warm."}
      </h1>
      <p className="mt-2 text-muted">
        <Pt>{titlePt}</Pt> · {correct}/{total} on the quiz.
        {pass
          ? " That's a solid sip. Come back tomorrow."
          : " Redo whenever you like — it stays open."}
      </p>
      <div className="mt-8 flex flex-col gap-2 sm:flex-row">
        {children}
        <Button asChild variant="ghost">
          <Link to="/">Today</Link>
        </Button>
      </div>
    </article>
  );
}
