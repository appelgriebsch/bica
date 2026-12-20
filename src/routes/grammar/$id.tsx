import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { DetailHeader, DetailScreen } from "@/components/detail-header";
import { DoneCard } from "@/components/lesson-player";
import { Pt } from "@/components/pt";
import { PortugalNote } from "@/components/portugal-note";
import { QuizBlock } from "@/components/quiz-block";
import { SpeakButton } from "@/components/speak-button";
import { Button } from "@/components/ui/button";
import { getGrammar, grammarDrills } from "@/data/curriculum";
import type { GrammarDrill } from "@/data/types";
import { persistCompletion } from "@/lib/record-progress";

export const Route = createFileRoute("/grammar/$id")({ component: GrammarPage });

function GrammarPage() {
  const { id } = Route.useParams();
  const drill = getGrammar(id);
  if (!drill) {
    return (
      <main className="p-6">
        <p>Drill not found.</p>
        <Link to="/grammar" className="text-accent">
          Back
        </Link>
      </main>
    );
  }
  return <GrammarPlayer key={drill.id} drill={drill} />;
}

function GrammarPlayer({ drill }: { drill: GrammarDrill }) {
  const [phase, setPhase] = useState<"intro" | "quiz" | "done">("intro");
  const [correct, setCorrect] = useState(0);
  const next = grammarDrills[grammarDrills.findIndex((d) => d.id === drill.id) + 1];

  function finish(n: number) {
    setCorrect(n);
    persistCompletion(drill.id, n, drill.quiz.length);
    setPhase("done");
  }

  return (
    <DetailScreen
      header={
        <DetailHeader
          back={{ to: "/grammar", label: "Back" }}
          eyebrow={
            <>
              {drill.level} · <Pt>Gramática</Pt>
            </>
          }
          title={<Pt>{drill.titlePt}</Pt>}
          meta={`${drill.minutes} min`}
        />
      }
    >
      {phase === "done" ? (
        <DoneCard titlePt={drill.titlePt} correct={correct} total={drill.quiz.length}>
          {next && (
            <Button asChild>
              <Link to="/grammar/$id" params={{ id: next.id }}>
                Next drill
              </Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link to="/grammar">Grammar</Link>
          </Button>
        </DoneCard>
      ) : phase === "quiz" ? (
        <QuizBlock questions={drill.quiz} onFinished={(n) => finish(n)} />
      ) : (
        <article>
          <p className="text-xs font-medium uppercase tracking-wider text-accent">
            {drill.level} · {drill.focus}
          </p>
          <h1 className="mt-2 font-display text-3xl font-medium tracking-tight">{drill.title}</h1>
          <p className="mt-3 text-muted">{drill.body}</p>

          <ul className="mt-6 space-y-2">
            {drill.examples.map((ex) => (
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

          {drill.ptNote && <PortugalNote note={drill.ptNote} />}

          <Button className="mt-8 w-full" onClick={() => setPhase("quiz")}>
            Start the drill
          </Button>
        </article>
      )}
    </DetailScreen>
  );
}
