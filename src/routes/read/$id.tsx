import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { DetailHeader, DetailScreen } from "@/components/detail-header";
import { DoneCard } from "@/components/lesson-player";
import { OnlineOnly } from "@/components/online-only";
import { Pt } from "@/components/pt";
import { PortugalNote } from "@/components/portugal-note";
import { QuizBlock } from "@/components/quiz-block";
import { SpeakButton } from "@/components/speak-button";
import { Button } from "@/components/ui/button";
import { getReading, readingPieces } from "@/data/curriculum";
import type { ReadingPiece, ReadingTask } from "@/data/types";
import { useProgress } from "@/lib/progress-store";
import { persistCompletion } from "@/lib/record-progress";
import { loadSessionValue, saveSessionValue } from "@/lib/session-storage";
import { READ_RATE } from "@/lib/tts";

const taskDraftSchema = z.object({
  draft: z.string().max(20_000),
  showModel: z.boolean(),
  checked: z.record(z.string(), z.boolean()),
});

export const Route = createFileRoute("/read/$id")({ component: ReadPage });

function ReadPage() {
  const { id } = Route.useParams();
  const piece = getReading(id);
  if (!piece) {
    return (
      <main className="p-6">
        <p>Page not found.</p>
        <Link to="/practice" className="text-accent">
          Back
        </Link>
      </main>
    );
  }
  return <ReadPlayer key={piece.id} piece={piece} />;
}

