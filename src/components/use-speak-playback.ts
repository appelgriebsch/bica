import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { NO_VOICE_NOTE, PLAYBACK_ERROR_NOTE } from "@/components/pt-voice-notice";
import { announce, useOnline } from "@/lib/online";
import { useProgress } from "@/lib/progress-store";
import { SLOW_RATE, speakPt, stopSpeaking, usePtVoiceStatus } from "@/lib/tts";
import { getCloudTtsLoading, subscribeCloudTtsLoading } from "@/lib/tts-cloud";

/**
 * The one playback state model for every play/snail pair (#120): the active
 * control becomes Stop, the other switches speed by cancelling and replaying
 * at its own rate, and with no pt-PT voice activating posts NO_VOICE_NOTE as a
 * toast without calling speak(). State changes are announced in the app's
 * polite live region (#123 L2): "Playing.", "Playing slower.", "Stopped.".
 */
export function useSpeakPlayback(text: string, rate: number) {
  const [playing, setPlaying] = useState<"normal" | "slow" | null>(null);
  const turn = useRef(0);
  const status = usePtVoiceStatus();
  const engine = useProgress((s) => s.ttsEngine);
  const online = useOnline();
  const cloudAvailable = engine === "cloud" && online;
  const cloudLoading = useSyncExternalStore(
    subscribeCloudTtsLoading,
    getCloudTtsLoading,
    () => false,
  );
  const none = status === "none" && !cloudAvailable;
  const loading = status === "loading";

  function reset() {
    turn.current += 1;
    stopSpeaking();
    setPlaying(null);
  }

  function activate(kind: "normal" | "slow") {
    if (none) {
      toast(NO_VOICE_NOTE, { id: "no-pt-voice" });
      return;
    }
    const id = ++turn.current;
    if (playing === kind) {
      reset();
      announce("Stopped.");
      return;
    }
    setPlaying(kind);
    announce(kind === "slow" ? "Playing slower." : "Playing.");
    const failed = () => {
      toast(PLAYBACK_ERROR_NOTE, { id: "playback-error" });
      announce(PLAYBACK_ERROR_NOTE);
    };
    void speakPt(text, kind === "slow" ? SLOW_RATE : rate)
      .then((result) => {
        if (turn.current !== id) return;
        setPlaying(null);
        if (result === "failed") failed();
      })
      .catch(() => {
        if (turn.current !== id) return;
        setPlaying(null);
        failed();
      });
  }

  useEffect(
    () => () => {
      turn.current += 1;
      stopSpeaking();
    },
    [],
  );

  return { playing, activate, reset, none, loading, cloudLoading, cloudAvailable };
}
