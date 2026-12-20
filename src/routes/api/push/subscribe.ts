import { createFileRoute } from "@tanstack/react-router";
import { methodNotAllowed } from "@/lib/method-not-allowed.mjs";
import { handlePushSubscribe, handlePushUnsubscribe, type PushEnv } from "@/lib/push-api";

function readEnv(): PushEnv {
  return (globalThis as { __env__?: PushEnv }).__env__ ?? {};
}

export const Route = createFileRoute("/api/push/subscribe")({
  server: {
    handlers: {
      POST: ({ request }) => handlePushSubscribe(request, readEnv()),
      DELETE: ({ request }) => handlePushUnsubscribe(request, readEnv()),
      ANY: () => methodNotAllowed("POST, DELETE"),
    },
  },
});
