import { endpointHash } from "@/lib/push-shared";
import { todayKey } from "@/lib/utils";

const PREFS_KEY = "bica.reminder.v1";
const PENDING_STUDY_KEY = "bica.reminder.pending-study.v1";

export type ReminderPrefs = {
  enabled: boolean;
  /** Local wall-clock time, HH:MM */
  time: string;
  lastNotifiedDate: string | null;
  utcOffset: number | null;
};

const DEFAULTS: ReminderPrefs = {
  enabled: false,
  time: "08:00",
  lastNotifiedDate: null,
  utcOffset: null,
};

export function loadReminderPrefs(): ReminderPrefs {
  if (typeof window === "undefined") return { ...DEFAULTS };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<ReminderPrefs>;
    return {
      enabled: Boolean(parsed.enabled),
      time: typeof parsed.time === "string" && /^\d{2}:\d{2}$/.test(parsed.time)
        ? parsed.time
        : DEFAULTS.time,
      lastNotifiedDate:
        typeof parsed.lastNotifiedDate === "string" ? parsed.lastNotifiedDate : null,
      utcOffset: typeof parsed.utcOffset === "number" ? parsed.utcOffset : null,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveReminderPrefs(prefs: ReminderPrefs) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* private mode */
  }
}

export function notificationsSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator;
}

export function notificationPermission(): NotificationPermission | "unsupported" {
  if (!notificationsSupported()) return "unsupported";
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | "unsupported"> {
  if (!notificationsSupported()) return "unsupported";
  if (Notification.permission === "granted") return "granted";
  if (Notification.permission === "denied") return "denied";
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function pushSupported(): boolean {
  return notificationsSupported() && "PushManager" in window;
}

export function localTimeToUtc(time: string, now = new Date()): string {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error("invalid_reminder_time");
  const [hours, minutes] = time.split(":").map(Number);
  const target = new Date(now);
  target.setHours(hours, minutes, 0, 0);
  const total = ((hours * 60 + minutes + target.getTimezoneOffset()) % 1440 + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/**
 * First hourly cron instant at or after `now` when the reminder becomes due.
 * Mirrors the server occurrence semantics (ADR 0052): the most recent
 * occurrence of the reminder at or before the cron instant must be at most
 * 60 minutes (inclusive) before that cron instant.
 */
export function expectedPushDelivery(time: string, now = new Date()): Date {
  const reminderUtc = localTimeToUtc(time, now);
  const [rh, rm] = reminderUtc.split(":").map(Number);
  const cron = new Date(now);
  cron.setUTCMinutes(0, 0, 0);
  if (cron.getTime() < now.getTime()) cron.setUTCHours(cron.getUTCHours() + 1);
  for (let step = 0; step < 48; step += 1) {
    const occurrence = new Date(cron);
    occurrence.setUTCHours(rh!, rm!, 0, 0);
    if (occurrence.getTime() > cron.getTime()) {
      occurrence.setUTCDate(occurrence.getUTCDate() - 1);
    }
    if (occurrence.getTime() >= cron.getTime() - 60 * 60 * 1000) return cron;
    cron.setUTCHours(cron.getUTCHours() + 1);
  }
  return cron;
}

function applicationServerKey(publicKey: string): Uint8Array<ArrayBuffer> {
  const base64 = publicKey.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

async function currentPushSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null;
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

function subscriptionPayload(subscription: PushSubscription) {
  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) {
    throw new Error("push_subscription_invalid");
  }
  return {
    endpoint: json.endpoint,
    keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
  };
}

function currentTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

async function storePushSubscription(
  subscription: PushSubscription,
  reminderUtc: string,
): Promise<void> {
  const payload = subscriptionPayload(subscription);
  const response = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...payload, reminderUtc, timeZone: currentTimeZone() }),
  });
  if (!response.ok) throw new Error("push_subscribe_failed");
}

export async function subscribeToPush(reminderUtc: string): Promise<PushSubscription> {
  if (!pushSupported()) throw new Error("push_unsupported");
  const configResponse = await fetch("/api/push/config", {
    headers: { accept: "application/json" },
  });
  if (!configResponse.ok) throw new Error("push_config_failed");
  const config = (await configResponse.json()) as { publicKey?: unknown };
  if (typeof config.publicKey !== "string" || !config.publicKey) {
    throw new Error("push_config_failed");
  }
  const registration = await navigator.serviceWorker.ready;
  const existing = await registration.pushManager.getSubscription();
  const subscription =
    existing ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey(config.publicKey),
    }));
  await storePushSubscription(subscription, reminderUtc);
  return subscription;
}

export async function updatePushTime(reminderUtc: string): Promise<PushSubscription> {
  const subscription = await currentPushSubscription();
  if (!subscription) return subscribeToPush(reminderUtc);
  await storePushSubscription(subscription, reminderUtc);
  return subscription;
}

