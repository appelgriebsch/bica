export const CLOUD_CACHE_MAX = 50;

type CacheEntry = { url: string };

const cache = new Map<string, CacheEntry>();
const loadingListeners = new Set<() => void>();
let currentAudio: HTMLAudioElement | null = null;
let currentController: AbortController | null = null;
let currentDone: ((result: boolean) => void) | null = null;
let pendingFetches = 0;

function revoke(url: string) {
  if (typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(url);
}

function notifyLoading() {
  for (const listener of loadingListeners) listener();
}

function changePending(delta: number) {
  pendingFetches = Math.max(0, pendingFetches + delta);
  notifyLoading();
}

export function getCloudTtsLoading(): boolean {
  return pendingFetches > 0;
}

export function subscribeCloudTtsLoading(listener: () => void): () => void {
  loadingListeners.add(listener);
  return () => loadingListeners.delete(listener);
}

function cachedUrl(text: string): string | null {
  const entry = cache.get(text);
  if (!entry) return null;
  cache.delete(text);
  cache.set(text, entry);
  return entry.url;
}

function cacheUrl(text: string, url: string) {
  const previous = cache.get(text);
  if (previous) {
    cache.delete(text);
    if (previous.url !== url) revoke(previous.url);
  }
  cache.set(text, { url });
  while (cache.size > CLOUD_CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (!oldest) break;
    const entry = cache.get(oldest);
    cache.delete(oldest);
    if (entry) revoke(entry.url);
  }
}

export function stopCloudSpeaking() {
  const controller = currentController;
  currentController = null;
  controller?.abort();
  const audio = currentAudio;
  currentAudio = null;
  audio?.pause();
  const done = currentDone;
  currentDone = null;
  done?.(false);
}

export async function speakCloud(
  text: string,
  rate = 1,
  signal?: AbortSignal,
): Promise<boolean> {
  const trimmed = text.trim();
  if (!trimmed) return false;

  stopCloudSpeaking();
  const controller = new AbortController();
  currentController = controller;
  const abort = () => {
    controller.abort();
    if (currentController !== controller) return;
    const audio = currentAudio;
    currentAudio = null;
    audio?.pause();
    const done = currentDone;
    currentDone = null;
    done?.(false);
  };
  if (signal?.aborted) abort();
  else signal?.addEventListener("abort", abort, { once: true });

  let fetched = false;
  let audio: HTMLAudioElement | null = null;
  try {
    if (controller.signal.aborted) return false;
    let url = cachedUrl(trimmed);
    if (!url) {
      fetched = true;
      changePending(1);
      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed }),
        signal: controller.signal,
      });
      if (!response.ok) return false;
      const blob = await response.blob();
      url = URL.createObjectURL(blob);
      cacheUrl(trimmed, url);
    }
    if (controller.signal.aborted) return false;

    audio = new Audio(url);
    currentAudio = audio;
    audio.playbackRate = rate;
    audio.preservesPitch = false;
    const result = await new Promise<boolean>((resolve) => {
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        audio?.removeEventListener("ended", onEnded);
        audio?.removeEventListener("error", onError);
        if (currentDone === done) currentDone = null;
        resolve(ok);
      };
      const onEnded = () => done(true);
      const onError = () => done(false);
      currentDone = done;
      audio?.addEventListener("ended", onEnded, { once: true });
      audio?.addEventListener("error", onError, { once: true });
      try {
        const playing = audio?.play();
        if (playing && typeof playing.catch === "function") {
          playing.catch(() => done(false));
        }
      } catch {
        done(false);
      }
    });
    return result && !controller.signal.aborted;
  } catch {
    return false;
  } finally {
    signal?.removeEventListener("abort", abort);
    if (fetched) changePending(-1);
    if (currentController === controller) currentController = null;
    if (currentAudio === audio) currentAudio = null;
  }
}

export function cloudCacheSizeForTests(): number {
  return cache.size;
}

export function resetCloudTtsForTests() {
  stopCloudSpeaking();
  for (const entry of cache.values()) revoke(entry.url);
  cache.clear();
  pendingFetches = 0;
  notifyLoading();
}
