/**
 * /api/csp-report logic (#28). Plain ESM so `node --test` can drive it.
 * Reports are logged to Workers observability, never stored. Capped per
 * isolate (20 per 60 s) so a noisy page can't flood the logs, and the body is
 * capped at 8 KB: 413 on a larger content-length, and the stream is read only
 * until it passes the cap (a missing or lying content-length can't make us
 * buffer more). A 413 does not take a rate-limit slot. The logged text is cut
 * to 2 KB.
 */
export const WINDOW_MS = 60_000;
export const MAX_PER_WINDOW = 20;
export const MAX_BODY_BYTES = 8 * 1024;

const CONTENT_TYPES = new Set(["application/csp-report", "application/reports+json"]);
const STRING_LIMITS = new Map(
  Object.entries({
    "document-uri": 512,
    referrer: 512,
    "violated-directive": 256,
    "effective-directive": 256,
    "blocked-uri": 512,
    "source-file": 512,
    disposition: 32,
  }),
);
const NUMBER_FIELDS = new Set(["line-number", "column-number", "status-code"]);
const URL_FIELDS = new Set(["document-uri", "referrer", "blocked-uri", "source-file"]);
const FIELD_ALIASES = new Map([
  ["document-url", "document-uri"],
  ["blocked-url", "blocked-uri"],
  ["documentURL", "document-uri"],
  ["blockedURL", "blocked-uri"],
  ["effectiveDirective", "effective-directive"],
  ["sourceFile", "source-file"],
  ["statusCode", "status-code"],
  ["lineNumber", "line-number"],
  ["columnNumber", "column-number"],
]);

const CSP_KEYWORDS = new Set([
  "inline",
  "eval",
  "wasm-eval",
  "self",
  "unsafe-inline",
  "unsafe-eval",
  "none",
  "data",
  "blob",
  "filesystem",
  "mediastream",
]);

function sanitizeUrl(value, limit) {
  const trimmed = value.trim();
  if (CSP_KEYWORDS.has(trimmed.toLowerCase())) return trimmed.slice(0, limit);
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return `${url.origin}${url.pathname}`.slice(0, limit);
  } catch {
    return null;
  }
}

function parseReports(body) {
  let parsed;
  try {
    parsed = JSON.parse(body);
  } catch {
    return [];
  }
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    const report = parsed["csp-report"];
    return report && typeof report === "object" && !Array.isArray(report) ? [report] : [];
  }
  if (Array.isArray(parsed)) {
    return parsed
      .filter(
        (candidate) =>
          candidate &&
          typeof candidate === "object" &&
          candidate.type === "csp-violation" &&
          candidate.body &&
          typeof candidate.body === "object" &&
          !Array.isArray(candidate.body),
      )
      .map((candidate) => candidate.body);
  }
  return [];
}

function serializeReport(report) {
  if (!report) return null;
  const clean = {};
  for (const [key, value] of Object.entries(report)) {
    const outputKey = FIELD_ALIASES.get(key) ?? key;
    if (NUMBER_FIELDS.has(outputKey)) {
      if (typeof value === "number" && Number.isFinite(value)) clean[outputKey] = value;
      continue;
    }
    const limit = STRING_LIMITS.get(outputKey);
    if (!limit || typeof value !== "string") continue;
    const sanitized = URL_FIELDS.has(outputKey) ? sanitizeUrl(value, limit) : value.slice(0, limit);
    if (sanitized) clean[outputKey] = sanitized;
  }
  if (Object.keys(clean).length === 0) return null;
  let serialized = JSON.stringify(clean);
  if (serialized.length > 2048) {
    const compact = Object.fromEntries(
      Object.entries(clean).map(([key, value]) => [
        key,
        typeof value === "string" ? value.slice(0, 64) : value,
      ]),
    );
    serialized = JSON.stringify(compact);
  }
  return serialized;
}

function serializeReports(body) {
  return parseReports(body)
    .map((report) => serializeReport(report))
    .filter((serialized) => serialized !== null);
}

const noContent = () =>
  new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
const tooLarge = () =>
  new Response(null, { status: 413, headers: { "cache-control": "no-store" } });

/** Body text, or null once it passes `max` bytes (reading stops there). */
export async function readCapped(request, max = MAX_BODY_BYTES) {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let off = 0;
  for (const c of chunks) {
    all.set(c, off);
    off += c.byteLength;
  }
  return new TextDecoder().decode(all);
}

export function createCspReportHandler({ log = console.warn, now = Date.now } = {}) {
  let windowStart = 0;
  let count = 0;
  return async function handle(request) {
    const length = Number(request.headers.get("content-length"));
    if (length > MAX_BODY_BYTES) return tooLarge();
    const t = now();
    if (t - windowStart > WINDOW_MS) {
      windowStart = t;
      count = 0;
    }
    // Fast path: a full window answers without reading the body.
    if (count >= MAX_PER_WINDOW) return noContent();
    const body = await readCapped(request).catch(() => "");
    if (body === null) return tooLarge();
    // Re-check and increment with no await in between: concurrent requests
    // cannot both pass. Every accepted request counts, even an invalid body.
    if (count >= MAX_PER_WINDOW) return noContent();
    count += 1;
    const contentType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
    if (!CONTENT_TYPES.has(contentType)) return noContent();
    let logged = 0;
    for (const serialized of serializeReports(body)) {
      if (logged >= MAX_PER_WINDOW) break;
      logged += 1;
      log("[bica] csp-report", serialized);
    }
    return noContent();
  };
}
