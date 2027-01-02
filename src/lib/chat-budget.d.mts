export type DailyLimits = { global: number; perIp: number };
export type BudgetVerdict =
  { ok: true } | { ok: false; scope: "ip_day" | "global_day"; retryAfter: number };
export type SessionState = { exp: number; n: number; nonce: string; scenarioId: string };
export type BudgetStorage = {
  get(key: string): Promise<unknown>;
  put(key: string, value: unknown): Promise<void>;
  deleteAll(): Promise<void>;
  list?(options?: { prefix?: string }): Promise<Map<string, unknown> | Record<string, unknown>>;
  delete?(key: string): Promise<void>;
};
export const DAY_MS: number;
export const DEFAULT_DAILY: Readonly<DailyLimits>;
export function dayStart(now: number): number;
export function secondsToMidnight(now: number): number;
export function takeBudget(
  storage: BudgetStorage,
  ip: string,
  now: number,
  limits: DailyLimits,
  prefix?: string,
): Promise<BudgetVerdict>;
export function cleanupExpiredSessions(storage: BudgetStorage, now: number): Promise<void>;
export function getSessionState(
  storage: BudgetStorage,
  key: string,
  now: number,
): Promise<SessionState | null>;
export function takeSessionState(
  storage: BudgetStorage,
  key: string,
  expected: SessionState,
  next: SessionState,
  now: number,
): Promise<boolean>;
export function resetSessionState(
  storage: BudgetStorage,
  key: string,
  value: SessionState,
  now: number,
): Promise<void>;
export function memoryStorage(): BudgetStorage;
export function makeChatBudget<
  B extends new (...args: never[]) => { ctx: { storage: BudgetStorage } },
>(
  Base: B,
): B &
  (new (...args: never[]) => {
    take(ip: string, now: number, limits: DailyLimits, prefix?: string): Promise<BudgetVerdict>;
    getSession(key: string, now: number): Promise<SessionState | null>;
    takeSession(
      key: string,
      expected: SessionState,
      next: SessionState,
      now: number,
    ): Promise<boolean>;
    resetSession(key: string, value: SessionState, now: number): Promise<void>;
  });
