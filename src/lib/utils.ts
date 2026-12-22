import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function greetingForHour(hour: number): { pt: string; en: string } {
  if (hour < 12) return { pt: "Bom dia", en: "Good morning" };
  if (hour < 20) return { pt: "Boa tarde", en: "Good afternoon" };
  return { pt: "Boa noite", en: "Good evening" };
}

export function todayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function yesterdayKey(d = new Date()): string {
  const y = new Date(d);
  y.setDate(y.getDate() - 1);
  return todayKey(y);
}

/** YYYY-MM-DD from a date column, ISO string, or Date. */
export function asDayKey(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) return todayKey(value);
  const match = String(value).match(/^(\d{4}-\d{2}-\d{2})/);
  return match?.[1] ?? null;
}

/** Lowercase, collapse space, strip combining marks — kind to typed answers.
 * Used for card-id generation and dedup, where «está» and «esta» are the same word. */
export function normalizePt(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[“”"'`]/g, "")
    .replace(/[.,!?…:;]/g, "");
}

/** Like normalizePt but preserves accents (NFC, no mark-stripping). Used for
 * answer feedback where accents carry meaning («esta» vs «está»). */
export function normalizePtKeepAccents(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .normalize("NFC")
    .replace(/[“”"'`]/g, "")
    .replace(/[.,!?…:;]/g, "");
}

export function answersMatch(input: string, accepted: string[]): boolean {
  const got = normalizePt(input);
  if (!got) return false;
  return accepted.some((a) => normalizePt(a) === got);
}

/**
 * Returns the correctly-accented accepted answer when the input matches modulo
 * accents but not with them, so the UI can teach accents without blocking the
 * learner. Returns null when the input is exactly right or does not match.
 */
export function accentMismatch(input: string, accepted: string[]): string | null {
  const got = normalizePt(input);
  if (!got) return null;
  const gotStrict = normalizePtKeepAccents(input);
  for (const a of accepted) {
    if (normalizePt(a) !== got) continue;
    if (normalizePtKeepAccents(a) !== gotStrict) return a;
  }
  return null;
}

/** Split a pt-PT text into sentences on . ! ? followed by whitespace (#237 Ditado). */
export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/u)
    .map((s) => s.trim())
    .filter(Boolean);
}
