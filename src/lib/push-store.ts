export type D1Statement = {
  bind(...values: unknown[]): D1Statement;
  run(): Promise<unknown>;
  all(): Promise<{ results: unknown[] }>;
};

export type D1Database = {
  prepare(sql: string): D1Statement;
};

export type NewPushSubscription = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  reminderUtc: string;
};

export type PushSubscription = NewPushSubscription & {
  enabled: boolean;
  lastSentDate: string | null;
};

type PushSubscriptionRow = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  reminder_utc: string;
  enabled: number;
  last_sent_date: string | null;
};

export async function insertSubscription(
  db: D1Database,
  subscription: NewPushSubscription,
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO push_subscriptions (id, endpoint, p256dh, auth, reminder_utc, enabled)
       VALUES (?, ?, ?, ?, ?, 1)
       ON CONFLICT(id) DO UPDATE SET
         endpoint = excluded.endpoint,
         p256dh = excluded.p256dh,
         auth = excluded.auth,
         reminder_utc = excluded.reminder_utc,
         enabled = 1`,
    )
    .bind(
      subscription.id,
      subscription.endpoint,
      subscription.p256dh,
      subscription.auth,
      subscription.reminderUtc,
    )
    .run();
}

export async function queryDue(
  db: D1Database,
  reminderUtc: string,
  today: string,
): Promise<PushSubscription[]> {
  const result = await db
    .prepare(
      `SELECT id, endpoint, p256dh, auth, reminder_utc, enabled, last_sent_date
       FROM push_subscriptions
       WHERE enabled = 1
         AND reminder_utc <= ?
         AND (last_sent_date IS NULL OR last_sent_date < ?)
       ORDER BY reminder_utc, created_at`,
    )
    .bind(reminderUtc, today)
    .all();
  return (result.results as PushSubscriptionRow[]).map((row) => ({
    id: row.id,
    endpoint: row.endpoint,
    p256dh: row.p256dh,
    auth: row.auth,
    reminderUtc: row.reminder_utc,
    enabled: row.enabled === 1,
    lastSentDate: row.last_sent_date,
  }));
}

export async function markSent(db: D1Database, id: string, today: string): Promise<void> {
  await db
    .prepare("UPDATE push_subscriptions SET last_sent_date = ? WHERE id = ?")
    .bind(today, id)
    .run();
}

export async function deleteSubscription(db: D1Database, id: string): Promise<void> {
  await db.prepare("DELETE FROM push_subscriptions WHERE id = ?").bind(id).run();
}
