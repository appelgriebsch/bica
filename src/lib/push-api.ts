import {
  bindingBudget,
  bindingBurst,
  clientIp,
  DEFAULT_LIMITS,
  ipKey,
  memoryBudget,
  memoryBurst,
  type BudgetNamespace,
  type RateLimitBinding,
} from "@/lib/chat-limit";
import { readCapped } from "@/lib/csp-report.mjs";
import { endpointHash, validEndpoint } from "@/lib/push-shared";
import {
  dayKeyInTimeZone,
  shiftDayKey,
  validDayKey,
  validTimeZone,
} from "@/lib/push-time";
import {
  deleteSubscription,
  getSubscription,
  insertSubscription,
  markSent,
  MAX_PUSH_SUBSCRIPTIONS,
  type D1Database,
} from "@/lib/push-store";

export type PushEnv = {
  DB?: D1Database;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;
  BICA_STAGE?: string;
  CHAT_RATE?: RateLimitBinding;
  CHAT_BUDGET?: BudgetNamespace;
  PUSH_RATE?: RateLimitBinding;
};

const INVALID_JSON = Symbol("invalid_json");
const TOO_LARGE = Symbol("too_large");
export const PUSH_MAX_BODY_BYTES = 16_384;
export const PUSH_SUBSCRIBE_DAILY_PER_IP = 20;
export const PUSH_STUDY_PER_MINUTE = 30;
const memorySubscribeLimit = memoryBurst(DEFAULT_LIMITS.perMinute);
const memoryUnsubscribeLimit = memoryBurst(DEFAULT_LIMITS.perMinute);
const memoryStudyLimit = memoryBurst(PUSH_STUDY_PER_MINUTE);
const memorySubscribeBudget = memoryBudget();

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers,
    },
  });
}

async function readJson(
  request: Request,
): Promise<unknown | typeof INVALID_JSON | typeof TOO_LARGE> {
  const contentType = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") return INVALID_JSON;
  const declared = Number(request.headers.get("content-length"));
  if (declared > PUSH_MAX_BODY_BYTES) return TOO_LARGE;
  const text = await readCapped(request, PUSH_MAX_BODY_BYTES);
  if (text === null) return TOO_LARGE;
  try {
    return JSON.parse(text);
  } catch {
    return INVALID_JSON;
  }
}

function decodeBase64Url(value: unknown): Uint8Array | null {
  if (typeof value !== "string" || !value || value.length > 128) return null;
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(value)) return null;
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  } catch {
    return null;
  }
}

function validP256dh(value: unknown): value is string {
  const bytes = decodeBase64Url(value);
  return bytes?.length === 65 && bytes[0] === 4;
}

function validAuth(value: unknown): value is string {
  return decodeBase64Url(value)?.length === 16;
}

