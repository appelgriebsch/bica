export const ORIGIN = "https://bica-staging.appelgriebsch.workers.dev";
export const SHA = "f3f52938b4151290d8331d81dc66eaba59d71b00";
export const VERSION = "de0bef8e-b625-42dc-8748-5b0a02d79bd7";
export const SHORT = "f3f5293";
export const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
export const ROOT = "/agent/repos/bica/test-run";

export async function request(path, { method = "GET", body, headers = {}, timeoutMs = 20000 } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  const started = performance.now();
  try {
    const res = await fetch(ORIGIN + path, {
      method,
      body,
      redirect: "manual",
      signal: ctrl.signal,
      headers: { "user-agent": UA, accept: "*/*", ...headers },
    });
    const buf = Buffer.from(await res.arrayBuffer());
    const ms = performance.now() - started;
    const hdr = {};
    res.headers.forEach((v, k) => {
      hdr[k.toLowerCase()] = v;
    });
    return { status: res.status, headers: hdr, body: buf, ms, path, method };
  } finally {
    clearTimeout(t);
  }
}

export function textOf(res) {
  return res.body.toString("utf8");
}

export function percentile(sorted, p) {
  if (!sorted.length) return null;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

export function round(n, d = 2) {
  if (n == null || Number.isNaN(n)) return null;
  const f = 10 ** d;
  return Math.round(n * f) / f;
}
