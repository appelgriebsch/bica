import { useEffect, useState } from "react";
import { voiceInstallHint } from "@/components/pt-voice-hint";
import { useOnline } from "@/lib/online";
import { useProgress } from "@/lib/progress-store";
import { usePtVoiceStatus } from "@/lib/tts";

export const NO_VOICE_NOTE = "No European Portuguese voice on this device. Text only.";
export const PLAYBACK_ERROR_NOTE = "Couldn't play the audio. Try again.";

export function PtVoiceNotice() {
  const status = usePtVoiceStatus();
  const engine = useProgress((s) => s.ttsEngine);
  const online = useOnline();
  const [hint, setHint] = useState("");
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    setHint(
      voiceInstallHint(
        navigator.userAgent,
        navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1,
      ),
    );
  }, []);
  if (status !== "none" || dismissed || (engine === "cloud" && online)) return null;
  return (
    <div
      role="status"
      className="mx-auto mt-2 flex w-[calc(100%-2rem)] max-w-2xl items-start gap-3 rounded-[var(--radius-md)] bg-soft px-3 py-2.5 text-sm text-fg"
    >
      <p className="min-w-0 flex-1">
        {NO_VOICE_NOTE} <span className="text-muted">{hint}</span>
      </p>
      <button
        type="button"
        className="min-h-11 shrink-0 px-1 text-sm font-medium text-accent"
        onClick={() => setDismissed(true)}
      >
        Hide
      </button>
    </div>
  );
}
