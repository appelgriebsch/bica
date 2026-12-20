import { createFileRoute } from "@tanstack/react-router";
import { methodNotAllowed } from "@/lib/method-not-allowed.mjs";
import { handlePushStudied, type PushEnv } from "@/lib/push-api";

function readEnv(): PushEnv {
  return (globalThis as { __env__?: PushEnv }).__env__ ?? {};
}

export const Route = createFileRoute("/api/push/studied")({
  server: {
    handlers: {
      POST: ({ request }) => handlePushStudied(request, readEnv()),
      ANY: () => methodNotAllowed("POST"),
    },
  },
});
