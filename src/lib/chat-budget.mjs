/**
 * Daily chat budget (#35): one global turn counter (the hard cost ceiling) and
 * one counter per IP, both reset at 00:00 UTC. Plain ESM so the Worker's
 * Durable Object (`ChatBudget`, wired in scripts/write-cf-entry.mjs), the
 * per-isolate fallback in chat-limit.ts and `node --test` share one copy.
 *
 * A refused turn counts nowhere: a full per-IP budget can't use up the global
 * one, and a full global budget doesn't burn anyone's per-IP turns.
 */

export const DAY_MS = 24 * 60 * 60 * 1000;
/** CHAT_DAILY_GLOBAL / CHAT_DAILY_PER_IP override these (chat-limit.ts). */
export const DEFAULT_DAILY = Object.freeze({ global: 2000, perIp: 60 });

export const dayStart = (now) => Math.floor(now / DAY_MS) * DAY_MS;
/** Whole seconds until the next 00:00 UTC, at least 1. */
export const secondsToMidnight = (now) =>
  Math.max(1, Math.ceil((dayStart(now) + DAY_MS - now) / 1000));

async function clearPrefix(storage, prefix) {
  if (typeof storage.list === "function" && typeof storage.delete === "function") {
    const listed = await storage.list({ prefix });
    const keys =
      listed && typeof listed.keys === "function" ? [...listed.keys()] : Object.keys(listed ?? {});
    for (const key of keys) await storage.delete(key);
    return;
  }
  await storage.deleteAll();
}

async function migrateLegacyChat(storage) {
  if (typeof storage.list !== "function" || typeof storage.delete !== "function") return;
  if ((await storage.get("chat:day")) !== undefined) return;
  const legacyDay = await storage.get("day");
  if (legacyDay === undefined) return;
  const legacyGlobal = await storage.get("global");
  if (legacyGlobal !== undefined && (await storage.get("chat:global")) === undefined) {
    await storage.put("chat:global", legacyGlobal);
  }
  const listed = await storage.list({ prefix: "ip:" });
  const entries =
    listed && typeof listed.entries === "function"
      ? [...listed.entries()]
      : Object.entries(listed ?? {});
  for (const [key, value] of entries) {
    if ((await storage.get(`chat:${key}`)) === undefined) {
      await storage.put(`chat:${key}`, value);
    }
  }
  await storage.put("chat:day", legacyDay);
  for (const key of ["global", "day", ...entries.map(([key]) => key)]) {
    await storage.delete(key);
  }
}

/**
 * Takes one turn for `ip` if both budgets have room. The caller serializes calls.
 */
export async function takeBudget(storage, ip, now, limits, prefix = "chat:") {
  if (prefix === "chat:") await migrateLegacyChat(storage);
  const day = dayStart(now);
  const dayKey = `${prefix}day`;
  const globalKey = `${prefix}global`;
  const ipKey = `${prefix}ip:${ip}`;
  if ((await storage.get(dayKey)) !== day) {
    await clearPrefix(storage, prefix);
    await storage.put(dayKey, day);
  }
  const used = (await storage.get(globalKey)) ?? 0;
  const mine = (await storage.get(ipKey)) ?? 0;
  if (mine >= limits.perIp)
    return { ok: false, scope: "ip_day", retryAfter: secondsToMidnight(now) };
  if (used >= limits.global) {
    return { ok: false, scope: "global_day", retryAfter: secondsToMidnight(now) };
  }
  await storage.put(globalKey, used + 1);
  await storage.put(ipKey, mine + 1);
  return { ok: true };
}

const SESSION_CLEANUP_KEY = "session:cleanup";
const SESSION_CLEANUP_INTERVAL_MS = 60_000;

function sessionEntries(listed) {
  return listed && typeof listed.entries === "function"
    ? [...listed.entries()]
    : Object.entries(listed ?? {});
}

function sessionState(value) {
  if (!value || typeof value !== "object") return null;
  const { exp, n, nonce, scenarioId } = value;
  if (
    !Number.isSafeInteger(exp) ||
    !Number.isSafeInteger(n) ||
    typeof nonce !== "string" ||
    typeof scenarioId !== "string"
  ) {
    return null;
  }
  return { exp, n, nonce, scenarioId };
}

export async function cleanupExpiredSessions(storage, now) {
  const last = await storage.get(SESSION_CLEANUP_KEY);
  if (typeof last === "number" && now - last < SESSION_CLEANUP_INTERVAL_MS) return;
  const listed =
    typeof storage.list === "function" ? await storage.list({ prefix: "session:" }) : new Map();
  for (const [key, value] of sessionEntries(listed)) {
    if (key === SESSION_CLEANUP_KEY) continue;
    const state = sessionState(value);
    if (!state || state.exp <= now) await storage.delete(key);
  }
  await storage.put(SESSION_CLEANUP_KEY, now);
}

export async function getSessionState(storage, key, now) {
  await cleanupExpiredSessions(storage, now);
  const state = sessionState(await storage.get(key));
  if (!state) return null;
  if (state.exp <= now) {
    await storage.delete(key);
    return null;
  }
  return state;
}

export async function takeSessionState(storage, key, expected, next, now) {
  const current = await getSessionState(storage, key, now);
  if (
    !current ||
    current.exp !== expected.exp ||
    current.n !== expected.n ||
    current.nonce !== expected.nonce ||
    current.scenarioId !== expected.scenarioId
  ) {
    return false;
  }
  await storage.put(key, sessionState(next));
  return true;
}

export async function resetSessionState(storage, key, value, now) {
  await cleanupExpiredSessions(storage, now);
  await storage.put(key, sessionState(value));
}

/** In-memory storage with the same async API (local / tests). */
export function memoryStorage() {
  const map = new Map();
  return {
    get: async (k) => map.get(k),
    put: async (k, v) => void map.set(k, v),
    deleteAll: async () => void map.clear(),
    list: async ({ prefix = "" } = {}) =>
      new Map([...map].filter(([key]) => key.startsWith(prefix))),
    delete: async (k) => void map.delete(k),
  };
}

/**
 * The Durable Object class, built on `Base` (DurableObject from
 * "cloudflare:workers" in the Worker; a stub in tests). One instance
 * (`idFromName("global")`) holds every counter, so the caps are global.
 * Durable Objects already gate storage I/O; the explicit queue makes the
 * read-check-write of `take` atomic even across awaits.
 */
export function makeChatBudget(Base) {
  return class ChatBudget extends Base {
    #queue = Promise.resolve();
    /** RPC: `{ ok: true }` or `{ ok: false, scope, retryAfter }`. */
    take(ip, now, limits, prefix = "chat:") {
      const run = this.#queue.then(() =>
        takeBudget(this.ctx.storage, String(ip), now, limits, prefix),
      );
      this.#queue = run.then(
        () => {},
        () => {},
      );
      return run;
    }
    getSession(key, now) {
      const run = this.#queue.then(() => getSessionState(this.ctx.storage, key, now));
      this.#queue = run.then(
        () => {},
        () => {},
      );
      return run;
    }
    takeSession(key, expected, next, now) {
      const run = this.#queue.then(() =>
        takeSessionState(this.ctx.storage, key, expected, next, now),
      );
      this.#queue = run.then(
        () => {},
        () => {},
      );
      return run;
    }
    resetSession(key, value, now) {
      const run = this.#queue.then(() => resetSessionState(this.ctx.storage, key, value, now));
      this.#queue = run.then(
        () => {},
        () => {},
      );
      return run;
    }
  };
}
