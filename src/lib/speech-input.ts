import { useSyncExternalStore } from "react";

/**
 * Speech input for Conversas (#83): the Web Speech API's SpeechRecognition,
 * strictly European Portuguese — the recognition counterpart of the
 * pt-PT-only voice rule in tts.ts. Recognition runs on the device only: every
 * start sets `processLocally = true` (#222, decision D3). If the browser
 * cannot do on-device pt-PT, the microphone is hidden and typing stays — no
 * audio is ever sent to a vendor service. The recognized text only reaches the chat
 * when the learner sends it themselves.
 *
 * #309: availability is pre-checked before the mic shows. Browsers that expose
 * the static `SpeechRecognition.available()` are asked once per page load
 * (started from `subscribe()`, never at module init); the result is memoized so
 * Scene-to-Scene navigation neither re-runs it nor returns to "checking".
 * Constructors without the statics (Safari/iOS, Chrome Android) are decided
 * synchronously from `"processLocally" in C.prototype`.
 *
 * The DOM lib has no SpeechRecognition types, so the minimal surface we use
 * is declared below. `window.webkitSpeechRecognition` covers Safari/Chrome.
 */

export interface SpeechRecognitionResultItem {
  readonly transcript: string;
}

export interface SpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  item(index: number): SpeechRecognitionResultItem;
  [index: number]: SpeechRecognitionResultItem;
}

export interface SpeechRecognitionResultList {
  readonly length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

export interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultList;
}

export interface SpeechRecognitionErrorEventLike {
  readonly error: string;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  processLocally: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

/** The static availability surface (#309): available()/install() may be absent. */
export interface SpeechRecognitionStatics {
  available?(options: { langs: string[]; processLocally: boolean }): Promise<string>;
  install?(options: { langs: string[] }): Promise<boolean>;
}

export type SpeechRecognitionCtor = (new () => SpeechRecognitionLike) & SpeechRecognitionStatics;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  }
}

/** Recognition language is pinned to pt-PT, exactly like the TTS voice. */
export const RECOGNITION_LANG = "pt-PT";

export type SpeechInputSupport = "checking" | "supported" | "unsupported";

/** Error codes that mean this device/service can never do pt-PT recognition. */
const FATAL_ERRORS = new Set(["language-not-supported", "service-not-allowed"]);

/** Error codes that are a quiet end of the session, not a failure. */
const QUIET_ERRORS = new Set(["no-speech", "aborted"]);

/** Language-pack state from the static availability probe (#309). */
type PackState = "ready" | "install" | "downloading" | "none";

let forcedUnsupported = false;
let pack: PackState | undefined;
let pre: Promise<PackState> | null = null;
let active: SpeechRecognitionLike | null = null;
const listeners = new Set<() => void>();

export function getRecognitionCtor(): SpeechRecognitionCtor | undefined {
  if (typeof window === "undefined") return undefined;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition;
}

/** Is this error code fatal (the device can never do on-device pt-PT)? */
export function isFatalSpeechError(code: string): boolean {
  return FATAL_ERRORS.has(code);
}

function setForcedUnsupported() {
  if (forcedUnsupported) return;
  forcedUnsupported = true;
  for (const l of listeners) l();
}

function notify() {
  for (const l of listeners) l();
}

export function getSpeechInputSupport(): SpeechInputSupport {
  if (forcedUnsupported) return "unsupported";
  const Ctor = getRecognitionCtor();
  if (!Ctor) return "unsupported";
  if (typeof Ctor.available !== "function") {
    // No static probe (Safari/iOS, Chrome Android): decide synchronously so the
    // mic never flashes on a device that cannot do on-device recognition.
    return "processLocally" in Ctor.prototype ? "supported" : "unsupported";
  }
  if (pack === undefined) return "checking";
  if (pack === "none") return "unsupported";
  return "supported";
}

/** True while the pt-PT pack is downloading (#309 preparing state). */
export function getSpeechInputPreparing(): boolean {
  return pack === "downloading";
}

