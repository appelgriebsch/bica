import { sendNotification, setVapidDetails } from "web-push";
import type { PushEnv } from "@/lib/push-api";
import {
  deleteSubscription,
  markSent,
  queryDue,
  type PushSubscription,
} from "@/lib/push-store";

export type PushPayload = {
  title: string;
  body: string;
};

export type PushSender = (subscription: PushSubscription, payload: PushPayload) => Promise<unknown>;
export type CronResult = { sent: number; deleted: number; failed: number };

export function createWebPushSender(env: PushEnv): PushSender {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) {
    throw new Error("push_unavailable");
  }
  setVapidDetails(
    env.VAPID_SUBJECT ?? "https://bica.appelgriebsch.org",
    env.VAPID_PUBLIC_KEY,
    env.VAPID_PRIVATE_KEY,
  );
  return async (subscription, payload) => {
    await sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth },
      },
      JSON.stringify(payload),
    );
  };
}

function errorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object" || !("statusCode" in error)) return undefined;
  const status = (error as { statusCode?: unknown }).statusCode;
  return typeof status === "number" ? status : undefined;
}

export async function runPushCron(
  env: PushEnv,
  now = new Date(),
  send: PushSender = createWebPushSender(env),
): Promise<CronResult> {
  if (!env.DB) throw new Error("push_unavailable");
  const today = now.toISOString().slice(0, 10);
  const reminderUtc = `${String(now.getUTCHours()).padStart(2, "0")}:${String(now.getUTCMinutes()).padStart(2, "0")}`;
  const due = await queryDue(env.DB, reminderUtc, today);
  const result: CronResult = { sent: 0, deleted: 0, failed: 0 };
  for (const subscription of due) {
    try {
      await send(subscription, {
        title: "Bica",
        body: "A bica is waiting. Five minutes is enough.",
      });
      await markSent(env.DB, subscription.id, today);
      result.sent += 1;
    } catch (error) {
      if (errorStatus(error) !== 410) {
        result.failed += 1;
        continue;
      }
      try {
        await deleteSubscription(env.DB, subscription.id);
        result.deleted += 1;
      } catch {
        result.failed += 1;
      }
    }
  }
  return result;
}