export async function enableOnboardingReminder(
  time: string,
  installed: boolean,
  now = new Date(),
): Promise<boolean> {
  const prefs = { ...loadReminderPrefs(), time, enabled: false };
  saveReminderPrefs(prefs);
  if (!installed || !notificationsSupported()) return false;
  const permission = await requestNotificationPermission();
  if (permission !== "granted") return false;
  try {
    const push = pushSupported();
    if (push) await subscribeToPush(localTimeToUtc(time, now));
    saveReminderPrefs({
      ...prefs,
      enabled: true,
      utcOffset: push ? now.getTimezoneOffset() : null,
    });
    return true;
  } catch {
    return false;
  }
}

export async function syncPushTimeOnOpen(
  prefs: ReminderPrefs,
  now = new Date(),
): Promise<ReminderPrefs | null> {
  if (!prefs.enabled || !pushSupported()) return null;
  const utcOffset = now.getTimezoneOffset();
  await subscribeToPush(localTimeToUtc(prefs.time, now));
  if (prefs.utcOffset === utcOffset) return null;
  const next = { ...prefs, utcOffset };
  saveReminderPrefs(next);
  return next;
}

export async function unsubscribeFromPush(): Promise<boolean> {
  const subscription = await currentPushSubscription();
  if (!subscription) {
    clearPendingStudyDate();
    return false;
  }
  const hash = await endpointHash(subscription.endpoint);
  const response = await fetch("/api/push/subscribe", {
    method: "DELETE",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ endpointHash: hash }),
  });
  if (!response.ok) throw new Error("push_unsubscribe_failed");
  await subscription.unsubscribe();
  clearPendingStudyDate();
  return true;
}

function loadPendingStudyDate(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const value = localStorage.getItem(PENDING_STUDY_KEY);
    return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
  } catch {
    return null;
  }
}

function savePendingStudyDate(studyDate: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PENDING_STUDY_KEY, studyDate);
  } catch {
    return;
  }
}

function clearPendingStudyDate(studyDate?: string): void {
  if (typeof window === "undefined") return;
  try {
    if (studyDate && localStorage.getItem(PENDING_STUDY_KEY) !== studyDate) return;
    localStorage.removeItem(PENDING_STUDY_KEY);
  } catch {
    return;
  }
}

async function flushStudyReport(studyDate: string): Promise<boolean> {
  try {
    const subscription = await currentPushSubscription();
    if (!subscription) {
      clearPendingStudyDate(studyDate);
      return false;
    }
    const hash = await endpointHash(subscription.endpoint);
    const response = await fetch("/api/push/studied", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ endpointHash: hash, studyDate }),
    });
    if (response.ok) {
      clearPendingStudyDate(studyDate);
      return true;
    }
    if (response.status === 400) clearPendingStudyDate(studyDate);
    return false;
  } catch {
    return false;
  }
}

export async function reportStudied(studyDate = todayKey()): Promise<boolean> {
  if (typeof window === "undefined" || !/^\d{4}-\d{2}-\d{2}$/.test(studyDate)) return false;
  savePendingStudyDate(studyDate);
  return flushStudyReport(studyDate);
}

export async function retryStudyReport(): Promise<boolean> {
  const studyDate = loadPendingStudyDate();
  if (!studyDate) return true;
  return flushStudyReport(studyDate);
}

/** True when preferred time has passed today and the user has not studied. */
export function shouldNudge(
  lastStudyDate: string | null,
  prefs: ReminderPrefs,
  now = new Date(),
): boolean {
  if (!prefs.enabled) return false;
  const today = todayKey(now);
  if (lastStudyDate === today) return false;
  if (prefs.lastNotifiedDate === today) return false;
  const [h, m] = prefs.time.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return false;
  const target = new Date(now);
  target.setHours(h!, m!, 0, 0);
  return now.getTime() >= target.getTime();
}

/** ms until next preferred time (today if still ahead, else tomorrow). */
export function msUntilReminder(time: string, now = new Date()): number {
  const [h, m] = time.split(":").map(Number);
  const target = new Date(now);
  target.setHours(h ?? 8, m ?? 0, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  return Math.max(0, target.getTime() - now.getTime());
}

const NOTIFICATION = {
  title: "Bica",
  body: "A bica is waiting. Five minutes is enough.",
  tag: "bica-daily",
  icon: "/icon-192.png",
  badge: "/icon-192.png",
};

export async function showDailyNudge(): Promise<boolean> {
  if (!notificationsSupported()) return false;
  if (Notification.permission !== "granted") return false;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg?.showNotification) {
      await reg.showNotification(NOTIFICATION.title, {
        body: NOTIFICATION.body,
        tag: NOTIFICATION.tag,
        icon: NOTIFICATION.icon,
        badge: NOTIFICATION.badge,
        // @ts-expect-error — not in all TS libs
        renotify: true,
      });
    } else {
      new Notification(NOTIFICATION.title, {
        body: NOTIFICATION.body,
        tag: NOTIFICATION.tag,
        icon: NOTIFICATION.icon,
      });
    }
    return true;
  } catch {
    return false;
  }
}

/** Mark today as notified so we do not spam. */
export function markNotifiedToday(prefs: ReminderPrefs): ReminderPrefs {
  const next = { ...prefs, lastNotifiedDate: todayKey() };
  saveReminderPrefs(next);
  return next;
}
