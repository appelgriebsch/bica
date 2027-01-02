import { HYDRATION_FAILED } from "@/lib/transfer-merge";

export function ProgressLoading() {
  return (
    <p className="mt-6 text-sm text-muted" role="status" aria-busy="true">
      Loading your progress…
    </p>
  );
}

export function ProgressRecovery() {
  return (
    <section
      className="mt-6 rounded-[var(--radius-lg)] bg-surface p-5 shadow-[var(--shadow-border)]"
      role="alert"
      aria-labelledby="progress-recovery-heading"
    >
      <h1
        id="progress-recovery-heading"
        className="font-display text-2xl font-medium tracking-tight"
      >
        Progress recovery
      </h1>
      <p className="mt-2 text-sm text-muted">{HYDRATION_FAILED}</p>
    </section>
  );
}
