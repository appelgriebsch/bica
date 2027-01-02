import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Bell, Home, Plane, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { DetailScreen } from "@/components/detail-header";
import { Pt } from "@/components/pt";
import { isStandaloneDisplay } from "@/components/pwa-display";
import { StartLevelPicker } from "@/components/start-level";
import { Button } from "@/components/ui/button";
import { announce } from "@/lib/online";
import type { Persona } from "@/lib/progress-store";
import { useProgress } from "@/lib/progress-store";
import { enableOnboardingReminder, loadReminderPrefs, saveReminderPrefs } from "@/lib/reminder";
import { clearSessionValue, loadSessionValue, saveSessionValue } from "@/lib/session-storage";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/onboarding")({
  component: OnboardingPage,
  validateSearch: (search: Record<string, unknown>): { step: number; explicit?: boolean } => {
    const raw = search.step;
    const n = typeof raw === "number" ? raw : typeof raw === "string" ? parseInt(raw, 10) : 0;
    return {
      step: Number.isFinite(n) ? Math.max(0, Math.min(2, Math.floor(n))) : 0,
      explicit: raw !== undefined,
    };
  },
});

const ONBOARDING_DRAFT_KEY = "bica.onboarding.draft.v1";
const onboardingDraftSchema = z.object({
  step: z.number().int().min(0).max(2),
  persona: z.enum(["resident", "traveller", "social"]).nullable(),
});

const PERSONAS: {
  id: Persona;
  icon: typeof Home;
  title: string;
  titlePt: string;
  blurb: string;
}[] = [
  {
    id: "resident",
    icon: Home,
    title: "Resident",
    titlePt: "Residente",
    blurb: "Living in or moving to Portugal. Paperwork, health, housing, daily life.",
  },
  {
    id: "traveller",
    icon: Plane,
    title: "Traveller",
    titlePt: "Viajante",
    blurb: "Visiting Portugal. Transport, hotels, the chemist, asking the way.",
  },
  {
    id: "social",
    icon: Users,
    title: "Social learner",
    titlePt: "Social",
    blurb: "Here for the people. Family, friends, colleagues, conversations.",
  },
];

function OnboardingPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const setOnboarded = useProgress((s) => s.setOnboarded);
  const setPersona = useProgress((s) => s.setPersona);
  const [restored] = useState(() =>
    loadSessionValue(ONBOARDING_DRAFT_KEY, onboardingDraftSchema),
  );
  const [step, setStep] = useState(
    search.explicit ? search.step : (restored?.step ?? search.step),
  );
  const [persona, setLocalPersona] = useState<Persona | null>(restored?.persona ?? null);
  const [reminderTime, setReminderTime] = useState(() => loadReminderPrefs().time);
  const lastSearchStep = useRef(search.step);

  useEffect(() => {
    saveSessionValue(ONBOARDING_DRAFT_KEY, { step, persona });
  }, [step, persona]);

  useEffect(() => {
    if (lastSearchStep.current === search.step) return;
    lastSearchStep.current = search.step;
    setStep(search.step);
  }, [search.step]);

  async function finish() {
    const enabled = await enableOnboardingReminder(reminderTime, isStandaloneDisplay());
    if (!enabled) {
      const message = "Reminder time saved. The nudge stays off until You.";
      toast(message);
      announce(message);
    }
    if (persona) setPersona(persona);
    clearSessionValue(ONBOARDING_DRAFT_KEY);
    setOnboarded();
    void navigate({ to: "/" });
  }

  function skip() {
    clearSessionValue(ONBOARDING_DRAFT_KEY);
    setOnboarded();
    void navigate({ to: "/" });
  }

  function next() {
    if (step < 2) {
      const nextStep = step + 1;
      setStep(nextStep);
      void navigate({ to: "/onboarding", search: { step: nextStep }, replace: true });
      announce(`Step ${nextStep + 1} of 3`);
    } else {
      void finish();
    }
  }

  function pickPersona(id: Persona) {
    setLocalPersona(id);
  }

  function saveTime(time: string) {
    setReminderTime(time);
    const prefs = loadReminderPrefs();
    saveReminderPrefs({ ...prefs, time: time || "08:00" });
  }

  return (
    <DetailScreen contentClassName="pb-8">
      <div className="mx-auto max-w-md">
        {/* Step indicator */}
        <div className="flex items-center gap-2" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className={cn(
                "h-1.5 flex-1 rounded-full transition-colors duration-[var(--motion-quick)]",
                i <= step ? "bg-accent" : "bg-surface-2",
              )}
            />
          ))}
        </div>
        <p className="mt-2 text-xs font-medium uppercase tracking-wider text-muted">
          Step {step + 1} of 3
        </p>

        {step === 0 && (
          <section className="mt-6">
            <h1 className="font-display text-3xl font-medium tracking-tight">Welcome to Bica.</h1>
            <p className="mt-3 text-muted">
              European Portuguese in sips. First — how much do you already know?
            </p>

            <div className="mt-6">
              <Button asChild className="w-full" size="lg">
                <Link to="/placement" search={{ from: "onboarding", fresh: true }} className="no-underline">
                  Take the five-minute check
                  <ArrowRight />
                </Link>
              </Button>
              <p className="mt-2 text-center text-sm text-subtle">
                Fifteen quick questions and we recommend where to start.
              </p>
            </div>

            <div className="mt-6 rounded-[var(--radius-lg)] bg-surface p-4 shadow-[var(--shadow-border)]">
              <StartLevelPicker
                label="Or choose your start level"
                labelId="onboarding-level-label"
              />
            </div>

            <div className="mt-6 flex flex-col gap-2">
              <Button className="w-full" size="lg" onClick={next}>
                Continue
                <ArrowRight />
              </Button>
              <Button variant="ghost" className="w-full" onClick={skip}>
                Skip onboarding
              </Button>
            </div>
          </section>
        )}

        {step === 1 && (
          <section className="mt-6">
            <h1 className="font-display text-3xl font-medium tracking-tight">
              What brings you to Portugal?
            </h1>
            <p className="mt-3 text-muted">We will shape your Today screen around what you need.</p>

            <div className="mt-6 grid gap-3" role="group" aria-label="Choose your persona">
              {PERSONAS.map((p) => {
                const Icon = p.icon;
                const selected = persona === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => pickPersona(p.id)}
                    className={cn(
                      "flex min-h-11 items-start gap-3 rounded-[var(--radius-lg)] p-4 text-left transition-shadow duration-[var(--motion-quick)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                      selected
                        ? "bg-soft shadow-[var(--shadow-border-hover)]"
                        : "bg-surface shadow-[var(--shadow-border)] hover:shadow-[var(--shadow-border-hover)]",
                    )}
                  >
                    <Icon
                      className={cn(
                        "mt-0.5 size-6 shrink-0",
                        selected ? "text-accent" : "text-muted",
                      )}
                    />
                    <span className="min-w-0">
                      <span className="block font-medium text-fg">
                        {p.title} · <Pt>{p.titlePt}</Pt>
                      </span>
                      <span className="mt-1 block text-sm text-muted">{p.blurb}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex flex-col gap-2">
              <Button className="w-full" size="lg" onClick={next} disabled={!persona}>
                Continue
                <ArrowRight />
              </Button>
              <Button variant="ghost" className="w-full" onClick={skip}>
                Skip onboarding
              </Button>
            </div>
          </section>
        )}

        {step === 2 && (
          <section className="mt-6">
            <h1 className="font-display text-3xl font-medium tracking-tight">
              Set your daily reminder
            </h1>
            <p className="mt-3 text-muted">
              A quiet nudge at the same time each day, only if you have not studied yet.
            </p>

            <div className="mt-6 flex items-start gap-3 rounded-[var(--radius-lg)] bg-surface p-4 shadow-[var(--shadow-border)]">
              <Bell className="mt-0.5 size-5 shrink-0 text-accent" />
              <div className="min-w-0 flex-1">
                <label className="flex min-h-11 items-center gap-3 text-sm">
                  <span className="font-medium text-fg">Remind me at</span>
                  <input
                    type="time"
                    value={reminderTime}
                    onChange={(e) => saveTime(e.target.value || "08:00")}
                    className="h-11 rounded-[var(--radius-md)] border-0 bg-surface-2 px-3 text-fg tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    aria-label="Daily reminder time"
                  />
                </label>
                <p className="mt-2 text-sm text-subtle">
                  You can change this later on the You screen. Notifications need the app installed
                  on your home screen.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2">
              <Button className="w-full" size="lg" onClick={() => void finish()}>
                Done
                <ArrowRight />
              </Button>
              <Button variant="ghost" className="w-full" onClick={skip}>
                Skip onboarding
              </Button>
            </div>
          </section>
        )}
      </div>
    </DetailScreen>
  );
}
