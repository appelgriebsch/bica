import { sendNotification, setVapidDetails } from "web-push";
import type { PushEnv } from "@/lib/push-api";
import { markSent, queryDue, type PushSubscription } from "@/lib/push-store";

export type PushPayload = {
  title: string;
  body: string;
};

export type PushSender = (subscription: PushSubscription, payload: PushPayload) => Promise<unknown>;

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

export async function runPushCron(
  env: PushEnv,
  now = new Date(),
  send: PushSender = createWebPushSender(env),
): Promise<void> {
  if (!env.DB) throw new Error("push_unavailable");
  const today = now.toISOString().slice(0, 10);
  const reminderUtc = `${String(now.getUTCHours()).padStart(2, "0")}:${String(now.getUTCMinutes()).padStart(2, "0")}`;
  const due = await queryDue(env.DB, reminderUtc, today);
  for (const subscription of due) {
    await send(subscription, {
      title: "Bica",
      body: "A bica is waiting. Five minutes is enough.",
    });
    await markSent(env.DB, subscription.id, today);
  }
}
