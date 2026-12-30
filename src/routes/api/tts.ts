import { createFileRoute } from "@tanstack/react-router";
import { methodNotAllowed } from "@/lib/method-not-allowed.mjs";
import { handleTtsRequest, type TtsEnv } from "@/lib/tts-api";

function readEnv(): TtsEnv {
  const workerEnv = (globalThis as { __env__?: TtsEnv }).__env__;
  return {
    ...(typeof process !== "undefined" ? process.env : {}),
    ...workerEnv,
  };
}

export const Route = createFileRoute("/api/tts")({
  server: {
    handlers: {
      POST: ({ request }) => handleTtsRequest(request, readEnv()),
      ANY: () => methodNotAllowed("POST"),
    },
  },
});
