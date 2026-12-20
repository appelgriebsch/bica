import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { DetailHeader, DetailScreen } from "@/components/detail-header";
import { DoneCard } from "@/components/lesson-player";
import { Pt } from "@/components/pt";
import { QuizBlock } from "@/components/quiz-block";
import { VerbCard } from "@/components/verb-table";
import { Button } from "@/components/ui/button";
import { getVerbDesk, verbDesks } from "@/data/curriculum";
import type { VerbDesk } from "@/data/types";
import { persistCompletion } from "@/lib/record-progress";

export const Route = createFileRoute("/verbs/$id")({ component: VerbPage });

function VerbPage() {
  const { id } = Route.useParams();
  const desk = getVerbDesk(id);
  if (!desk) {
    return (
      <main className="p-6">
        <p>Desk not found.</p>
        <Link to="/verbs" className="text-accent">
          Back
        </Link>
      </main>
    );
  }
  return <VerbPlayer key={desk.id} desk={desk} />;
}

function VerbPlayer({ desk }: { desk: VerbDesk }) {
  const [phase, setPhase] = useState<"intro" | "quiz" | "done">("intro");
  const [correct, setCorrect] = useState(0);
  const next = verbDesks[verbDesks.findIndex((d) => d.id === desk.id) + 1];

  function finish(n: number) {
    setCorrect(n);
    persistCompletion(desk.id, n, desk.quiz.length);
    setPhase("done");
  }

  return (
    <DetailScreen
      header={
        <DetailHeader
          back={{ to: "/verbs", label: "Back" }}
          eyebrow={
            <>
              {desk.level} · <Pt>Verbos</Pt>
            </>
          }
          title={<Pt>{desk.titlePt}</Pt>}
          meta={`${desk.minutes} min`}
        />
      }
    >
      {phase === "done" ? (
        <DoneCard titlePt={desk.titlePt} correct={correct} total={desk.quiz.length}>
          {next && (
            <Button asChild>
              <Link to="/verbs/$id" params={{ id: next.id }}>
                Next desk
              </Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link to="/verbs">
              <Pt>Verbos</Pt>
            </Link>
          </Button>
        </DoneCard>
      ) : phase === "quiz" ? (
        <QuizBlock questions={desk.quiz} onFinished={(n) => finish(n)} />
      ) : (
        <article>
          <p className="text-xs font-medium uppercase tracking-wider text-accent">
            {desk.level} · {desk.focus}
          </p>
          <h1 className="mt-2 font-display text-3xl font-medium tracking-tight">{desk.title}</h1>
          <p className="mt-3 text-muted">{desk.body}</p>
          <p className="mt-2 text-sm text-subtle">ele/você take the same form. eles/vocês too.</p>

          <div className="mt-6 space-y-3">
            {desk.verbs.map((v) => (
              <VerbCard key={v.inf} verb={v} />
            ))}
          </div>

          <Button className="mt-8 w-full" onClick={() => setPhase("quiz")}>
            Start the drill
          </Button>
        </article>
      )}
    </DetailScreen>
  );
}
