import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BookOpen,
  Check,
  Compass,
  GraduationCap,
  Headphones,
  Landmark,
  MessageCircle,
  PenLine,
  RotateCcw,
  Users,
  WholeWord,
} from "lucide-react";
import { OnlineOnly } from "@/components/online-only";
import { Pt } from "@/components/pt";
import { AppShell } from "@/components/app-shell";
import { ProgressLoading } from "@/components/progress-state";
import {
  dueVocabCount,
  firstIncompleteOf,
  getLesson,
  grammarDrills,
  isLevelComplete,
  levels,
  radioBulletins,
  readingPieces,
  speakScenarios,
  serviceScenes,
  socialScenes,
  travelScenes,
  verbDesks,
  workingLevel,
} from "@/data/curriculum-meta";
import { useProgress } from "@/lib/progress-store";
import { useStoreReady } from "@/lib/transfer-merge";
import { cn, todayKey } from "@/lib/utils";

export const Route = createFileRoute("/practice")({ component: PracticePage });

function PracticePage() {
  const store = useProgress();
  const ready = useStoreReady();
  const { completed, cards, savedWords, floor } =
    ready === "ok" ? store : useProgress.getInitialState();
  const doneIds = new Set(Object.keys(completed));
  const level = workingLevel(doneIds, floor);
  const nextRadio = firstIncompleteOf(radioBulletins, doneIds, level);
  const nextRead = firstIncompleteOf(readingPieces, doneIds, level);
  const nextGram = firstIncompleteOf(grammarDrills, doneIds, level);
  const nextVerb = firstIncompleteOf(verbDesks, doneIds, level);
  const radioDone = radioBulletins.filter((b) => doneIds.has(b.id)).length;
  const readDone = readingPieces.filter((p) => doneIds.has(p.id)).length;
  const gramDone = grammarDrills.filter((d) => doneIds.has(d.id)).length;
  const verbDone = verbDesks.filter((d) => doneIds.has(d.id)).length;
  const dueCount = dueVocabCount(
    Object.keys(completed),
    cards,
    todayKey(),
    undefined,
    savedWords,
  );
  const cipleUnlocked = isLevelComplete(completed, "A2");
  const depleB1Unlocked = isLevelComplete(completed, "B1");
  const depleC1Unlocked = isLevelComplete(completed, "C1");

  return (
    <AppShell>
      <h1 className="font-display text-3xl font-medium tracking-tight">Practice</h1>
      <p className="mt-2 text-muted">
        The path teaches. This page is the country, grouped by skill: listen, read, speak, review.
      </p>

      {ready === "loading" && <ProgressLoading />}

      <section aria-label="Listen" className="mt-6">
        <h2 className="flex items-center gap-2 font-display text-2xl font-medium">
          <Headphones className="size-6 text-accent" />
          Listen
        </h2>
        <ul className="mt-3 grid gap-3">
          <li>
            <Link
              to="/listen/$id"
              params={{ id: nextRadio.id }}
              className="block overflow-hidden rounded-[var(--radius-lg)] bg-surface no-underline shadow-[var(--shadow-border)] transition-shadow duration-[var(--motion-quick)] hover:shadow-[var(--shadow-border-hover)]"
            >
              <div className="flex">
                <img
                  src="/scenes/radio.jpg"
                  alt=""
                  className="scene hidden h-32 w-28 shrink-0 object-cover sm:block"
                />
                <div className="flex flex-1 items-start gap-3 p-4">
                  <Headphones className="mt-0.5 size-5 shrink-0 text-accent" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium uppercase tracking-wider text-accent">
                      {ready === "ok" ? radioDone : "–"}/{radioBulletins.length} bulletins
                    </p>
                    <h3 className="mt-1 font-display text-xl font-medium">
                      <Pt>Rádio</Pt>
                    </h3>
                    <p className="mt-1 text-sm text-muted">
                      {nextRadio.station}: <Pt>{nextRadio.titlePt}</Pt>. {nextRadio.minutes}{" "}
                      minutes, with Ditado dictation on the selected voice.
                    </p>
                  </div>
                </div>
              </div>
            </Link>
          </li>
        </ul>
        <h3 className="mt-6 font-display text-xl font-medium">Bulletins</h3>
        <ul className="mt-3 grid gap-2">
          {radioBulletins.map((b) => (
            <li key={b.id}>
              <Link
                to="/listen/$id"
                params={{ id: b.id }}
                className="flex items-center gap-3 rounded-[var(--radius-md)] bg-surface px-3 py-3 no-underline shadow-[var(--shadow-border)]"
              >
                <span
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-[var(--radius-sm)]",
                    doneIds.has(b.id) ? "bg-success text-success-fg" : "bg-soft text-accent",
                  )}
                >
                  {doneIds.has(b.id) ? (
                    <Check className="size-4" />
                  ) : (
                    <Headphones className="size-4" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-fg">
                    <Pt>{b.titlePt}</Pt>
                  </span>
                  <span className="block text-xs text-subtle">
                    {b.level} · {b.station} · {b.minutes} min
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Read" className="mt-10">
        <h2 className="flex items-center gap-2 font-display text-2xl font-medium">
          <BookOpen className="size-6 text-accent" />
          Read
        </h2>
        <ul className="mt-3 grid gap-3">
          <li>
            <Link
              to="/read/$id"
              params={{ id: nextRead.id }}
              className="block overflow-hidden rounded-[var(--radius-lg)] bg-surface no-underline shadow-[var(--shadow-border)] transition-shadow duration-[var(--motion-quick)] hover:shadow-[var(--shadow-border-hover)]"
            >
              <div className="flex">
                <img
                  src="/scenes/books.jpg"
                  alt=""
                  className="scene hidden h-32 w-28 shrink-0 object-cover sm:block"
                />
                <div className="flex flex-1 items-start gap-3 p-4">
                  <BookOpen className="mt-0.5 size-5 shrink-0 text-accent" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium uppercase tracking-wider text-accent">
                      {ready === "ok" ? readDone : "–"}/{readingPieces.length} pages
                    </p>
                    <h3 className="mt-1 font-display text-xl font-medium">
                      <Pt>Uma página</Pt>
                    </h3>
                    <p className="mt-1 text-sm text-muted">
                      <Pt>{nextRead.titlePt}</Pt> — {nextRead.source}.
                    </p>
                  </div>
                </div>
              </div>
            </Link>
          </li>
        </ul>
        <h3 className="mt-6 font-display text-xl font-medium">Pages</h3>
        <ul className="mt-3 grid gap-2">
          {readingPieces.map((p) => (
            <li key={p.id}>
              <Link
                to="/read/$id"
                params={{ id: p.id }}
                className="flex items-center gap-3 rounded-[var(--radius-md)] bg-surface px-3 py-3 no-underline shadow-[var(--shadow-border)]"
              >
                <span
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-[var(--radius-sm)]",
                    doneIds.has(p.id) ? "bg-success text-success-fg" : "bg-soft text-accent",
                  )}
                >
                  {doneIds.has(p.id) ? (
                    <Check className="size-4" />
                  ) : (
                    <BookOpen className="size-4" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-fg">
                    <Pt>{p.titlePt}</Pt>
                  </span>
                  <span className="block text-xs text-subtle">
                    {p.level} · {p.minutes} min
                    {p.kind === "task" && (
                      <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-fg">
                        <Pt>escrita</Pt>
                      </span>
                    )}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Speak" className="mt-10">
        <h2 className="flex items-center gap-2 font-display text-2xl font-medium">
          <MessageCircle className="size-6 text-accent" />
          Speak
        </h2>
        <ul className="mt-3 grid gap-3">
          <li>
            <OnlineOnly feature="conversas" placement="corner" onAccent>
              <Link
                to="/speak"
                className="flex items-start gap-3 rounded-[var(--radius-lg)] bg-accent p-4 text-accent-fg no-underline"
              >
                <MessageCircle className="mt-0.5 size-5 shrink-0 [&]:text-accent-fg/70" />
                <span>
                  <span className="block text-xs font-medium uppercase tracking-wider text-accent-fg/80">
                    {speakScenarios.length} scenes
                  </span>
                  <span className="mt-1 block font-display text-xl font-medium">
                    <Pt>Conversas</Pt>
                  </span>
                  <span className="mt-1 block text-sm text-accent-fg/80">
                    Café, tickets, family lunch — a Lisbon partner.
                  </span>
                </span>
              </Link>
            </OnlineOnly>
          </li>
        </ul>

        <h3 className="mt-6 font-display text-xl font-medium">
          <Pt>Cenas de viagem</Pt>
        </h3>
        <p className="mt-1 text-sm text-muted">
          Travel scenes. The text and sound work offline; the live partner needs internet.
        </p>
        <ul className="mt-3 grid gap-2">
          {travelScenes.map((s) => {
            const lesson = getLesson(s.lessonId);
            return (
              <li key={s.id}>
                <Link
                  to="/scene/$id"
                  params={{ id: s.id }}
                  className="flex items-center gap-3 rounded-[var(--radius-md)] bg-surface px-3 py-3 no-underline shadow-[var(--shadow-border)] transition-shadow duration-[var(--motion-quick)] hover:shadow-[var(--shadow-border-hover)]"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-sm)] bg-soft text-accent sm:hidden">
                    <Compass className="size-4" />
                  </span>
                  <img
                    src={s.image}
                    alt=""
                    className="scene hidden h-12 w-12 shrink-0 rounded-[var(--radius-sm)] object-cover sm:block"
                  />
                  <span className="min-w-0 flex-1 overflow-hidden">
                    <span className="block truncate font-medium text-fg">
                      <Pt>{s.titlePt}</Pt>
                      <span className="ml-2 hidden font-sans text-sm font-normal text-muted sm:inline">
                        {s.title}
                      </span>
                    </span>
                    <span className="block truncate text-xs text-subtle">
                      {s.level} · {s.minutes} min
                      {lesson ? (
                        <>
                          {" "}
                          · Lesson: <Pt>{lesson.titlePt}</Pt>
                        </>
                      ) : (
                        ""
                      )}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        {socialScenes.length > 0 && (
          <>
            <h3 className="mt-6 font-display text-xl font-medium">
              <Pt>Cenas sociais</Pt>
            </h3>
            <p className="mt-1 text-sm text-muted">
              Family, friends and colleagues, with tu or você. The text and sound work offline; the
              live partner needs internet.
            </p>
            <ul className="mt-3 grid gap-2">
              {socialScenes.map((s) => {
                const lesson = getLesson(s.lessonId);
                const register = speakScenarios.find((sc) => sc.id === s.scenarioId)?.register;
                return (
                  <li key={s.id}>
                    <Link
                      to="/scene/$id"
                      params={{ id: s.id }}
                      className="flex items-center gap-3 rounded-[var(--radius-md)] bg-surface px-3 py-3 no-underline shadow-[var(--shadow-border)] transition-shadow duration-[var(--motion-quick)] hover:shadow-[var(--shadow-border-hover)]"
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-sm)] bg-soft text-accent sm:hidden">
                        <Users className="size-4" />
                      </span>
                      <img
                        src={s.image}
                        alt=""
                        className="scene hidden h-12 w-12 shrink-0 rounded-[var(--radius-sm)] object-cover sm:block"
                      />
                      <span className="min-w-0 flex-1 overflow-hidden">
                        <span className="block truncate font-medium text-fg">
                          <Pt>{s.titlePt}</Pt>
                          <span className="ml-2 hidden font-sans text-sm font-normal text-muted sm:inline">
                            {s.title}
                          </span>
                        </span>
                        <span className="block truncate text-xs text-subtle">
                          {s.level} · {s.minutes} min
                          {register ? (
                            <>
                              {" "}
                              · <Pt>{register}</Pt>
                            </>
                          ) : (
                            ""
                          )}
                          {lesson ? (
                            <>
                              {" "}
                              · Lesson: <Pt>{lesson.titlePt}</Pt>
                            </>
                          ) : (
                            ""
                          )}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {serviceScenes.length > 0 && (
          <>
            <h3 className="mt-6 font-display text-xl font-medium">
              <Pt>Cenas de serviço</Pt>
            </h3>
            <p className="mt-1 text-sm text-muted">
              Public services — the health centre, the post office, the bank. The text and sound
              work offline; the live partner needs internet.
            </p>
            <ul className="mt-3 grid gap-2">
              {serviceScenes.map((s) => {
                const lesson = getLesson(s.lessonId);
                const register = speakScenarios.find((sc) => sc.id === s.scenarioId)?.register;
                return (
                  <li key={s.id}>
                    <Link
                      to="/scene/$id"
                      params={{ id: s.id }}
                      className="flex items-center gap-3 rounded-[var(--radius-md)] bg-surface px-3 py-3 no-underline shadow-[var(--shadow-border)] transition-shadow duration-[var(--motion-quick)] hover:shadow-[var(--shadow-border-hover)]"
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-sm)] bg-soft text-accent sm:hidden">
                        <Landmark className="size-4" />
                      </span>
                      <img
                        src={s.image}
                        alt=""
                        className="scene hidden h-12 w-12 shrink-0 rounded-[var(--radius-sm)] object-cover sm:block"
                      />
                      <span className="min-w-0 flex-1 overflow-hidden">
                        <span className="block truncate font-medium text-fg">
                          <Pt>{s.titlePt}</Pt>
                          <span className="ml-2 hidden font-sans text-sm font-normal text-muted sm:inline">
                            {s.title}
                          </span>
                        </span>
                        <span className="block truncate text-xs text-subtle">
                          {s.level} · {s.minutes} min
                          {register ? (
                            <>
                              {" "}
                              · <Pt>{register}</Pt>
                            </>
                          ) : (
                            ""
                          )}
                          {lesson ? (
                            <>
                              {" "}
                              · Lesson: <Pt>{lesson.titlePt}</Pt>
                            </>
                          ) : (
                            ""
                          )}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <section aria-label="Review" className="mt-10">
        <h2 className="flex items-center gap-2 font-display text-2xl font-medium">
          <RotateCcw className="size-6 text-accent" />
          Review
        </h2>
        <ul className="mt-3 grid gap-3">
          <li>
            <Link
              to="/review"
              className="flex items-start gap-3 rounded-[var(--radius-lg)] bg-surface p-4 no-underline shadow-[var(--shadow-border)]"
            >
              <RotateCcw className="mt-0.5 size-5 shrink-0 text-accent" />
              <span>
                <span className="block text-xs font-medium uppercase tracking-wider text-accent">
                  {ready === "loading"
                    ? "Loading reviews…"
                    : dueCount > 0
                      ? `${dueCount} due`
                      : "None due"}
                </span>
                <span className="mt-1 block font-display text-xl font-medium text-fg">
                  <Pt>Palavras</Pt>
                </span>
                <span className="mt-1 block text-sm text-muted">
                  {ready === "loading"
                    ? "Your saved review queue appears after this device is read."
                    : dueCount > 0
                      ? "Flip, listen, type. Due today, then tomorrow, a week, a month."
                      : "Finish a lesson and new words join the pile."}
                </span>
              </span>
            </Link>
          </li>
          <li>
            <Link
              to="/grammar"
              className="flex items-start gap-3 rounded-[var(--radius-lg)] bg-surface p-4 no-underline shadow-[var(--shadow-border)]"
            >
              <PenLine className="mt-0.5 size-5 shrink-0 text-accent" />
              <span>
                <span className="block text-xs font-medium uppercase tracking-wider text-accent">
                  {ready === "ok" ? gramDone : "–"}/{grammarDrills.length} drills
                </span>
                <span className="mt-1 block font-display text-xl font-medium text-fg">
                  <Pt>Gramática</Pt>
                </span>
                <span className="mt-1 block text-sm text-muted">
                  {nextGram.level}: <Pt>{nextGram.titlePt}</Pt>. At least three drills on every
                  level, {nextGram.minutes} min each.
                </span>
              </span>
            </Link>
          </li>
          <li>
            <Link
              to="/verbs"
              className="flex items-start gap-3 rounded-[var(--radius-lg)] bg-surface p-4 no-underline shadow-[var(--shadow-border)]"
            >
              <WholeWord className="mt-0.5 size-5 shrink-0 text-accent" />
              <span>
                <span className="block text-xs font-medium uppercase tracking-wider text-accent">
                  {ready === "ok" ? verbDone : "–"}/{verbDesks.length} desks
                </span>
                <span className="mt-1 block font-display text-xl font-medium text-fg">
                  <Pt>Verbos</Pt>
                </span>
                <span className="mt-1 block text-sm text-muted">
                  {nextVerb.level}: <Pt>{nextVerb.titlePt}</Pt>. Persons, then a quiz. Present
                  through will, would, and if.
                </span>
              </span>
            </Link>
          </li>
        </ul>

        <h3 className="mt-6 font-display text-xl font-medium">Grammar by level</h3>
        <div className="mt-3 space-y-6">
          {levels.map((lv) => {
            const drills = grammarDrills.filter((d) => d.level === lv.id);
            const done = drills.filter((d) => doneIds.has(d.id)).length;
            return (
              <div key={lv.id}>
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-accent">
                  {lv.id} · {ready === "ok" ? done : "–"}/{drills.length}
                </p>
                <ul className="grid min-w-0 gap-2">
                  {drills.map((d) => (
                    <li key={d.id} className="min-w-0">
                      <Link
                        to="/grammar/$id"
                        params={{ id: d.id }}
                        className="flex min-w-0 w-full items-center gap-3 rounded-[var(--radius-md)] bg-surface px-3 py-3 no-underline shadow-[var(--shadow-border)]"
                      >
                        <span
                          className={cn(
                            "grid size-9 shrink-0 place-items-center rounded-[var(--radius-sm)]",
                            doneIds.has(d.id)
                              ? "bg-success text-success-fg"
                              : "bg-soft text-accent",
                          )}
                        >
                          {doneIds.has(d.id) ? (
                            <Check className="size-4" />
                          ) : (
                            <PenLine className="size-4" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1 overflow-hidden">
                          <span className="block truncate font-medium text-fg">
                            <Pt>{d.titlePt}</Pt>
                          </span>
                          <span className="block truncate text-xs text-subtle">
                            {d.minutes} min · {d.focus}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <h3 className="mt-6 font-display text-xl font-medium">Verbs by level</h3>
        <div className="mt-3 space-y-6">
          {levels.map((lv) => {
            const desks = verbDesks.filter((d) => d.level === lv.id);
            const done = desks.filter((d) => doneIds.has(d.id)).length;
            return (
              <div key={lv.id}>
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-accent">
                  {lv.id} · {ready === "ok" ? done : "–"}/{desks.length}
                </p>
                <ul className="grid min-w-0 gap-2">
                  {desks.map((d) => (
                    <li key={d.id} className="min-w-0">
                      <Link
                        to="/verbs/$id"
                        params={{ id: d.id }}
                        className="flex min-w-0 w-full items-center gap-3 rounded-[var(--radius-md)] bg-surface px-3 py-3 no-underline shadow-[var(--shadow-border)]"
                      >
                        <span
                          className={cn(
                            "grid size-9 shrink-0 place-items-center rounded-[var(--radius-sm)]",
                            doneIds.has(d.id)
                              ? "bg-success text-success-fg"
                              : "bg-soft text-accent",
                          )}
                        >
                          {doneIds.has(d.id) ? (
                            <Check className="size-4" />
                          ) : (
                            <WholeWord className="size-4" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1 overflow-hidden">
                          <span className="block truncate font-medium text-fg">
                            <Pt>{d.titlePt}</Pt>
                          </span>
                          <span className="block truncate text-xs text-subtle">
                            {d.minutes} min · {d.focus}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      <section aria-label="CIPLE A2 / DEPLE B1 / DEPLE C1 practice" className="mt-10">
        <h2 className="flex items-center gap-2 font-display text-2xl font-medium">
          <GraduationCap className="size-6 text-accent" />
          CIPLE A2 / DEPLE B1 / DEPLE C1 practice
        </h2>
        <ul className="mt-3 grid gap-3">
          <li>
            <Link
              to="/ciple"
              className="flex items-start gap-3 rounded-[var(--radius-lg)] bg-surface p-4 no-underline shadow-[var(--shadow-border)]"
            >
              <GraduationCap className="mt-0.5 size-5 shrink-0 text-accent" />
              <span>
                <span className="block text-xs font-medium uppercase tracking-wider text-accent">
                  CIPLE A2 practice · {cipleUnlocked ? "unlocked" : "locked until A2"}
                </span>
                <span className="mt-1 block font-display text-xl font-medium text-fg">
                  Practice set
                </span>
                <span className="mt-1 block text-sm text-muted">
                  Reading and writing, 75 minutes, practice — not the official exam.
                </span>
              </span>
            </Link>
          </li>
          <li>
            <Link
              to="/ciple/b1"
              className="flex items-start gap-3 rounded-[var(--radius-lg)] bg-surface p-4 no-underline shadow-[var(--shadow-border)]"
            >
              <GraduationCap className="mt-0.5 size-5 shrink-0 text-accent" />
              <span>
                <span className="block text-xs font-medium uppercase tracking-wider text-accent">
                  DEPLE B1 practice · {depleB1Unlocked ? "unlocked" : "locked until B1"}
                </span>
                <span className="mt-1 block font-display text-xl font-medium text-fg">
                  Practice set
                </span>
                <span className="mt-1 block text-sm text-muted">
                  Reading 30 min, writing 60 min, practice — not the official exam.
                </span>
              </span>
            </Link>
          </li>
          <li>
            <Link
              to="/ciple/c1"
              className="flex items-start gap-3 rounded-[var(--radius-lg)] bg-surface p-4 no-underline shadow-[var(--shadow-border)]"
            >
              <GraduationCap className="mt-0.5 size-5 shrink-0 text-accent" />
              <span>
                <span className="block text-xs font-medium uppercase tracking-wider text-accent">
                  DEPLE C1 practice · {depleC1Unlocked ? "unlocked" : "locked until C1"}
                </span>
                <span className="mt-1 block font-display text-xl font-medium text-fg">
                  Practice set
                </span>
                <span className="mt-1 block text-sm text-muted">
                  Reading 40 min, writing 90 min, practice — not the official exam.
                </span>
              </span>
            </Link>
          </li>
        </ul>
      </section>
    </AppShell>
  );
}
