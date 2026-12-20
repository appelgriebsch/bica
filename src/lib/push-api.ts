import { endpointHash } from "@/lib/push-shared";
import { deleteSubscription, insertSubscription, markSent, type D1Database } from "@/lib/push-store";

export type PushEnv = {
  DB?: D1Database;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export async function handlePushConfig(env: PushEnv): Promise<Response> {
  if (!env.VAPID_PUBLIC_KEY) return json({ error: "push_unavailable" }, 503);
  return json({ publicKey: env.VAPID_PUBLIC_KEY });
}

export async function handlePushSubscribe(request: Request, env: PushEnv): Promise<Response> {
  if (!env.DB) return json({ error: "push_unavailable" }, 503);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_subscription" }, 400);
  }
  if (!body || typeof body !== "object") return json({ error: "invalid_subscription" }, 400);
  const { endpoint, keys, reminderUtc } = body as {
    endpoint?: unknown;
    keys?: { p256dh?: unknown; auth?: unknown };
    reminderUtc?: unknown;
  };
  if (
    typeof endpoint !== "string" ||
    !endpoint ||
    typeof keys?.p256dh !== "string" ||
    !keys.p256dh ||
    typeof keys.auth !== "string" ||
    !keys.auth ||
    typeof reminderUtc !== "string" ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(reminderUtc)
  ) {
    return json({ error: "invalid_subscription" }, 400);
  }
  const id = await endpointHash(endpoint);
  await insertSubscription(env.DB, {
    id,
    endpoint,
    p256dh: keys.p256dh,
    auth: keys.auth,
    reminderUtc,
  });
  return json({ ok: true, endpointHash: id });
}

export async function handlePushUnsubscribe(request: Request, env: PushEnv): Promise<Response> {
  if (!env.DB) return json({ error: "push_unavailable" }, 503);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_subscription" }, 400);
  }
  const endpointHash = (body as { endpointHash?: unknown } | null)?.endpointHash;
  if (typeof endpointHash !== "string" || !endpointHash) {
    return json({ error: "invalid_subscription" }, 400);
  }
  await deleteSubscription(env.DB, endpointHash);
  return json({ ok: true });
}

export async function handlePushStudied(
  request: Request,
  env: PushEnv,
  now = new Date(),
): Promise<Response> {
  if (!env.DB) return json({ error: "push_unavailable" }, 503);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_study_report" }, 400);
  }
  const endpointHash = (body as { endpointHash?: unknown } | null)?.endpointHash;
  if (typeof endpointHash !== "string" || !endpointHash) {
    return json({ error: "invalid_study_report" }, 400);
  }
  await markSent(env.DB, endpointHash, now.toISOString().slice(0, 10));
  return json({ ok: true });
}
