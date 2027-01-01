import { Cloud, Volume2 } from "lucide-react";
import { useOnline } from "@/lib/online";
import { useProgress } from "@/lib/progress-store";
import { usePtVoiceStatus } from "@/lib/tts";
import type { TtsEngine } from "@/lib/tts-engine";
import { cn } from "@/lib/utils";

const OPTIONS: { value: TtsEngine; label: string; icon: typeof Volume2 }[] = [
  { value: "local", label: "On-device voice (works offline)", icon: Volume2 },
  { value: "cloud", label: "Online voice (higher quality)", icon: Cloud },
];

export function TtsEnginePicker({ label = "Voice", labelId }: { label?: string; labelId?: string }) {
  const engine = useProgress((s) => s.ttsEngine);
  const setTtsEngine = useProgress((s) => s.setTtsEngine);
  const status = usePtVoiceStatus();
  const online = useOnline();

  return (
    <div>
      <p id={labelId} className="text-xs font-medium uppercase tracking-wider text-muted">
        {label}
      </p>
      <div className="mt-2 flex flex-col gap-2 min-[390px]:flex-row">
        {OPTIONS.map(({ value, label: optionLabel, icon: Icon }) => {
          const on = engine === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={on}
              onClick={() => setTtsEngine(value)}
              className={cn(
                "flex min-h-11 w-full min-w-0 items-center justify-center gap-2 rounded-[var(--radius-md)] px-4 text-center text-sm font-medium transition-colors duration-[var(--motion-quick)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent min-[390px]:w-auto min-[390px]:flex-1",
                on
                  ? "bg-accent text-accent-fg"
                  : "bg-surface text-fg shadow-[var(--shadow-border)] hover:shadow-[var(--shadow-border-hover)]",
              )}
            >
              <Icon aria-hidden className="size-4 shrink-0" />
              {optionLabel}
            </button>
          );
        })}
      </div>
      {engine === "cloud" && status === "none" && !online && (
        <p role="status" className="mt-2 text-sm text-subtle">
          Online voice needs internet. No on-device voice on this device as fallback.
        </p>
      )}
    </div>
  );
}
