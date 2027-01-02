import { generateRequestDetails, setVapidDetails } from "web-push";
import type { PushEnv } from "@/lib/push-api";
import { validEndpoint } from "@/lib/push-shared";
import { dayKeyInTimeZone, shiftDayKey } from "@/lib/push-time";
import {
  claimSent,
  deleteExpiredUnused,
  deleteSubscription,
  queryDuePage,
  unclaimSent,
  type PushSubscription,
} from "@/lib/push-store";

export type PushPayload = {
  title: string;
  body: string;
};

export type PushSender = (
  subscription: PushSubscription,
  payload: PushPayload,
  signal?: AbortSignal,
) => Promise<unknown>;
export type CronResult = {
  sent: number;
  deleted: number;
  failed: number;
  skipped: number;
  hasMore: boolean;
  errors: Record<string, number>;
};
export type CronOptions = {
  batchSize?: number;
  concurrency?: number;
  timeoutMs?: number;
};

const DEFAULT_BATCH_SIZE = 100;
const DEFAULT_CONCURRENCY = 5;
const DEFAULT_TIMEOUT_MS = 10_000;
/** Stay well under wrangler.toml's `limits.subrequests = 1000` per cron run. */
const MAX_PAGES_PER_RUN = 4;

class PushTimeoutError extends Error {}

class PushHttpError extends Error {
  constructor(readonly statusCode: number) {
    super(`push_http_${statusCode}`);
  }
}

export function createWebPushSender(env: PushEnv): PushSender {
  const publicKey = env.VAPID_PUBLIC_KEY;
  const privateKey = env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) throw new Error("push_unavailable");
  const subject = env.VAPID_SUBJECT ?? "https://bica.appelgriebsch.org";
  setVapidDetails(subject, publicKey, privateKey);
  return async (subscription, payload, signal) => {
    const details = generateRequestDetails(
      {
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth },
      },
      JSON.stringify(payload),
      { vapidDetails: { subject, publicKey, privateKey }, TTL: 60 },
    );
    const response = await fetch(details.endpoint, {
      method: details.method,
      headers: details.headers as Record<string, string>,
      body: Uint8Array.from(details.body),
      signal,
    });
    if (response.body) await response.body.cancel().catch(() => undefined);
    if (!response.ok) throw new PushHttpError(response.status);
  };
}

function errorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object" || !("statusCode" in error)) return undefined;
  const status = (error as { statusCode?: unknown }).statusCode;
  return typeof status === "number" ? status : undefined;
}

function errorCategory(error: unknown): string {
  if (error instanceof PushTimeoutError) return "timeout";
  const status = errorStatus(error);
  if (status === 429) return "rate_limited";
  if (status !== undefined && status >= 500) return "5xx";
  if (status !== undefined && status >= 400) return "4xx";
  return "network";
}

async function withinTimeout(
  start: (signal: AbortSignal) => Promise<unknown>,
  timeoutMs: number,
): Promise<unknown> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const pending = Promise.resolve().then(() => start(controller.signal));
  pending.catch(() => undefined);
  try {
    return await Promise.race([
      pending,
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          const error = new PushTimeoutError("push_timeout");
          controller.abort(error);
          reject(error);
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function formatPushCronLog(result: CronResult): string {
  return JSON.stringify({ event: "push_cron_complete", ...result });
}

export async function runPushCron(
  env: PushEnv,
  now = new Date(),
  send: PushSender = createWebPushSender(env),
  options: CronOptions = {},
): Promise<CronResult> {
  const db = env.DB;
  if (!db) throw new Error("push_unavailable");
  const batchSize = Math.min(100, Math.max(1, Math.floor(options.batchSize ?? DEFAULT_BATCH_SIZE)));
  const concurrency = Math.min(
    10,
    Math.max(1, Math.floor(options.concurrency ?? DEFAULT_CONCURRENCY)),
  );
  const timeoutMs = Math.min(
    30_000,
    Math.max(1, Math.floor(options.timeoutMs ?? DEFAULT_TIMEOUT_MS)),
  );
  const utcDay = now.toISOString().slice(0, 10);
  const reminderUtc = `${String(now.getUTCHours()).padStart(2, "0")}:${String(now.getUTCMinutes()).padStart(2, "0")}`;
  const maxLocalDay = shiftDayKey(utcDay, 1);
  const result: CronResult = {
    sent: 0,
    deleted: 0,
    failed: 0,
    skipped: 0,
    hasMore: false,
    errors: {},
  };
  const recordError = (category: string) => {
    result.failed += 1;
    result.errors[category] = (result.errors[category] ?? 0) + 1;
  };
  try {
    result.deleted += await deleteExpiredUnused(db, now);
  } catch {
    recordError("database");
  }

  const process = async (subscription: PushSubscription) => {
    try {
      if (!validEndpoint(subscription.endpoint)) {
        recordError("endpoint");
        try {
          await deleteSubscription(db, subscription.id);
          result.deleted += 1;
        } catch {
          recordError("database");
        }
        return;
      }
      const occurrenceDate = subscription.occurrenceUtc ? new Date(subscription.occurrenceUtc) : now;
      const localOccurrenceDay = dayKeyInTimeZone(occurrenceDate, subscription.timeZone);
      if (subscription.lastSentDate && subscription.lastSentDate >= localOccurrenceDay) {
        result.skipped += 1;
        return;
      }
      let claimed = false;
      try {
        claimed = await claimSent(db, subscription.id, localOccurrenceDay);
      } catch {
        recordError("database");
        return;
      }
      if (!claimed) {
        result.skipped += 1;
        return;
      }
      try {
        await withinTimeout(
          (signal) =>
            send(
              subscription,
              {
                title: "Bica",
                body: "A bica is waiting. Five minutes is enough.",
              },
              signal,
            ),
          timeoutMs,
        );
        result.sent += 1;
      } catch (error) {
        if (errorStatus(error) !== 410) {
          recordError(errorCategory(error));
          try {
            await unclaimSent(db, subscription.id, localOccurrenceDay);
          } catch {
            recordError("database");
          }
          return;
        }
        try {
          await deleteSubscription(db, subscription.id);
          result.deleted += 1;
        } catch {
          recordError("database");
        }
      }
    } catch {
      recordError("row");
    }
  };

  let pageCursor: string | null = null;
  let pages = 0;
  for (;;) {
    if (pages >= MAX_PAGES_PER_RUN) {
      result.hasMore = true;
      break;
    }
    pages += 1;
    const page = await queryDuePage(
      db,
      reminderUtc,
      maxLocalDay,
      batchSize,
      { cursor: pageCursor },
      () => recordError("row"),
    );
    const candidates = page.subscriptions;
    result.hasMore = page.rowCount === batchSize;
    if (page.rowCount === 0) break;
    pageCursor = page.nextCursor;
    let cursor = 0;
    const worker = async () => {
      while (cursor < candidates.length) {
        const subscription = candidates[cursor];
        cursor += 1;
        await process(subscription);
      }
    };
    await Promise.all(
      Array.from({ length: Math.min(concurrency, candidates.length) }, () => worker()),
    );
    if (!result.hasMore) break;
  }
  return result;
}
