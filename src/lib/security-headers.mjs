/**
 * Security headers (#28). Plain ESM so the Nitro middleware, the router and
 * `node --test` share one copy.
 *
 * - STATIC_SECURITY_HEADERS go on every Worker response (server/middleware/
 *   00-security-headers.ts). Workers Static Assets serve files without running
 *   the Worker, so public/_headers repeats them for `/*`; a test keeps the two
 *   in sync.
 * - The CSP carries a per-request nonce, so only the Worker can send it. The
 *   router (src/router.tsx) mints the nonce, sets the header and hands the
 *   nonce to TanStack's scripts.
 * - Report-Only unless CSP_ENFORCE=1. Staging and production both set that var.
 */
export const STATIC_SECURITY_HEADERS = Object.freeze({
  // ponytail: no `preload` until the production domain is final.
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-content-type-options": "nosniff",
  // Camera: same-origin only, for scanning progress QR codes (#36). Mic:
  // same-origin only, for Spoken Conversas (#83, ADR 0020) — microphone=()
  // blocked the app's own mic (#151). Geolocation stays off.
  "permissions-policy": "camera=(self), geolocation=(), microphone=(self)",
  // No sign-in popup since #33, so no opener allowance is needed.
  "cross-origin-opener-policy": "same-origin",
  // Reporting API endpoint for the CSP's `report-to` (report-uri stays for
  // browsers without it).
  "reporting-endpoints": 'csp-endpoint="/api/csp-report"',
});

/** Cloudflare Turnstile origin (#35). */
export const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";

/** Cloudflare Web Analytics beacon and RUM origins (ADR 0011). */
export const CF_BEACON_ORIGIN = "https://static.cloudflareinsights.com";
export const CF_RUM_ORIGIN = "https://cloudflareinsights.com";

export const CSP_REPORT_PATH = "/api/csp-report";
export const CSP_HEADER = "content-security-policy";
export const CSP_REPORT_ONLY_HEADER = "content-security-policy-report-only";

/**
 * Sonner injects its toaster CSS at module load (#428): `__insertCSS` appends
 * an empty `<style>` element to `<head>`, then writes the CSS text into it.
 * CSP3 checks both states against `style-src-elem`, so both SHA-256 hashes are
 * pinned there — the empty sheet and the sonner 2.0.8 toaster CSS — instead of
 * widening the directive to 'unsafe-inline'. A sonner upgrade that changes the
 * injected CSS fails scripts/issue-428.test.mjs; update these pins then.
 */
export const SONNER_STYLE_HASHES = Object.freeze([
  "47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=",
  "StEaX+se6YS7pqjzrzMIA0KaX9zF/8zAhvQXZAe5epY=",
]);

/** Header name for the CSP: enforced only when CSP_ENFORCE is "1"/"true". */
export function cspHeaderName(enforce) {
  return enforce === "1" || enforce === "true" || enforce === true
    ? CSP_HEADER
    : CSP_REPORT_ONLY_HEADER;
}

/** 128 random bits, base64. */
export function newNonce() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

export function buildCsp(nonce) {
  return [
    "default-src 'self'",
    // 'strict-dynamic': chunks inserted by a nonced script are trusted; host
    // allowlists are ignored. The hosts below stay as the fallback for browsers
    // without 'strict-dynamic': challenges.cloudflare.com (Turnstile, #35) and
    // static.cloudflareinsights.com (the analytics beacon injected by the app
    // bundle, ADR 0011).
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${TURNSTILE_ORIGIN} ${CF_BEACON_ORIGIN}`,
    // style-src-elem requires the per-request nonce on <style> blocks in
    // CSP3 browsers, blocking style-block injection. style-src stays as the
    // fallback for older browsers and covers style attributes (React/sonner
    // inline styles). The two SHA-256 pins let sonner's runtime <style>
    // through (#428): the empty element it appends and the toaster CSS it
    // writes into it. scripts/issue-428.test.mjs fails when they drift.
    // ponytail: style-src-attr 'unsafe-inline' remains for React style props
    // and sonner positioning; tighten when those move to nonced <style> blocks.
    "style-src 'self' 'unsafe-inline'",
    `style-src-elem 'self' 'nonce-${nonce}' ${SONNER_STYLE_HASHES.map((h) => `'sha256-${h}'`).join(" ")}`,
    "img-src 'self' data: blob:",
    "font-src 'self'",
    // Server fns, /api/*, ping, Turnstile, and the analytics RUM post
    // (cloudflareinsights.com, ADR 0011). Mistral is called server-side.
    `connect-src 'self' ${TURNSTILE_ORIGIN} ${CF_RUM_ORIGIN}`,
    // The Turnstile widget iframe (#35); nothing else is framed.
    `frame-src ${TURNSTILE_ORIGIN}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "media-src 'self' blob:",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    `report-uri ${CSP_REPORT_PATH}`,
    "report-to csp-endpoint",
  ].join("; ");
}

/**
 * CSP for the static SPA shell ( precached as /_shell and served offline by
 * the service worker). The shell has no per-request nonce, so every inline
 * script is pinned by its SHA-256 hash instead. No 'strict-dynamic': the
 * shell's scripts are static and known at build time.
 *
 * @param {string[]} hashes base64-encoded SHA-256 hashes of inline script bodies
 */
export function buildShellCsp(hashes) {
  const scriptSrc = [
    "script-src 'self'",
    ...hashes.map((h) => `'sha256-${h}'`),
    TURNSTILE_ORIGIN,
    CF_BEACON_ORIGIN,
  ].join(" ");
  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self' ${TURNSTILE_ORIGIN} ${CF_RUM_ORIGIN}`,
    `frame-src ${TURNSTILE_ORIGIN}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "media-src 'self' blob:",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
  ].join("; ");
}

/** The nonce named in a CSP header value, or undefined. */
export function nonceFromCsp(value) {
  const m = /'nonce-([A-Za-z0-9+/=_-]+)'/.exec(String(value ?? ""));
  return m ? m[1] : undefined;
}

/** Set every static header the response doesn't already carry. */
export function applyStaticSecurityHeaders(headers) {
  for (const [name, value] of Object.entries(STATIC_SECURITY_HEADERS)) {
    if (!headers.has(name)) headers.set(name, value);
  }
  return headers;
}
