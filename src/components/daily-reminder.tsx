import { Bell } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { isStandaloneDisplay } from "@/components/pwa-display";
import {
  expectedPushDelivery,
  loadReminderPrefs,
  localTimeToUtc,
  markNotifiedToday,
  msUntilReminder,
  notificationPermission,
  notificationsSupported,
  pushSupported,
  requestNotificationPermission,
  retryStudyReport,
  saveReminderPrefs,
  shouldNudge,
  showDailyNudge,
  subscribeToPush,
  syncPushTimeOnOpen,
  unsubscribeFromPush,
  updatePushTime,
  type ReminderPrefs,
} from "@/lib/reminder";
import { useProgress } from "@/lib/progress-store";
import { cn } from "@/lib/utils";

function sameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function expectedDeliveryLabel(time: string, now: Date): string {
  const expected = expectedPushDelivery(time, now);
  const hh = String(expected.getHours()).padStart(2, "0");
  const mm = String(expected.getMinutes()).padStart(2, "0");
  let day = "";
  if (!sameLocalDay(expected, now)) {
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    day = sameLocalDay(expected, tomorrow)
      ? " tomorrow"
      : ` on ${expected.getFullYear()}-${String(expected.getMonth() + 1).padStart(2, "0")}-${String(expected.getDate()).padStart(2, "0")}`;
  }
  return `Time chosen: ${time}. Expected around ${hh}:${mm}${day} — only if the day is still empty.`;
}

/**
 * Daily nudge — only when Bica is installed (standalone).
 * Fires a local notification at the preferred time if the day is still empty.
 */
