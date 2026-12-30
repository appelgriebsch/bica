import { z } from "zod";

export const TTS_API_BASE = "https://api.mistral.ai/v1";
export const TTS_MODEL = "voxtral-mini-tts-3-1";
export const TTS_VOICE_ID = "voice_480";
export const TTS_TIMEOUT_MS = 15_000;

export const ttsInput = z.object({
  text: z.string().trim().min(1).max(500),
});

export type TtsEnv = {
  MISTRAL_API_KEY?: string;
  MISTRAL_API_BASE?: string;
  TTS_DAILY_GLOBAL?: string;
  TTS_DAILY_PER_IP?: string;
};

export type TtsHandlerOptions = {
  now?: number;
  fetch?: typeof fetch;
  timeoutMs?: number;
};

function json(body: unknown, status: number, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers,
    },
  });
}

function mistralApiBaseOk(apiBase: string): boolean {
  try {
    const url = new URL(apiBase);
    return (
      url.protocol === "https:" &&
      (url.hostname === "mistral.ai" || url.hostname.endsWith(".mistral.ai"))
    );
  } catch {
    return false;
  }
}

function audioBytes(audioData: unknown): Uint8Array | null {
  if (typeof audioData !== "string" || !audioData) return null;
  try {
    const binary = atob(audioData);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes.length > 0 ? bytes : null;
  } catch {
    return null;
  }
}

export async function handleTtsRequest(
  request: Request,
  env: TtsEnv,
  options: TtsHandlerOptions = {},
): Promise<Response> {
  const apiKey = env.MISTRAL_API_KEY;
  if (!apiKey) return json({ error: "tts_unavailable" }, 503);

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return json({ error: "invalid_input" }, 400);
  }
  const parsed = ttsInput.safeParse(input);
  if (!parsed.success) return json({ error: "invalid_input" }, 400);

  const apiBase = env.MISTRAL_API_BASE ?? TTS_API_BASE;
  if (!mistralApiBaseOk(apiBase)) return json({ error: "tts_unavailable" }, 503);

  const fetchImpl = options.fetch ?? fetch;
  const timeoutMs = options.timeoutMs ?? TTS_TIMEOUT_MS;
  try {
    const upstream = await fetchImpl(`${apiBase.replace(/\/+$/, "")}/audio/speech`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: TTS_MODEL,
        input: parsed.data.text,
        voice_id: TTS_VOICE_ID,
        response_format: "mp3",
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!upstream.ok) return json({ error: "tts_upstream" }, 502);
    const body: unknown = await upstream.json();
    const bytes = audioBytes(
      body && typeof body === "object" ? (body as { audio_data?: unknown }).audio_data : null,
    );
    if (!bytes) return json({ error: "tts_upstream" }, 502);
    return new Response(bytes.buffer as ArrayBuffer, {
      status: 200,
      headers: {
        "content-type": "audio/mpeg",
        "cache-control": "no-store",
      },
    });
  } catch {
    return json({ error: "tts_upstream" }, 502);
  }
}