/**
 * Playwright's default headless browser is chrome-headless-shell. That build
 * aborts the renderer inside the native `available({ processLocally: true })`
 * call; full Chrome (headed or headless) answers it. The shell has no PDF
 * viewer, which is how we tell it apart without skipping a test's own fake.
 */
function nativeLocalAvailableCrashes(): boolean {
  if (typeof navigator === "undefined") return false;
  return navigator.webdriver === true && navigator.pdfViewerEnabled === false;
}

function availableIsNative(Ctor: SpeechRecognitionCtor): boolean {
  try {
    return /\{\s*\[native code]\s*\}/.test(Function.prototype.toString.call(Ctor.available));
  } catch {
    return false;
  }
}

/**
 * One memoized availability pre-check. Runs `C.available({ langs: ["pt-PT"],
 * processLocally: true })` once; "downloadable"/"downloading" keep an install()
 * method as the pack state, without it the pack is "none". A late result after
 * a test reset is ignored (`pre === p`).
 */
function precheck(Ctor: SpeechRecognitionCtor): Promise<PackState> {
  if (pre) return pre;
  const p = (async (): Promise<PackState> => {
    if (typeof Ctor.available !== "function") return "none";
    // Don't call the native probe when it would kill the page. Decide from the
    // prototype, the same rule as a browser with no static available().
    if (availableIsNative(Ctor) && nativeLocalAvailableCrashes()) {
      return "processLocally" in Ctor.prototype ? "ready" : "none";
    }
    try {
      const availability = await Ctor.available({
        langs: [RECOGNITION_LANG],
        processLocally: true,
      });
      if (availability === "available") return "ready";
      if (availability === "downloadable")
        return typeof Ctor.install === "function" ? "install" : "none";
      if (availability === "downloading")
        return typeof Ctor.install === "function" ? "downloading" : "none";
      return "none"; // "unavailable"
    } catch {
      return "none"; // a rejected probe means no on-device pt-PT
    }
  })();
  pre = p;
  void p.then((result) => {
    if (pre === p) {
      pack = result;
      notify();
    }
  });
  return p;
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  // The pre-check starts only on the first listener, never at module init
  // (module init also runs on the server, where there is no window).
  if (listeners.size === 1) {
    const Ctor = getRecognitionCtor();
    if (Ctor && typeof Ctor.available === "function") void precheck(Ctor);
  }
  return () => listeners.delete(listener);
}

export function useSpeechInputSupport(): SpeechInputSupport {
  return useSyncExternalStore(subscribe, getSpeechInputSupport, () => "checking");
}

export function useSpeechInputPreparing(): boolean {
  return useSyncExternalStore(subscribe, getSpeechInputPreparing, () => false);
}

export interface SpeechInputCallbacks {
  /** `final` is every finalized transcript so far, `interim` the current unconfirmed one. */
  onTranscript(final: string, interim: string): void;
  /** A non-quiet recognition error (`not-allowed`, `network`, `audio-capture`, …). */
  onError(code: string): void;
  /** The session ended (silence, stop() or an error). */
  onEnd(): void;
}

export interface StartSpeechInputOptions extends SpeechInputCallbacks {
  /** Fired when a first tap must download/install the on-device pack (#309 D1). */
  onPreparing?: () => void;
}

export interface SpeechInputSession {
  stop(): void;
}

export type SpeechStartResult =
  | { kind: "session"; session: SpeechInputSession }
  | { kind: "ready" }
  | { kind: "unsupported" }
  | { kind: "offline-install-failed" }
  | { kind: "start-failed" };

async function onlineNow(): Promise<boolean> {
  try {
    const mod = await import("./online");
    return mod.isOnline();
  } catch {
    // Production always resolves ./online. The transpiled unit tests omit that
    // module, so a missing import means "treat the device as online".
    return true;
  }
}

