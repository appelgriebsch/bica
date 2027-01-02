/**
 * Anonymous chat limits (#35, replacing #13's per-user limits); every turn is
 * billed to MISTRAL_API_KEY. Keyed by client IP (`cf-connecting-ip`, IPv6 by /64),
 * never by identity.
 * - Burst: the Rate Limiting binding CHAT_RATE (wrangler.toml, 6 per 60 s,
 *   across isolates). Without it (local / tests), per isolate in memory.
 * - Daily: the Durable Object CHAT_BUDGET (`ChatBudget`, chat-budget.mjs) holds
 *   the global and per-IP day counters, reset at 00:00 UTC. Without the
 *   binding, the same logic runs per isolate in memory.
 * A burst refusal doesn't use daily turns.
 */
import {
  DEFAULT_DAILY,
  makeChatBudget,
  memoryStorage,
  type BudgetVerdict,
  type DailyLimits,
} from "@/lib/chat-budget.mjs";
import type { SessionState } from "@/lib/chat-budget.mjs";
import type { SessionStore } from "@/lib/chat-gate";

export type Limits = { perMinute: number; dailyGlobal: number; dailyPerIp: number };
export type LimitScope = "burst" | "ip_day" | "global_day";
export type Verdict = { ok: true } | { ok: false; retryAfter: number; scope: LimitScope };

/** perMinute must match CHAT_RATE's `simple.limit` in wrangler.toml. */
export const DEFAULT_LIMITS: Limits = {
  perMinute: 6,
  dailyGlobal: DEFAULT_DAILY.global,
  dailyPerIp: DEFAULT_DAILY.perIp,
};

export const DEFAULT_TTS_LIMITS: Limits = {
  perMinute: 30,
  dailyGlobal: 10_000,
  dailyPerIp: 200,
};

const positive = (v: string | undefined, d: number) => (v && /^[1-9]\d*$/.test(v) ? Number(v) : d);

/** CHAT_DAILY_GLOBAL and CHAT_DAILY_PER_IP (Worker vars) override the defaults. */
export function limitsFromEnv(env: Record<string, string | undefined> = process.env): Limits {
  return {
    ...DEFAULT_LIMITS,
    dailyGlobal: positive(env.CHAT_DAILY_GLOBAL, DEFAULT_LIMITS.dailyGlobal),
    dailyPerIp: positive(env.CHAT_DAILY_PER_IP, DEFAULT_LIMITS.dailyPerIp),
  };
}

export function ttsLimitsFromEnv(
  env: { TTS_DAILY_GLOBAL?: string; TTS_DAILY_PER_IP?: string } = process.env,
): Limits {
  return {
    ...DEFAULT_TTS_LIMITS,
    dailyGlobal: positive(env.TTS_DAILY_GLOBAL, DEFAULT_TTS_LIMITS.dailyGlobal),
    dailyPerIp: positive(env.TTS_DAILY_PER_IP, DEFAULT_TTS_LIMITS.dailyPerIp),
  };
}

/**
 * The limiter key for a client address: IPv4 as is, IPv6 truncated to its /64
 * (one subscriber usually gets a whole /64). Missing → "unknown" (one shared
 * bucket; on Workers cf-connecting-ip is always set).
 */
export function ipKey(raw: string | null | undefined): string {
  const ip = (raw ?? "").trim().toLowerCase();
  if (!ip) return "unknown";
  if (!ip.includes(":")) return ip;
  // IPv4-mapped IPv6 (::ffff:1.2.3.4) is that IPv4 address.
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(ip);
  if (mapped) return mapped[1];
  const [head, tail = ""] = ip.split("::");
  const h = head ? head.split(":") : [];
  const t = ip.includes("::") && tail ? tail.split(":") : [];
  const groups = ip.includes("::")
    ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill("0"), ...t]
    : h;
  return (
    groups
      .slice(0, 4)
      .map((g) => g.replace(/^0+(?=.)/, "") || "0")
      .join(":") + "::/64"
  );
}

