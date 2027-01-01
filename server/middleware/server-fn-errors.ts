/**
 * Some server-function failures happen before function middleware runs (#28,
 * #55). TanStack decodes the payload, then looks up the id, and serializes
 * either miss as a 500. This wraps the response: an undecodable body is a
 * 400, an unknown id is a 404. A real server fault stays 500.
 */
import { readCapped } from "../../src/lib/csp-report.mjs";
import {
  isUndecodablePayloadError,
  isUnknownServerFnError,
} from "../../src/lib/server-fn-status.mjs";

interface ServerFnErrorsEvent {
  url: URL;
  req: Request;
}

const MAX_BODY_BYTES = 64 * 1024;

const jsonError = (status: number, error: string) =>
  new Response(JSON.stringify({ error }), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

export default async function serverFnErrorsMiddleware(
  event: ServerFnErrorsEvent,
  next: () => unknown | Promise<unknown>,
): Promise<unknown> {
  if (!event.url.pathname.includes("/_serverFn/")) return next();
  if (event.req.method === "POST") {
    const contentType = event.req.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
    if (contentType !== "application/json") {
      return jsonError(415, "unsupported_media_type");
    }
    const declared = Number(event.req.headers.get("content-length"));
    if (declared > MAX_BODY_BYTES) return jsonError(413, "payload_too_large");
    const text = await readCapped(event.req.clone(), MAX_BODY_BYTES);
    if (text === null) return jsonError(413, "payload_too_large");
    try {
      JSON.parse(text);
    } catch {
      return jsonError(400, "invalid_input");
    }
  }
  const result = await next();
  if (!(result instanceof Response) || result.status !== 500) return result;
  const body = await result.clone().text();
  if (isUndecodablePayloadError(body)) return jsonError(400, "invalid_input");
  if (isUnknownServerFnError(body)) return jsonError(404, "not_found");
  return result;
}
