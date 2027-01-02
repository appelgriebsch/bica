/**
 * Turnstile gate for `sendChat` (#35). A fresh token creates server-side
 * session state in ChatBudget. The signed cookie lasts 30 min and carries its
 * expiry, a replay-detecting count and a hash of the client IP key. ChatBudget
 * authoritatively checks the count and scene, then increments atomically after
 * the request limits pass. No user identity is involved.
 */

export const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
export const CHAT_COOKIE = "bica_chat";
export const SESSION_TTL_MS = 30 * 60 * 1000;
/** Turns one verification covers (the token's own turn included). */
export const TURNS_PER_VERIFY = 10;
export const SITEVERIFY_TIMEOUT_MS = 10_000;
export const MAX_TOKEN_LENGTH = 2048;

/** TURNSTILE_HOSTNAMES: comma-separated hostnames siteverify may report. Spaces are not separators, so "a b" is one token and fails closed. */
export function parseHostnames(v: string | undefined): Set<string> {
  return new Set(
    (v ?? "")
      .split(",")
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean),
  );
}

import type { SessionState } from "@/lib/chat-budget.mjs";
import { TURNSTILE_ACTION } from "@/lib/turnstile-keys.mjs";

export { TURNSTILE_ACTION, TURNSTILE_TEST_KEYS } from "@/lib/turnstile-keys.mjs";

/**
 * Cloudflare's canonical siteverify (developers.cloudflare.com/turnstile/spin):
 * true only for `success === true` with our action and an allowed hostname.
 * An empty or oversized token, or an empty allowlist, never reaches fetch; a
 * fetch error, timeout or non-OK response fails closed. The secret only goes
 * into the request body and is never logged.
 */
export async function verifyTurnstile(
  token: string | undefined,
  secret: string,
  ip: string | undefined,
  hostnames: Set<string>,
  f: typeof fetch = fetch,
): Promise<boolean> {
  if (typeof token !== "string" || token.length === 0 || token.length > MAX_TOKEN_LENGTH) {
    return false;
  }
  if (hostnames.size === 0) return false;
  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set("remoteip", ip);
  let out: { success?: unknown; action?: unknown; hostname?: unknown } | null;
  try {
    const res = await f(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(SITEVERIFY_TIMEOUT_MS),
    });
    if (!res.ok) return false;
    out = await res.json();
  } catch {
    return false;
  }
  return (
    out?.success === true &&
    out.action === TURNSTILE_ACTION &&
    typeof out.hostname === "string" &&
    hostnames.has(out.hostname.toLowerCase())
  );
}

const enc = new TextEncoder();
const b64url = (buf: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const fromB64url = (s: string) => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0)) as Uint8Array<ArrayBuffer>;
};
const hmacKey = (secret: string) =>
  crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);

export type Session = { exp: number; n: number; nonce: string };

/** Minimum CHAT_SESSION_SECRET length in bytes; shorter or missing → chat unavailable. */
export const MIN_SESSION_SECRET_BYTES = 32;
export const sessionSecretOk = (v: string | undefined): v is string =>
  !!v && enc.encode(v).length >= MIN_SESSION_SECRET_BYTES;

/** SHA-256 of the client's limiter key (ipKey: IPv4, or IPv6 /64), base64url, 22 chars. */
async function ipTag(bind: string): Promise<string> {
  return b64url(await crypto.subtle.digest("SHA-256", enc.encode(bind))).slice(0, 22);
}

function newNonce(): string {
  const bytes = new Uint8Array(9);
  crypto.getRandomValues(bytes);
  return b64url(bytes.buffer as ArrayBuffer);
}

/**
 * `v2.<exp>.<n>.<nonce>.<iptag>.<hmac>`. The HMAC covers the IP tag and nonce,
 * so the cookie only works from the same IPv4 address or IPv6 /64 it was issued
 * to. The nonce makes each verification's session row unique even when two
 * Turnstile successes from one IP land in the same millisecond. The count is a
 * replay hint; ChatBudget remains authoritative.
 */
export async function signSession(secret: string, s: Session, bind: string): Promise<string> {
  const payload = `v2.${s.exp}.${s.n}.${s.nonce}.${await ipTag(bind)}`;
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(payload));
  return `${payload}.${b64url(sig)}`;
}

/** The session if signed, unexpired and issued to this `bind` (ipKey), else null. */
export async function readSession(
  secret: string,
  value: string | undefined,
  now: number,
  bind: string,
): Promise<Session | null> {
  const m = /^v2\.(\d{1,15})\.(\d{1,4})\.([A-Za-z0-9_-]{12})\.([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{43})$/.exec(
    value ?? "",
  );
  if (!m) return null;
  if (m[4] !== (await ipTag(bind))) return null;
  let sig: Uint8Array<ArrayBuffer>;
  try {
    sig = fromB64url(m[5]);
  } catch {
    return null;
  }
  const ok = await crypto.subtle.verify(
    "HMAC",
    await hmacKey(secret),
    sig,
    enc.encode(`v2.${m[1]}.${m[2]}.${m[3]}.${m[4]}`),
  );
  const s = { exp: Number(m[1]), n: Number(m[2]), nonce: m[3] };
  return ok && s.exp > now ? s : null;
}

async function sessionKey(session: Session, bind: string): Promise<string> {
  return `session:${session.exp}:${session.nonce}:${await ipTag(bind)}`;
}

export type SessionStore = {
  get(key: string, now: number): Promise<SessionState | null>;
  take(key: string, expected: SessionState, next: SessionState, now: number): Promise<boolean>;
  reset(key: string, value: SessionState, now: number): Promise<void>;
};

export type GateResult = {
  ok: boolean;
  cookie?: string;
  commit?: () => Promise<GateResult>;
};

export async function checkGate({
  token,
  cookie,
  secret,
  sessionSecret,
  ip,
  bind,
  hostnames,
  now,
  sessions,
  scenarioId,
  fetch: f = fetch,
}: {
  token: string | undefined;
  cookie: string | undefined;
  secret: string;
  sessionSecret: string | undefined;
  ip: string | undefined;
  bind: string;
  hostnames: Set<string>;
  now: number;
  sessions: SessionStore;
  scenarioId: string;
  fetch?: typeof fetch;
}): Promise<GateResult> {
  if (!sessionSecret) {
    if (!(await verifyTurnstile(token, secret, ip, hostnames, f))) return { ok: false };
    return { ok: true };
  }
  const session = await readSession(sessionSecret, cookie, now, bind);
  if (session && session.n < TURNS_PER_VERIFY) {
    const key = await sessionKey(session, bind);
    const stored = await sessions.get(key, now);
    if (
      stored?.exp === session.exp &&
      stored.n === session.n &&
      stored.nonce === session.nonce &&
      stored.scenarioId === scenarioId
    ) {
      const next = { exp: session.exp, n: session.n + 1, nonce: session.nonce, scenarioId };
      return {
        ok: true,
        commit: async () => {
          if (!(await sessions.take(key, stored, next, now))) return { ok: false };
          return { ok: true, cookie: await signSession(sessionSecret, next, bind) };
        },
      };
    }
  }
  if (!(await verifyTurnstile(token, secret, ip, hostnames, f))) return { ok: false };
  const next = { exp: now + SESSION_TTL_MS, n: 1, nonce: newNonce(), scenarioId };
  const key = await sessionKey(next, bind);
  return {
    ok: true,
    commit: async () => {
      await sessions.reset(key, next, now);
      return { ok: true, cookie: await signSession(sessionSecret, next, bind) };
    },
  };
}