/**
 * The client address for the limiter and Turnstile's remoteip: CF-Connecting-IP
 * only (set by Cloudflare, not spoofable on Workers). X-Forwarded-For and
 * x-real-ip are never read (#17; Avery W1 on #38). Missing → "unknown".
 */
export function clientIp(get: (name: string) => string | null | undefined): string {
  return get("cf-connecting-ip")?.trim() || "unknown";
}

/** True when the burst limit lets this key through. */
export type Burst = (key: string, now: number) => Promise<boolean>;
/** Takes a daily turn for this key, or says which day cap refused it. */
export type Budget = (
  key: string,
  now: number,
  l: DailyLimits,
  prefix?: string,
) => Promise<BudgetVerdict>;

/** The Cloudflare Rate Limiting binding. */
export type RateLimitBinding = { limit(o: { key: string }): Promise<{ success: boolean }> };
export const bindingBurst =
  (rl: RateLimitBinding): Burst =>
  async (key) =>
    (await rl.limit({ key })).success;

/** Per-minute fixed window, per isolate. */
export function memoryBurst(perMinute: number): Burst {
  const hits = new Map<string, { at: number; n: number }>();
  let lastWindow = -1;
  return async (key, now) => {
    const at = Math.floor(now / 60_000) * 60_000;
    if (at !== lastWindow) {
      // New minute: drop entries older than the previous window so the map
      // stays bounded to ~2 minutes of unique keys, not the isolate's lifetime.
      const cutoff = at - 60_000;
      for (const [k, v] of hits) {
        if (v.at < cutoff) hits.delete(k);
      }
      lastWindow = at;
    }
    const h = hits.get(key);
    const n = h?.at === at ? h.n + 1 : 1;
    hits.set(key, { at, n });
    return n <= perMinute;
  };
}

/** The Durable Object namespace binding (RPC stub). */
export type BudgetNamespace = {
  idFromName(name: string): unknown;
  get(id: unknown): {
    take(ip: string, now: number, l: DailyLimits, prefix?: string): Promise<BudgetVerdict>;
  };
};

export type SessionNamespace = {
  idFromName(name: string): unknown;
  get(id: unknown): {
    getSession(key: string, now: number): Promise<SessionState | null>;
    takeSession(
      key: string,
      expected: SessionState,
      next: SessionState,
      now: number,
    ): Promise<boolean>;
    resetSession(key: string, value: SessionState, now: number): Promise<void>;
  };
};
/** Every request goes to the one global ChatBudget instance. */
export const bindingBudget =
  (ns: BudgetNamespace): Budget =>
  (key, now, l, prefix) => {
    const target = ns.get(ns.idFromName("global"));
    return prefix === undefined ? target.take(key, now, l) : target.take(key, now, l, prefix);
  };

/** The same counters per isolate (no DO binding: local / tests). */
export function memoryBudget(): Budget {
  const Local = makeChatBudget(
    class {
      ctx = { storage: memoryStorage() };
    },
  );
  const b = new Local();
  return (key, now, l, prefix) =>
    prefix === undefined ? b.take(key, now, l) : b.take(key, now, l, prefix);
}

let memorySessions: SessionStore | undefined;

export function chatSessionStore(
  vars: Record<string, string | undefined> = process.env,
): SessionStore {
  const namespace = g.__env__?.CHAT_SESSION;
  if (namespace) {
    const target = () => namespace.get(namespace.idFromName("global"));
    return {
      get: (key, now) => target().getSession(key, now),
      take: (key, expected, next, now) => target().takeSession(key, expected, next, now),
      reset: (key, value, now) => target().resetSession(key, value, now),
    };
  }
  if (vars.BICA_STAGE) throw new Error("chat_session_unavailable");
  if (!memorySessions) {
    const Local = makeChatBudget(
      class {
        ctx = { storage: memoryStorage() };
      },
    );
    const local = new Local();
    memorySessions = {
      get: (key, now) => local.getSession(key, now),
      take: (key, expected, next, now) => local.takeSession(key, expected, next, now),
      reset: (key, value, now) => local.resetSession(key, value, now),
    };
  }
  return memorySessions;
}