function validReminderUtc(value: unknown): value is string {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function validEndpointHash(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
}

async function subscribeAllowed(request: Request, env: PushEnv, now: number): Promise<boolean> {
  const key = `push:subscribe:${ipKey(clientIp((name) => request.headers.get(name)))}`;
  if (env.BICA_STAGE && !env.CHAT_RATE) throw new Error("push_rate_unavailable");
  const limit = env.CHAT_RATE ? bindingBurst(env.CHAT_RATE) : memorySubscribeLimit;
  return limit(key, now);
}

function subscribeDailyAllowed(key: string, env: PushEnv, now: number) {
  if (env.BICA_STAGE && !env.CHAT_BUDGET) throw new Error("push_budget_unavailable");
  const budget = env.CHAT_BUDGET ? bindingBudget(env.CHAT_BUDGET) : memorySubscribeBudget;
  return budget(
    key,
    now,
    { global: MAX_PUSH_SUBSCRIPTIONS, perIp: PUSH_SUBSCRIBE_DAILY_PER_IP },
    "push:subscribe:",
  );
}

async function studyAllowed(request: Request, env: PushEnv, now: number): Promise<boolean> {
  const key = `push:studied:${ipKey(clientIp((name) => request.headers.get(name)))}`;
  if (env.BICA_STAGE && !env.PUSH_RATE) throw new Error("push_rate_unavailable");
  const limit = env.PUSH_RATE ? bindingBurst(env.PUSH_RATE) : memoryStudyLimit;
  return limit(key, now);
}

async function unsubscribeAllowed(request: Request, env: PushEnv, now: number): Promise<boolean> {
  const key = `push:unsubscribe:${ipKey(clientIp((name) => request.headers.get(name)))}`;
  if (env.BICA_STAGE && !env.CHAT_RATE) throw new Error("push_rate_unavailable");
  const limit = env.CHAT_RATE ? bindingBurst(env.CHAT_RATE) : memoryUnsubscribeLimit;
  return limit(key, now);
}

export async function handlePushConfig(env: PushEnv): Promise<Response> {
  if (!env.VAPID_PUBLIC_KEY) return json({ error: "push_unavailable" }, 503);
  return json({ publicKey: env.VAPID_PUBLIC_KEY });
}

export async function handlePushSubscribe(
  request: Request,
  env: PushEnv,
  now = Date.now(),
): Promise<Response> {
  if (!env.DB) return json({ error: "push_unavailable" }, 503);
  const body = await readJson(request);
  if (body === TOO_LARGE) return json({ error: "payload_too_large" }, 413);
  if (body === INVALID_JSON || !body || typeof body !== "object" || Array.isArray(body)) {
    return json({ error: "invalid_subscription" }, 400);
  }
  const { endpoint, keys, reminderUtc, timeZone } = body as {
    endpoint?: unknown;
    keys?: { p256dh?: unknown; auth?: unknown };
    reminderUtc?: unknown;
    timeZone?: unknown;
  };
  const p256dh = keys?.p256dh;
  const auth = keys?.auth;
  if (
    !validEndpoint(endpoint) ||
    !validP256dh(p256dh) ||
    !validAuth(auth) ||
    !validReminderUtc(reminderUtc) ||
    !validTimeZone(timeZone)
  ) {
    return json({ error: "invalid_subscription" }, 400);
  }
  try {
    if (!(await subscribeAllowed(request, env, now))) {
      return json({ error: "rate_limited" }, 429, { "retry-after": "60" });
    }
    const id = await endpointHash(endpoint);
    const existing = await getSubscription(env.DB, id);
    if (!existing) {
      const daily = await subscribeDailyAllowed(
        ipKey(clientIp((name) => request.headers.get(name))),
        env,
        now,
      );
      if (!daily.ok) {
        return json(
          { error: "rate_limited" },
          429,
          { "retry-after": String(daily.retryAfter) },
        );
      }
    }
    const accepted = await insertSubscription(env.DB, {
      id,
      endpoint,
      p256dh,
      auth,
      reminderUtc,
      timeZone,
    });
    if (!accepted) {
      return json({ error: "push_quota_reached" }, 429, { "retry-after": "3600" });
    }
    return json({ ok: true, endpointHash: id });
  } catch {
    return json({ error: "push_unavailable" }, 503);
  }
}

export async function handlePushUnsubscribe(
  request: Request,
  env: PushEnv,
  now = Date.now(),
): Promise<Response> {
  if (!env.DB) return json({ error: "push_unavailable" }, 503);
  const body = await readJson(request);
  if (body === TOO_LARGE) return json({ error: "payload_too_large" }, 413);
  if (body === INVALID_JSON || !body || typeof body !== "object" || Array.isArray(body)) {
    return json({ error: "invalid_subscription" }, 400);
  }
  const endpointHash = (body as { endpointHash?: unknown }).endpointHash;
  if (!validEndpointHash(endpointHash)) return json({ error: "invalid_subscription" }, 400);
  try {
    if (!(await unsubscribeAllowed(request, env, now))) {
      return json({ error: "rate_limited" }, 429, { "retry-after": "60" });
    }
    await deleteSubscription(env.DB, endpointHash);
    return json({ ok: true });
  } catch {
    return json({ error: "push_unavailable" }, 503);
  }
}

export async function handlePushStudied(
  request: Request,
  env: PushEnv,
  now = new Date(),
): Promise<Response> {
  if (!env.DB) return json({ error: "push_unavailable" }, 503);
  const body = await readJson(request);
  if (body === TOO_LARGE) return json({ error: "payload_too_large" }, 413);
  if (body === INVALID_JSON || !body || typeof body !== "object" || Array.isArray(body)) {
    return json({ error: "invalid_study_report" }, 400);
  }
  const { endpointHash, studyDate } = body as {
    endpointHash?: unknown;
    studyDate?: unknown;
  };
  if (!validEndpointHash(endpointHash) || !validDayKey(studyDate)) {
    return json({ error: "invalid_study_report" }, 400);
  }
  try {
    if (!(await studyAllowed(request, env, now.getTime()))) {
      return json({ error: "rate_limited" }, 429, { "retry-after": "60" });
    }
    const subscription = await getSubscription(env.DB, endpointHash);
    if (!subscription) return json({ error: "push_unavailable" }, 503);
    const localToday = dayKeyInTimeZone(now, subscription.timeZone);
    if (studyDate < shiftDayKey(localToday, -1) || studyDate > localToday) {
      return json({ error: "invalid_study_report" }, 400);
    }
    await markSent(env.DB, endpointHash, studyDate);
    return json({ ok: true });
  } catch {
    return json({ error: "push_unavailable" }, 503);
  }
}