export function DailyReminder({ className }: { className?: string }) {
  const lastStudyDate = useProgress((s) => s.lastStudyDate);
  const [standalone, setStandalone] = useState(false);
  const [prefs, setPrefs] = useState<ReminderPrefs>(() => loadReminderPrefs());
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">("default");
  const [busy, setBusy] = useState(false);
  const [pushAvailable, setPushAvailable] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const retryRef = useRef<() => void>(() => {});

  useEffect(() => {
    setStandalone(isStandaloneDisplay());
    setPerm(notificationPermission());
    setPushAvailable(pushSupported());
  }, []);

  const tryNudge = useCallback(async () => {
    const current = loadReminderPrefs();
    if (!shouldNudge(lastStudyDate, current)) return;
    const ok = await showDailyNudge();
    if (ok) setPrefs(markNotifiedToday(current));
  }, [lastStudyDate]);

  // Check on mount / study-date change, and schedule the next preferred time.
  useEffect(() => {
    if (!standalone || !prefs.enabled || pushAvailable) return;
    if (notificationPermission() !== "granted") return;

    void tryNudge();

    if (timerRef.current != null) window.clearTimeout(timerRef.current);
    const wait = msUntilReminder(prefs.time);
    timerRef.current = window.setTimeout(() => {
      void tryNudge();
    }, Math.min(wait, 24 * 60 * 60 * 1000));

    const onVisible = () => {
      if (document.visibilityState === "visible") void tryNudge();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      if (timerRef.current != null) window.clearTimeout(timerRef.current);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [standalone, prefs.enabled, prefs.time, pushAvailable, tryNudge]);

  function fail(message: string, retry: () => void) {
    setError(message);
    retryRef.current = retry;
  }

  useEffect(() => {
    if (!standalone || !pushAvailable) return;
    let active = true;
    const sync = () => {
      if (document.visibilityState !== "visible") return;
      void syncPushTimeOnOpen(loadReminderPrefs())
        .then((next) => {
          if (!active) return;
          if (next) setPrefs(next);
          setError(null);
        })
        .catch(() => {
          if (!active) return;
          setError("Could not sync the reminder time.");
          retryRef.current = sync;
        })
        .finally(() => {
          if (active) void retryStudyReport();
        });
    };
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "PUSH_SUBSCRIPTION_CHANGED") sync();
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", sync);
      navigator.serviceWorker.removeEventListener("message", onMessage);
    };
  }, [standalone, pushAvailable]);

  async function enable() {
    setBusy(true);
    setError(null);
    try {
      if (!notificationsSupported()) {
        setPerm("unsupported");
        return;
      }
      const nextPerm = await requestNotificationPermission();
      setPerm(nextPerm);
      if (nextPerm !== "granted") return;
      if (pushAvailable) await subscribeToPush(localTimeToUtc(prefs.time));
      const next = {
        ...prefs,
        enabled: true,
        utcOffset: pushAvailable ? new Date().getTimezoneOffset() : null,
      };
      saveReminderPrefs(next);
      setPrefs(next);
    } catch {
      fail("Could not enable notifications.", enable);
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setError(null);
    try {
      if (pushAvailable) await unsubscribeFromPush();
      const next = { ...prefs, enabled: false, utcOffset: null };
      saveReminderPrefs(next);
      setPrefs(next);
    } catch {
      fail("Could not disable notifications.", disable);
    } finally {
      setBusy(false);
    }
  }

  async function setTime(time: string) {
    const next = { ...prefs, time };
    saveReminderPrefs(next);
    setPrefs(next);
    setBusy(true);
    setError(null);
    try {
      if (prefs.enabled && pushAvailable) {
        await updatePushTime(localTimeToUtc(time));
        const synced = { ...next, utcOffset: new Date().getTimezoneOffset() };
        saveReminderPrefs(synced);
        setPrefs(synced);
      }
    } catch {
      fail("Could not update the reminder time.", () => void setTime(time));
    } finally {
      setBusy(false);
    }
  }

  // Always show the section on You so people discover it.
  // Controls only work after install (standalone); otherwise nudge them to install.
  if (!standalone) {
    return (
      <section
        className={cn(
          "rounded-[var(--radius-lg)] bg-surface p-4 shadow-[var(--shadow-border)]",
          className,
        )}
      >
        <div className="flex items-start gap-3">
          <Bell className="mt-0.5 size-5 shrink-0 text-accent" />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl font-medium">Daily reminder</h2>
            <p className="mt-1 text-sm text-muted">
              Install Bica on your home screen first. Then you can pick a time and get a nudge
              if the day is still empty.
            </p>
            <p className="mt-3 text-sm text-subtle">
              On iPhone: Share → Add to Home Screen. On Android: browser menu → Install app.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      className={cn(
        "rounded-[var(--radius-lg)] bg-surface p-4 shadow-[var(--shadow-border)]",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <Bell className="mt-0.5 size-5 shrink-0 text-accent" />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl font-medium">Daily reminder</h2>
          <p className="mt-1 text-sm text-muted">
            If you have not studied by this time, Bica will nudge you once.
          </p>

          {perm === "unsupported" ? (
            <p className="mt-3 text-sm text-subtle">
              Notifications are not available on this device.
            </p>
          ) : perm === "denied" ? (
            <p className="mt-3 text-sm text-subtle">
              Notifications are blocked. Allow them in system settings to get a daily nudge.
            </p>
          ) : (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4 accent-[var(--color-accent)]"
                  checked={prefs.enabled}
                  disabled={busy}
                  aria-busy={busy}
                  onChange={(e) => {
                    if (e.target.checked) void enable();
                    else void disable();
                  }}
                />
                <span className="font-medium">Remind me</span>
              </label>
              <label className="flex min-h-11 items-center gap-2 text-sm text-muted">
                <span className="sr-only">Preferred time</span>
                <input
                  type="time"
                  value={prefs.time}
                  disabled={busy || (!prefs.enabled && perm !== "granted")}
                  onChange={(e) => void setTime(e.target.value || "08:00")}
                  className="h-11 rounded-[var(--radius-md)] border-0 bg-surface-2 px-3 text-fg tabular-nums"
                />
              </label>
              {busy ? (
                <span role="status" className="text-sm text-subtle">
                  Saving…
                </span>
              ) : null}
            </div>
          )}

          {!pushAvailable && perm !== "unsupported" ? (
            <p className="mt-3 text-sm text-subtle">Notifications work while Bica is open</p>
          ) : null}

          {error ? (
            <div role="alert" className="mt-3 flex flex-wrap items-center gap-3 text-sm text-subtle">
              <span>{error}</span>
              <button
                type="button"
                className="min-h-11 rounded-[var(--radius-md)] bg-surface-2 px-3 font-medium text-fg"
                onClick={() => retryRef.current()}
              >
                Retry
              </button>
            </div>
          ) : null}

          {prefs.enabled && perm === "granted" && !error ? (
            <p className="mt-2 text-sm text-subtle">
              {expectedDeliveryLabel(prefs.time, new Date())}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