function ReadPlayer({ piece }: { piece: ReadingPiece }) {
  const setLastActive = useProgress((s) => s.setLastActive);
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const [phase, setPhase] = useState<"read" | "quiz" | "done">("read");
  const [correct, setCorrect] = useState(0);
  const next = readingPieces[readingPieces.findIndex((p) => p.id === piece.id) + 1];

  // #333: record this reading piece as the last active content item for the Today "Continue" card.
  useEffect(() => {
    setLastActive("reading", piece.id);
  }, [setLastActive, piece.id]);

  function finish(n: number) {
    setCorrect(n);
    persistCompletion(piece.id, n, piece.quiz.length);
    setPhase("done");
  }

  return (
    <DetailScreen
      header={
        <DetailHeader
          back={{ to: "/practice", label: "Back" }}
          eyebrow={`${piece.level} · ${piece.source}`}
          title={<Pt>{piece.titlePt}</Pt>}
          meta={`${piece.minutes} min`}
        />
      }
    >
      {phase === "done" ? (
        <DoneCard titlePt={piece.titlePt} correct={correct} total={piece.quiz.length}>
          {next && (
            <Button asChild>
              <Link to="/read/$id" params={{ id: next.id }}>
                Next page
              </Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link to="/practice">Practice</Link>
          </Button>
        </DoneCard>
      ) : phase === "quiz" ? (
        <QuizBlock questions={piece.quiz} onFinished={(n) => finish(n)} />
      ) : (
        <article>
          <p className="text-xs font-medium uppercase tracking-wider text-accent">
            {piece.kind} · tap a paragraph for English
          </p>
          <h1 className="mt-2 font-display text-3xl font-medium tracking-tight">{piece.title}</h1>

          <div className="mt-6 space-y-3">
            {piece.paragraphs.map((p, i) => {
              const shown = Boolean(open[i]);
              return (
                <div
                  key={p.pt}
                  className="rounded-[var(--radius-lg)] bg-surface p-4 shadow-[var(--shadow-border)]"
                >
                  <button
                    type="button"
                    onClick={() => setOpen((s) => ({ ...s, [i]: !s[i] }))}
                    className="block w-full min-w-0 text-left"
                  >
                    <p className="font-display text-xl leading-relaxed">
                      <Pt>{p.pt}</Pt>
                    </p>
                  </button>
                  {shown && <p className="mt-3 text-sm text-muted">{p.en}</p>}
                  <SpeakButton text={p.pt} rate={READ_RATE} layout="footer" />
                </div>
              );
            })}
          </div>

          {piece.notes.length > 0 && (
            <section className="mt-6">
              <h2 className="text-xs font-medium uppercase tracking-wider text-accent">Notes</h2>
              <ul className="mt-2 divide-y divide-border rounded-[var(--radius-md)] bg-surface shadow-[var(--shadow-border)]">
                {piece.notes.map((n) => (
                  <li key={n.pt} className="px-3 py-2">
                    <p className="font-medium">
                      <Pt>{n.pt}</Pt>
                    </p>
                    <p className="text-sm text-muted">{n.en}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {piece.ptNote && <PortugalNote note={piece.ptNote} />}

          {piece.task && <TaskBlock task={piece.task} draftKey={piece.id} />}

          <Button className="mt-8 w-full" onClick={() => setPhase("quiz")}>
            Check what stuck
          </Button>
        </article>
      )}
    </DetailScreen>
  );
}

/** #178 (gap P1, plan #210): written-task block — prompt, local-only draft textarea,
 * model-answer reveal with Speak, self-check checklist. No network or AI:
 * the draft stays on this device. */
export function TaskBlock({
  task,
  draftKey,
  onCheckedChange,
}: {
  task: ReadingTask;
  draftKey: string;
  /** #226: the CIPLE set reads self-check progress to name the weaker part. */
  onCheckedChange?: (done: number, total: number) => void;
}) {
  const key = `bica.reading-draft.v1:${draftKey}`;
  const [restored] = useState(() => loadSessionValue(key, taskDraftSchema));
  const [draft, setDraft] = useState(restored?.draft ?? "");
  const [showModel, setShowModel] = useState(restored?.showModel ?? false);
  const [checked, setChecked] = useState<Record<number, boolean>>(restored?.checked ?? {});
  const words = draft.trim() ? draft.trim().split(/\s+/).length : 0;

  useEffect(() => {
    saveSessionValue(key, { draft, showModel, checked });
  }, [key, draft, showModel, checked]);
  return (
    <section className="mt-6 rounded-[var(--radius-lg)] bg-surface p-4 shadow-[var(--shadow-border)]">
      <p className="text-xs font-medium uppercase tracking-wider text-accent">
        <Pt>{task.practiceLabel}</Pt>
      </p>
      <p className="mt-2 font-display text-xl leading-relaxed">
        <Pt>{task.prompt.pt}</Pt>
      </p>
      <p className="mt-1 text-sm text-muted">{task.prompt.en}</p>
      <textarea
        lang="pt-PT"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        rows={6}
        aria-label="A sua mensagem"
        placeholder="Escreva aqui a sua mensagem…"
        className="mt-3 w-full rounded-[var(--radius-md)] border border-border bg-bg p-3 text-base text-fg"
      />
      <p className="mt-1 text-xs tabular-nums text-subtle">
        {task.minWords !== undefined && task.maxWords !== undefined
          ? `${words} / ${task.minWords}–${task.maxWords} palavras`
          : `${words} palavras`}
      </p>
      <Button variant="outline" className="mt-3" onClick={() => setShowModel((s) => !s)}>
        {showModel ? "Hide model answer" : "Show model answer"}
      </Button>
      {showModel && (
        <div className="mt-3 rounded-[var(--radius-md)] border border-border p-3">
          <p className="font-display text-lg leading-relaxed">
            <Pt>{task.model.pt}</Pt>
          </p>
          <p className="mt-2 text-sm text-muted">{task.model.en}</p>
          <SpeakButton text={task.model.pt} rate={READ_RATE} layout="footer" />
        </div>
      )}
      <ul className="mt-4 space-y-1">
        {task.checklist.map((c, i) => (
          <li key={c.pt}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-[var(--radius-md)] px-2 py-1 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-[var(--color-accent)]"
                checked={Boolean(checked[i])}
                onChange={() =>
                  setChecked((s) => {
                    const next = { ...s, [i]: !s[i] };
                    onCheckedChange?.(
                      Object.values(next).filter(Boolean).length,
                      task.checklist.length,
                    );
                    return next;
                  })
                }
              />
              <span>
                <Pt className="block font-medium">{c.pt}</Pt>
                <span className="block text-xs text-muted">{c.en}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {task.scenarioId && (
        <OnlineOnly feature="conversas" dim={false}>
          <Link
            to="/speak/$id"
            params={{ id: task.scenarioId }}
            className="mt-4 flex min-h-11 w-full items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface px-4 py-2 text-sm font-medium text-fg no-underline shadow-[var(--shadow-border)]"
          >
            Review it live in Conversas
          </Link>
        </OnlineOnly>
      )}
    </section>
  );
}
