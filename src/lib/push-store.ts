export type D1RunResult = { meta?: { changes?: number } };

export type D1Statement = {
  bind(...values: unknown[]): D1Statement;
  run(): Promise<D1RunResult>;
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
  timeZone: string;
};

export type PushSubscription = NewPushSubscription & {
  enabled: boolean;
  lastSentDate: string | null;
  occurrenceUtc: string | null;
};

type PushSubscriptionRow = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  reminder_utc: string;
  time_zone: string;
  enabled: number;
  last_sent_date: string | null;
  occurrence_utc?: string | null;
};

export const MAX_PUSH_SUBSCRIPTIONS = 10_000;
const SUBSCRIPTION_COLUMNS =
  "id, endpoint, p256dh, auth, reminder_utc, time_zone, enabled, last_sent_date";

function occurrenceToIso(value: string): string {
  // D1/SQLite returns "YYYY-MM-DD HH:MM" or "YYYY-MM-DD HH:MM:SS".
  // Parse defensively with a regex instead of assuming exact string
  // lengths — a format change must fail loudly, not silently (#383).
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(value);
  if (!m) throw new Error(`invalid occurrence_utc: ${value}`);
  const [, y, mo, d, h, mi, s] = m;
  return new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +(s ?? "0"))).toISOString();
}

function fromRow(row: PushSubscriptionRow): PushSubscription {
  return {
    id: row.id,
    endpoint: row.endpoint,
    p256dh: row.p256dh,
    auth: row.auth,
    reminderUtc: row.reminder_utc,
    timeZone: row.time_zone,
    enabled: row.enabled === 1,
    lastSentDate: row.last_sent_date,
    occurrenceUtc:
      typeof row.occurrence_utc === "string" && row.occurrence_utc
        ? occurrenceToIso(row.occurrence_utc)
        : null,
  };
}

export async function insertSubscription(
  db: D1Database,
  subscription: NewPushSubscription,
  maxSubscriptions = MAX_PUSH_SUBSCRIPTIONS,
): Promise<boolean> {
  const result = await db
    .prepare(
      `INSERT INTO push_subscriptions
         (id, endpoint, p256dh, auth, reminder_utc, time_zone, enabled)
       SELECT ?, ?, ?, ?, ?, ?, 1
       WHERE EXISTS (SELECT 1 FROM push_subscriptions WHERE id = ?)
          OR (SELECT COUNT(*) FROM push_subscriptions) < ?
       ON CONFLICT(id) DO UPDATE SET
         endpoint = excluded.endpoint,
         p256dh = excluded.p256dh,
         auth = excluded.auth,
         reminder_utc = excluded.reminder_utc,
         time_zone = excluded.time_zone,
         enabled = 1`,
    )
    .bind(
      subscription.id,
      subscription.endpoint,
      subscription.p256dh,
      subscription.auth,
      subscription.reminderUtc,
      subscription.timeZone,
      subscription.id,
      maxSubscriptions,
    )
    .run();
  return result.meta?.changes !== 0;
}

export async function getSubscription(
  db: D1Database,
  id: string,
): Promise<PushSubscription | null> {
  const result = await db
    .prepare(`SELECT ${SUBSCRIPTION_COLUMNS} FROM push_subscriptions WHERE id = ?`)
    .bind(id)
    .all();
  const row = result.results[0] as PushSubscriptionRow | undefined;
  return row ? fromRow(row) : null;
}

export async function queryDuePage(
  db: D1Database,
  reminderUtc: string,
  maxLocalDay: string,
  limit = 100,
  page?: { cursor: string | null },
  onRowError?: (error: unknown) => void,
): Promise<{
  subscriptions: PushSubscription[];
  rowCount: number;
  nextCursor: string | null;
}> {
  const cursorFilter = page ? "AND (?4 IS NULL OR id > ?4)" : "";
  const order = page ? "ORDER BY id" : "ORDER BY last_sent_date, reminder_utc, created_at, id";
  const result = await db
    .prepare(
      `SELECT id, endpoint, p256dh, auth, reminder_utc, time_zone, enabled, last_sent_date, occurrence_utc
       FROM (
         SELECT id, endpoint, p256dh, auth, reminder_utc, time_zone, enabled, last_sent_date, created_at,
           CASE
             WHEN reminder_utc <= ?1 THEN date(?2, '-1 day') || ' ' || reminder_utc
             ELSE date(?2, '-2 days') || ' ' || reminder_utc
           END AS occurrence_utc
         FROM push_subscriptions
         WHERE enabled = 1
           AND (last_sent_date IS NULL OR last_sent_date < ?2)
           ${cursorFilter}
       )
       WHERE datetime(occurrence_utc) >= datetime(date(?2,'-1 day') || ' ' || ?1, '-60 minutes')
       ${order}
       LIMIT ?3`,
    )
    .bind(reminderUtc, maxLocalDay, limit, ...(page ? [page.cursor] : []))
    .all();
  const rows = result.results as PushSubscriptionRow[];
  const subscriptions: PushSubscription[] = [];
  for (const row of rows) {
    try {
      subscriptions.push(fromRow(row));
    } catch (error) {
      if (!onRowError) throw error;
      onRowError(error);
    }
  }
  return {
    subscriptions,
    rowCount: rows.length,
    nextCursor: rows.at(-1)?.id ?? null,
  };
}

export async function queryDue(
  db: D1Database,
  reminderUtc: string,
  maxLocalDay: string,
  limit = 100,
  page?: { cursor: string | null },
  onRowError?: (error: unknown) => void,
): Promise<PushSubscription[]> {
  const result = await queryDuePage(db, reminderUtc, maxLocalDay, limit, page, onRowError);
  return result.subscriptions;
}

export async function markSent(db: D1Database, id: string, today: string): Promise<boolean> {
  const result = await db
    .prepare(
      `UPDATE push_subscriptions SET last_sent_date = ?
       WHERE id = ? AND (last_sent_date IS NULL OR last_sent_date <= ?)`,
    )
    .bind(today, id, today)
    .run();
  return result.meta?.changes === 1;
}

export async function claimSent(db: D1Database, id: string, today: string): Promise<boolean> {
  const result = await db
    .prepare(
      `UPDATE push_subscriptions SET last_sent_date = ?
       WHERE id = ? AND enabled = 1
         AND (last_sent_date IS NULL OR last_sent_date < ?)`,
    )
    .bind(today, id, today)
    .run();
  return result.meta?.changes === 1;
}

export async function unclaimSent(db: D1Database, id: string, today: string): Promise<void> {
  await db
    .prepare(
      `UPDATE push_subscriptions SET last_sent_date = NULL
       WHERE id = ? AND last_sent_date = ?`,
    )
    .bind(id, today)
    .run();
}

export async function deleteExpiredUnused(db: D1Database, now: Date): Promise<number> {
  const result = await db
    .prepare(
      `DELETE FROM push_subscriptions
       WHERE last_sent_date IS NULL AND created_at < datetime(?, '-30 days')`,
    )
    .bind(now.toISOString())
    .run();
  return result.meta?.changes ?? 0;
}

export async function deleteSubscription(db: D1Database, id: string): Promise<void> {
  await db.prepare("DELETE FROM push_subscriptions WHERE id = ?").bind(id).run();
}