/**
 * Starts one recognition session in pt-PT with interim results. Async because
 * the static availability probe may have to run first (#309): with statics the
 * memoized `precheck()` is awaited; a downloadable pack is installed on this
 * tap before any `start()`. Returns the outcome — a session, "ready" (pack
 * installed, tap again), "unsupported" (no on-device pt-PT, mic hides) or
 * "offline-install-failed" (install failed while offline, mic stays).
 * Starting a new session aborts the previous one. `stop()` ends it early; the
 * final transcript is still delivered through onTranscript before onEnd.
 */
export async function startSpeechInput(cb: StartSpeechInputOptions): Promise<SpeechStartResult> {
  const Ctor = getRecognitionCtor();
  if (!Ctor) return { kind: "unsupported" };
  if (typeof Ctor.available === "function") {
    const p = await precheck(Ctor);
    if (forcedUnsupported || p === "none") return { kind: "unsupported" };
    if (p === "install" || p === "downloading") {
      if (typeof Ctor.install !== "function") return { kind: "unsupported" };
      cb.onPreparing?.();
      let installed: boolean;
      try {
        installed = await Ctor.install({ langs: [RECOGNITION_LANG] });
      } catch (err) {
        // NotAllowedError: install would download without user activation — no
        // flip, the mic stays. Any other rejection is an install failure.
        // (DOMException does not inherit from Error, so match on the name.)
        if (
          typeof err === "object" &&
          err !== null &&
          (err as { name?: string }).name === "NotAllowedError"
        ) {
          cb.onError("not-allowed");
          return { kind: "start-failed" };
        }
        if (await onlineNow()) {
          setForcedUnsupported();
          return { kind: "unsupported" };
        }
        return { kind: "offline-install-failed" };
      }
      if (installed) {
        pack = "ready"; // D2: ready, the learner taps again to start
        pre = Promise.resolve("ready"); // the memoized probe now says ready
        notify();
        return { kind: "ready" };
      }
      if (await onlineNow()) {
        setForcedUnsupported();
        return { kind: "unsupported" };
      }
      return { kind: "offline-install-failed" };
    }
  } else if (!("processLocally" in Ctor.prototype)) {
    // #222 (D3): without the processLocally attribute the browser cannot promise
    // on-device recognition — refuse the session instead of risking vendor audio.
    setForcedUnsupported();
    return { kind: "unsupported" };
  }
  const probe = new Ctor();
  // #222 (D3): same guard on the instance for browsers with the statics.
  if (!("processLocally" in probe)) {
    setForcedUnsupported();
    return { kind: "unsupported" };
  }
  active?.abort();
  const rec = probe;
  active = rec;
  rec.lang = RECOGNITION_LANG;
  rec.processLocally = true;
  rec.interimResults = true;
  rec.continuous = false;
  rec.maxAlternatives = 1;
  rec.onresult = (event) => {
    let final = "";
    let interim = "";
    for (let i = 0; i < event.results.length; i++) {
      const r = event.results.item(i);
      const t = r.item(0)?.transcript ?? "";
      if (r.isFinal) final += t;
      else interim += t;
    }
    cb.onTranscript(final, interim);
  };
  rec.onerror = (event) => {
    const code = event.error;
    if (FATAL_ERRORS.has(code)) setForcedUnsupported();
    if (!QUIET_ERRORS.has(code)) cb.onError(code);
  };
  rec.onend = () => {
    if (active === rec) active = null;
    cb.onEnd();
  };
  try {
    rec.start();
  } catch (error) {
    if (active === rec) active = null;
    const name =
      typeof error === "object" && error !== null && "name" in error
        ? String((error as { name: unknown }).name)
        : "";
    cb.onError(name === "NotAllowedError" ? "not-allowed" : "start-failed");
    return { kind: "start-failed" };
  }
  return {
    kind: "session",
    session: {
      stop() {
        try {
          rec.stop();
        } catch {
          // already ended — onend still fires and clears `active`
        }
      },
    },
  };
}

/** Test hook: forget the forced-unsupported flag, the pack, the pre-check and any active session. */
export function resetSpeechInputForTests() {
  forcedUnsupported = false;
  pack = undefined;
  pre = null;
  active = null;
  for (const l of listeners) l();
}
