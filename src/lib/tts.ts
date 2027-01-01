import { useEffect, useSyncExternalStore } from "react";
import { isOnline, subscribeOnline } from "@/lib/online";
import { useProgress } from "@/lib/progress-store";
import { speakCloud, stopCloudSpeaking } from "@/lib/tts-cloud";
import { splitSentences } from "@/lib/utils";

/**
 * Speech routing with opt-in cloud audio and the existing on-device fallback.
 * Local voices are strictly pt-PT: a pt-BR or bare "pt" voice is never used.
 */

export type PtVoiceStatus = "ready" | "loading" | "none";

/** Some browsers never fire `voiceschanged`; after this we stop waiting. */
export const VOICE_TIMEOUT_MS = 1500;

/*
 * Playback rates. All rate literals live here (#123 M4). SLOW_RATE and
 * LISTEN_SLOW_RATE are set by ADR 0013 (#122): 0.5 is Windows SAPI step -3
 * (Math.trunc(10*log10(0.5)) === -3), 0.6 is step -2; normal rates stay
 * above 0.85, i.e. step 0 on Windows.
 */
export const SLOW_RATE = 0.5;
export const SPEAK_RATE = 0.88;
export const READ_RATE = 0.9;
export const QUIZ_RATE = 0.86;
export const LISTEN_NATURAL_RATE = 0.96;
export const LISTEN_SLOW_RATE = 0.6;
export const TTS_MAX_CHARS = 500;

let status: PtVoiceStatus = "loading";
let voice: SpeechSynthesisVoice | null = null;
let timedOut = false;
/** Set when an utterance errors; cleared when voices or connectivity change. */
let failed = false;
let loading: Promise<SpeechSynthesisVoice | null> | null = null;
export type SpeakPtResult = "spoke" | "failed" | "stopped";

let currentResolve: ((result: SpeakPtResult) => void) | null = null;
let cloudController: AbortController | null = null;
const listeners = new Set<() => void>();

function synth(): SpeechSynthesis | undefined {
  return typeof window === "undefined" ? undefined : window.speechSynthesis;
}

export function isPtPt(lang: string): boolean {
  return lang.replace(/_/g, "-").toLowerCase() === "pt-pt";
}

/** Local pt-PT voice first; a network voice (e.g. Edge "Online (Natural)") only while online. */
export function pickPtVoice(
  voices: readonly SpeechSynthesisVoice[],
  online = true,
): SpeechSynthesisVoice | null {
  const pt = voices.filter((v) => isPtPt(v.lang));
  return pt.find((v) => v.localService) ?? (online ? pt[0] : undefined) ?? null;
}

function setStatus(next: PtVoiceStatus) {
  if (next === status) return;
  status = next;
  for (const l of listeners) l();
}

/** Re-read the voice list. An empty list is inconclusive until the timeout. */
function refresh(s: SpeechSynthesis) {
  const list = s.getVoices();
  voice = failed ? null : pickPtVoice(list, isOnline());
  setStatus(voice ? "ready" : failed || timedOut || list.length > 0 ? "none" : "loading");
}

/** Resolves with the pt-PT voice, or null. Safe before any user gesture; keeps listening for later voices. */
export function loadPtVoice(): Promise<SpeechSynthesisVoice | null> {
  const s = synth();
  if (!s) {
    setStatus("none");
    return Promise.resolve(null);
  }
  loading ??= new Promise((resolve) => {
    const retry = () => {
      failed = false;
      refresh(s);
      if (status !== "loading") resolve(voice);
    };
    s.addEventListener("voiceschanged", retry);
    subscribeOnline(retry); // the shared, probe-confirmed online state
    refresh(s);
    if (status !== "loading") return resolve(voice);
    setTimeout(() => {
      timedOut = true;
      refresh(s);
      resolve(voice);
    }, VOICE_TIMEOUT_MS);
  });
  // Later voiceschanged events update `voice`; return the current one, not the first.
  return loading.then(() => voice);
}

