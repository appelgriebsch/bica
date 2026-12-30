export type TtsEngine = "local" | "cloud";

export const TTS_ENGINE_VALUES: readonly TtsEngine[] = ["local", "cloud"];

export function isTtsEngine(value: unknown): value is TtsEngine {
  return typeof value === "string" && TTS_ENGINE_VALUES.includes(value as TtsEngine);
}