export async function checkChatLimit(
  key: string,
  now: number,
  { burst, budget, limits }: { burst: Burst; budget: Budget; limits: Limits },
): Promise<Verdict> {
  if (!(await burst(key, now))) return { ok: false, retryAfter: 60, scope: "burst" };
  const r = await budget(key, now, { global: limits.dailyGlobal, perIp: limits.dailyPerIp });
  return r.ok ? { ok: true } : { ok: false, retryAfter: r.retryAfter, scope: r.scope };
}

export async function checkTtsLimit(
  key: string,
  now: number,
  { burst, budget, limits }: { burst: Burst; budget: Budget; limits: Limits },
): Promise<Verdict> {
  if (!(await burst(key, now))) return { ok: false, retryAfter: 60, scope: "burst" };
  const r = await budget(
    key,
    now,
    { global: limits.dailyGlobal, perIp: limits.dailyPerIp },
    "tts:",
  );
  return r.ok ? { ok: true } : { ok: false, retryAfter: r.retryAfter, scope: r.scope };
}

type ChatEnv = {
  CHAT_RATE?: RateLimitBinding;
  CHAT_BUDGET?: BudgetNamespace;
  CHAT_SESSION?: SessionNamespace;
  TTS_RATE?: RateLimitBinding;
};
const g = globalThis as typeof globalThis & { __env__?: ChatEnv };
let memory: { burst: Burst; budget: Budget } | undefined;

/** The CHAT_RATE / CHAT_BUDGET bindings when this request has them, else this isolate's memory. */
export function chatLimiter(vars: Record<string, string | undefined> = process.env) {
  const env = g.__env__;
  if (vars.BICA_STAGE) {
    if (!env?.CHAT_RATE) throw new Error("chat_rate_unavailable");
    if (!env?.CHAT_BUDGET) throw new Error("chat_budget_unavailable");
  }
  memory ??= { burst: memoryBurst(DEFAULT_LIMITS.perMinute), budget: memoryBudget() };
  return {
    burst: env?.CHAT_RATE ? bindingBurst(env.CHAT_RATE) : memory.burst,
    budget: env?.CHAT_BUDGET ? bindingBudget(env.CHAT_BUDGET) : memory.budget,
    limits: limitsFromEnv(vars),
  };
}

export type TtsLimitEnv = {
  TTS_DAILY_GLOBAL?: string;
  TTS_DAILY_PER_IP?: string;
  CHAT_BUDGET?: BudgetNamespace;
  TTS_RATE?: RateLimitBinding;
};

let ttsMemory: { burst: Burst; budget: Budget } | undefined;

export function ttsLimiter(vars: TtsLimitEnv = process.env as TtsLimitEnv) {
  const binding = vars.CHAT_BUDGET ?? g.__env__?.CHAT_BUDGET;
  const rate = vars.TTS_RATE ?? g.__env__?.TTS_RATE;
  const staged = (vars as Record<string, string | undefined>).BICA_STAGE;
  if (staged) {
    if (!rate) throw new Error("tts_rate_unavailable");
    if (!binding) throw new Error("tts_budget_unavailable");
  }
  ttsMemory ??= {
    burst: memoryBurst(DEFAULT_TTS_LIMITS.perMinute),
    budget: memoryBudget(),
  };
  const bindingBurstLimit = rate ? bindingBurst(rate) : null;
  return {
    burst: bindingBurstLimit
      ? (key: string, now: number) => bindingBurstLimit(`tts:burst:${key}`, now)
      : ttsMemory.burst,
    budget: binding ? bindingBudget(binding) : ttsMemory.budget,
    limits: ttsLimitsFromEnv(vars),
  };
}