export function getPtVoiceStatus(): PtVoiceStatus {
  return status;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePtVoiceStatus(): PtVoiceStatus {
  useEffect(() => {
    void loadPtVoice();
  }, []);
  return useSyncExternalStore(subscribe, getPtVoiceStatus, () => "loading");
}

/** Speaks `text` with the pt-PT voice; resolves when it ends, errors or is stopped. No voice: resolves at once. */
async function speakLocalPt(text: string, rate = SPEAK_RATE): Promise<SpeakPtResult> {
  const trimmed = text.trim();
  if (!trimmed) return "stopped";
  const s = synth();
  if (!s) return "failed";
  const v = await loadPtVoice();
  if (!v) return "failed";
  if (currentResolve) stopSpeaking();
  return new Promise<SpeakPtResult>((resolve) => {
    const done = (result: SpeakPtResult) => {
      if (currentResolve === done) currentResolve = null;
      resolve(result);
    };
    currentResolve = done;
    const utter = new SpeechSynthesisUtterance(trimmed);
    utter.voice = v;
    utter.lang = "pt-PT";
    utter.rate = rate;
    utter.addEventListener("end", () => done("spoke"), { once: true });
    utter.addEventListener(
      "error",
      (e) => {
        // Our own cancel()/stop is not a failure, nor is "not-allowed" (autoplay before a
        // user gesture, e.g. review auto-speak); anything else means this voice can't speak here.
        const err = (e as SpeechSynthesisErrorEvent).error;
        if (err === "interrupted" || err === "canceled" || err === "not-allowed") {
          done("stopped");
          return;
        }
        failed = true;
        refresh(s);
        done("failed");
      },
      { once: true },
    );
    s.speak(utter);
  });
}

function splitLongSentence(sentence: string): string[] {
  const parts: string[] = [];
  let remaining = sentence;
  while (remaining.length > TTS_MAX_CHARS) {
    const window = remaining.slice(0, TTS_MAX_CHARS + 1);
    const whitespace = window.search(/\s\S*$/);
    const cut = whitespace > 0 ? whitespace : TTS_MAX_CHARS;
    parts.push(remaining.slice(0, cut).trimEnd());
    remaining = remaining.slice(cut).trimStart();
  }
  if (remaining) parts.push(remaining);
  return parts;
}

export function chunkTtsText(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const chunks: string[] = [];
  let current = "";
  const flush = () => {
    if (current) chunks.push(current);
    current = "";
  };
  for (const sentence of splitSentences(trimmed)) {
    if (sentence.length > TTS_MAX_CHARS) {
      flush();
      chunks.push(...splitLongSentence(sentence));
      continue;
    }
    const candidate = current ? `${current} ${sentence}` : sentence;
    if (candidate.length <= TTS_MAX_CHARS) {
      current = candidate;
      continue;
    }
    flush();
    current = sentence;
  }
  flush();
  return chunks;
}

export async function speakPt(text: string, rate = SPEAK_RATE): Promise<SpeakPtResult> {
  const trimmed = text.trim();
  if (!trimmed) return "stopped";
  if (cloudController) stopSpeaking();
  if ((useProgress.getState().ttsEngine ?? "local") === "cloud" && isOnline()) {
    stopSpeaking();
    const controller = new AbortController();
    cloudController = controller;
    const chunks = chunkTtsText(trimmed);
    let cloudOk = true;
    let fallback = trimmed;
    for (let index = 0; index < chunks.length; index += 1) {
      cloudOk = await speakCloud(chunks[index]!, rate, controller.signal);
      if (!cloudOk) {
        fallback = chunks.slice(index).join(" ");
        break;
      }
    }
    if (cloudController === controller) cloudController = null;
    if (controller.signal.aborted) return "stopped";
    if (cloudOk) return "spoke";
    return speakLocalPt(fallback, rate);
  }
  return speakLocalPt(trimmed, rate);
}

export function stopSpeaking() {
  synth()?.cancel();
  const r = currentResolve;
  currentResolve = null;
  r?.("stopped");
  cloudController?.abort();
  cloudController = null;
  stopCloudSpeaking();
}

/** Test hook: forget the loaded voice so a new mocked speechSynthesis is read. */
export function resetPtVoiceForTests() {
  status = "loading";
  voice = null;
  timedOut = false;
  failed = false;
  loading = null;
  currentResolve = null;
  cloudController?.abort();
  cloudController = null;
  stopCloudSpeaking();
}
