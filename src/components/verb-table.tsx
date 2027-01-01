import { Pt } from "@/components/pt";
import { PLAYBACK_ERROR_NOTE } from "@/components/pt-voice-notice";
import type { VerbEntry } from "@/data/types";
import { announce } from "@/lib/online";
import { SPEAK_RATE, speakPt } from "@/lib/tts";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

async function playVerb(text: string) {
  const result = await speakPt(text, SPEAK_RATE).catch(() => "failed" as const);
  if (result === "failed") {
    toast(PLAYBACK_ERROR_NOTE, { id: "playback-error" });
    announce(PLAYBACK_ERROR_NOTE);
  }
}

export function VerbCard({ verb }: { verb: VerbEntry }) {
  const people = verb.tenses[0]?.forms ?? [];
  const grid = cn(
    "grid items-baseline gap-x-2",
    verb.tenses.length > 1
      ? "grid-cols-[4.75rem_minmax(0,1fr)_minmax(0,1fr)]"
      : "grid-cols-[4.75rem_minmax(0,1fr)]",
  );

  return (
    <section className="rounded-[var(--radius-lg)] bg-surface p-4 shadow-[var(--shadow-border)]">
      <div>
        <h3 className="font-display text-xl font-medium">
          <Pt>{verb.inf}</Pt>
        </h3>
        <p className="text-sm text-muted">{verb.en}</p>
        {verb.note ? <p className="mt-2 text-sm text-subtle">{verb.note}</p> : null}
      </div>
      <p className="mt-3 text-xs text-subtle">Tap a line to hear it.</p>
      <div className="mt-2">
        <div className={cn(grid, "pb-1 text-xs font-medium uppercase tracking-wider text-subtle")}>
          <span aria-hidden="true" />
          {verb.tenses.map((t) => (
            <span key={t.label} className="min-w-0 truncate">
              <Pt>{t.label}</Pt>
            </span>
          ))}
        </div>
        <ul>
          {people.map((row, i) => {
            const spoken = verb.tenses.map((t) => t.forms[i]?.form ?? "").join(", ");
            return (
              <li key={row.person} className="border-t border-border/70">
                <button
                  type="button"
                  onClick={() => void playVerb(spoken)}
                  className={cn(grid, "min-h-11 w-full py-2 text-left")}
                >
                  <span className="min-w-0 text-sm text-subtle">
                    <Pt>{row.person}</Pt>
                  </span>
                  {verb.tenses.map((t) => (
                    <span
                      key={t.label}
                      className={cn(
                        "min-w-0 truncate font-medium",
                        verb.tenses.length === 1 && "text-base",
                      )}
                    >
                      <Pt>{t.forms[i]?.form}</Pt>
                    </span>
                  ))}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
