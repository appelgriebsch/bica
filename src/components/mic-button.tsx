import { Loader2, Mic, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { announce } from "@/lib/online";
import {
  isFatalSpeechError,
  startSpeechInput,
  useSpeechInputPreparing,
  useSpeechInputSupport,
  type SpeechInputSession,
} from "@/lib/speech-input";
import { cn } from "@/lib/utils";

/**
 * The Conversas composer's microphone (#83, ADR 0020). One tap starts an on-device
 * pt-PT recognition session (`processLocally = true`, #222/D3); what was
 * understood streams into the composer input (finals plus interim) so the learner
 * sees it before sending, and typing stays available the whole time. While listening
 * the button becomes Stop (aria-pressed, Square icon), like the Speak button's
 * playing state.
 *
 * #309: the mic only renders once on-device pt-PT is known available ("supported");
 * while the availability pre-check runs ("checking") or when it is "unsupported",
 * the button is hidden and the composer shows NO_SPEECH_NOTE — no audio ever
 * leaves the device. A first tap on a downloadable pack installs it (preparing
 * state, D1) and the second tap starts (ready state, D2).
 */
export const NO_SPEECH_NOTE =
  "Spoken answers need on-device European Portuguese recognition, which this device doesn't have. Typing still works.";

/** One channel per event: a toast for recoverable errors, never both. */
function errorNote(code: string): string {
  if (code === "not-allowed")
    return "Microphone access was blocked. Allow it in the browser settings — typing still works.";
  if (code === "audio-capture") return "No microphone found on this device. Typing still works.";
  return "Couldn't hear that. Try again, or type your line.";
}

export type MicPhase = "idle" | "preparing" | "ready" | "listening";

export function MicButton({
  value,
  onChange,
  onListeningChange,
  onPhaseChange,
  stopRef,
  disabled = false,
}: {
  value: string;
  onChange: (text: string) => void;
  onListeningChange?: (listening: boolean) => void;
  onPhaseChange?: (phase: MicPhase) => void;
  stopRef?: { current: (() => void) | null };
  disabled?: boolean;
}) {
  const support = useSpeechInputSupport();
  const packPreparing = useSpeechInputPreparing();
  const [listening, setListening] = useState(false);
  const [installing, setInstalling] = useState(false);
  const session = useRef<SpeechInputSession | null>(null);
  const base = useRef("");
  const final = useRef("");
  const pending = useRef(false);
  const gen = useRef(0);
  const unsupported = support !== "supported";
  const preparing = installing || packPreparing;

  function setListeningBoth(next: boolean) {
    setListening(next);
    onListeningChange?.(next);
  }

  function setPhase(phase: MicPhase) {
    onPhaseChange?.(phase);
  }

  function stop() {
    const active = Boolean(session.current || listening);
    session.current?.stop();
    session.current = null;
    setListeningBoth(false);
    setPhase("idle");
    if (active) announce("Stopped listening.");
  }

  if (stopRef) stopRef.current = stop;

  async function start() {
    if (pending.current || listening) return;
    pending.current = true;
    const myGen = ++gen.current;
    base.current = value;
    final.current = "";
    let s: SpeechInputSession | null = null;
    try {
      const result = await startSpeechInput({
        onTranscript(f, interim) {
          final.current = f;
          const spoken = f + interim;
          const text =
            base.current && spoken && !/\s$/.test(base.current)
              ? `${base.current} ${spoken}`
              : base.current + spoken;
          onChange(text);
        },
        onError(code) {
          // A fatal code hides the mic (the store already flipped): no toast, the
          // note shows instead, announced once because the mic just vanished.
          if (isFatalSpeechError(code)) {
            announce(NO_SPEECH_NOTE);
            return;
          }
          if (code === "not-allowed") announce(errorNote(code));
          toast(errorNote(code), { id: "speech-input-error" });
        },
        onEnd() {
          // A superseded session (aborted by a newer start) must not end the live one.
          if (session.current !== s) return;
          session.current = null;
          setListeningBoth(false);
          setPhase("idle");
        },
        onPreparing() {
          // D1: first tap downloads/installs the pack — visible preparing state.
          setInstalling(true);
          setPhase("preparing");
          announce("Preparing speech recognition. This can take a moment.");
        },
      });
      // Drop a result that arrives after unmount or after `disabled` turned true.
      // A newer tap cannot be in flight: start() returns while this lock is held.
      // Release it here too, so a gen bump that does not clear the lock cannot
      // leave the mic inert.
      if (myGen !== gen.current) {
        if (result.kind === "session") result.session.stop();
        return;
      }
      if (result.kind === "session") {
        s = result.session;
        session.current = s;
        setInstalling(false);
        setListeningBoth(true);
        setPhase("listening");
        announce("Listening…");
      } else if (result.kind === "ready") {
        // D2: the pack is installed; the next tap starts the session.
        setInstalling(false);
        setPhase("ready");
        announce("Speech recognition is ready. Tap the microphone to speak.");
      } else if (result.kind === "offline-install-failed") {
        // D3: keep the mic, say why; typing stays.
        setInstalling(false);
        toast(
          "Couldn't set up speech recognition. Check your connection and try again. Typing still works.",
          { id: "speech-input-error" },
        );
      } else if (result.kind === "start-failed") {
        setPhase("idle");
      }
      // "unsupported": the store already flipped; the note shows, no toast.
    } catch {
      if (myGen === gen.current) {
        setPhase("idle");
        toast(errorNote("start-failed"), { id: "speech-input-error" });
      }
    } finally {
      if (myGen === gen.current) {
        pending.current = false;
        setInstalling(false);
      }
    }
  }

  useEffect(() => {
    if (disabled) {
      gen.current++; // drop any in-flight start result
      pending.current = false;
      setInstalling(false);
      session.current?.stop();
    }
  }, [disabled]);

  useEffect(() => {
    gen.current++; // unmount: drop any in-flight start result
    return () => {
      session.current?.stop();
      if (stopRef) stopRef.current = null;
    };
  }, [stopRef]);

  // When the mic disappears while it has focus, move focus to the composer input
  // in the same render, only if focus is on the mic or nowhere, then the note
  // announcement above carries the reason.
  const prevSupport = useRef(support);
  useEffect(() => {
    if (prevSupport.current === "supported" && support === "unsupported") {
      const el = document.activeElement;
      const isMic =
        el instanceof HTMLButtonElement &&
        /^(Speak your line|Stop listening|Preparing speech recognition)/.test(
          el.getAttribute("aria-label") ?? "",
        );
      if (isMic || el === document.body) {
        document.getElementById("line")?.focus();
      }
    }
    prevSupport.current = support;
  }, [support]);

  // #222 (D3) + #309: without confirmed on-device pt-PT recognition the
  // microphone is hidden (also while the pre-check is still "checking");
  // the composer shows the one-line NO_SPEECH_NOTE instead.
  if (unsupported) return null;

  if (preparing) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon-lg"
        aria-label="Preparing speech recognition…"
        title="Preparing speech recognition…"
        aria-busy="true"
        aria-disabled="true"
        onClick={() => announce("Still preparing speech recognition.")}
        className="text-accent hover:bg-soft"
      >
        <Loader2 className="motion-safe:animate-spin" />
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-lg"
      aria-label={listening ? "Stop listening" : "Speak your line in Portuguese"}
      aria-pressed={listening || undefined}
      aria-disabled={(disabled && !listening) || undefined}
      title={listening ? "Stop listening" : "Speak your line in Portuguese"}
      onClick={() => {
        if (disabled && !listening) return;
        if (listening) stop();
        else void start();
      }}
      className={cn(
        "text-accent hover:bg-soft",
        listening && "bg-soft text-accent",
        disabled && !listening && "text-subtle hover:bg-transparent",
      )}
    >
      {listening ? <Square className="fill-current" /> : <Mic />}
    </Button>
  );
}
