import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, MessageCircle } from "lucide-react";
import { useEffect } from "react";
import { DetailHeader, DetailScreen } from "@/components/detail-header";
import { DialogueView } from "@/components/dialogue";
import { OnlineOnly } from "@/components/online-only";
import { Pt } from "@/components/pt";
import { getLesson, getScriptedScene, speakScenarios } from "@/data/curriculum";
import { useProgress } from "@/lib/progress-store";

export const Route = createFileRoute("/scene/$id")({ component: ScenePage });

function ScenePage() {
  const { id } = Route.useParams();
  const setLastActive = useProgress((s) => s.setLastActive);
  const found = getScriptedScene(id);

  // #333: record this scene as the last active content item for the Today "Continue" card.
  useEffect(() => {
    if (found) setLastActive("scene", id);
  }, [setLastActive, found, id]);
  if (!found) {
    return (
      <DetailScreen header={<DetailHeader back={{ to: "/practice", label: "Back to Practice" }} />}>
        <p>Scene not found.</p>
      </DetailScreen>
    );
  }
  const { scene, kind } = found;
  const lesson = getLesson(scene.lessonId);
  const scenario = scene.scenarioId
    ? speakScenarios.find((s) => s.id === scene.scenarioId)
    : undefined;

  return (
    <DetailScreen
      header={
        <DetailHeader back={{ to: "/practice", label: "Back to Practice" }}>
          <p className="truncate text-xs font-medium uppercase tracking-wider text-accent">
            <Pt>
              {kind === "travel"
                ? "Cenas de viagem"
                : kind === "social"
                  ? "Cenas sociais"
                  : "Cenas de serviço"}
            </Pt>{" "}
            · {scene.level}
            {scenario?.register ? (
              <>
                {" "}
                · <Pt>{scenario.register}</Pt>
              </>
            ) : (
              ""
            )}{" "}
            · {scene.minutes} min
          </p>
          <h1 className="truncate font-display text-2xl font-medium tracking-tight">
            <Pt>{scene.titlePt}</Pt>
          </h1>
          <p className="truncate text-sm text-muted">
            {scene.title} · {scene.partner}
          </p>
        </DetailHeader>
      }
    >
      <DialogueView setting={scene.setting} lines={scene.lines} image={scene.image} />

      {lesson && (
        <Link
          to="/lesson/$id"
          params={{ id: lesson.id }}
          className="mt-6 flex items-start gap-3 rounded-[var(--radius-lg)] bg-surface p-4 no-underline shadow-[var(--shadow-border)] transition-shadow duration-[var(--motion-quick)] hover:shadow-[var(--shadow-border-hover)]"
        >
          <BookOpen className="mt-0.5 size-5 shrink-0 text-accent" />
          <span className="min-w-0">
            <span className="block text-xs font-medium uppercase tracking-wider text-accent">
              Lesson · {lesson.level}
            </span>
            <span className="mt-1 block font-display text-xl font-medium text-fg">
              <Pt>{lesson.titlePt}</Pt>
            </span>
            <span className="mt-1 block text-sm text-muted">
              Learn the words — finish it and they join Palavras.
            </span>
          </span>
        </Link>
      )}

      {scenario && (
        <OnlineOnly feature="conversas" placement="corner" onAccent>
          <Link
            to="/speak/$id"
            params={{ id: scenario.id }}
            className="mt-3 flex items-start gap-3 rounded-[var(--radius-lg)] bg-accent p-4 text-accent-fg no-underline"
          >
            <MessageCircle className="mt-0.5 size-5 shrink-0 [&]:text-accent-fg/70" />
            <span className="min-w-0">
              <span className="block text-xs font-medium uppercase tracking-wider text-accent-fg/80">
                Conversas · {scenario.level} · {scenario.minutes} min
              </span>
              <span className="mt-1 block font-display text-xl font-medium">Practice it live</span>
              <span className="mt-1 block text-sm text-accent-fg/80">
                <Pt>{scenario.titlePt}</Pt> with {scenario.partner} — needs internet.
              </span>
            </span>
          </Link>
        </OnlineOnly>
      )}
    </DetailScreen>
  );
}
