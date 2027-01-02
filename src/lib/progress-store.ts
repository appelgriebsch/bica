import { create } from "zustand";
import { createJSONStorage, persist, type PersistStorage } from "zustand/middleware";
import type { CefrLevel } from "@/data/types";
import { chatCardId, MAX_CHAT_TEXT } from "@/lib/chat-words";
import { reportStudied, retryStudyReport } from "@/lib/reminder";
import { gradeCard, type Grade, type SrsCard } from "@/lib/srs";
import { isThemePreference, type ThemePreference } from "@/lib/theme";
import { transferSchema } from "@/lib/transfer-schema";
import { isTtsEngine, type TtsEngine } from "@/lib/tts-engine";
import { WEEK_DAYS } from "@/lib/weekly-recap";
import { asDayKey, normalizePt, todayKey, yesterdayKey } from "@/lib/utils";

export type LessonResult = {
  quizScore: number;
  quizTotal: number;
  xp: number;
  completedAt: string;
};

/** #333: the kind of content a learner was last engaged with. */
export type LastActiveType = "lesson" | "scene" | "radio" | "reading" | "review";

export function isLastActiveType(value: unknown): value is LastActiveType {
  return (
    value === "lesson" ||
    value === "scene" ||
    value === "radio" ||
    value === "reading" ||
    value === "review"
  );
}

/** #333: the last content item the learner opened, for the Today "Continue" card. */
export type LastActive = {
  type: LastActiveType;
  id: string;
  /** Date.toISOString() when the item was opened. */
  timestamp: string;
};

/** #328: the learner's persona, chosen during onboarding. Maps to GLOSSARY.md Personas. */
export type Persona = "resident" | "traveller" | "social";

export function isPersona(value: unknown): value is Persona {
  return value === "resident" || value === "traveller" || value === "social";
}

/** A word/phrase saved from a Conversas reply (#80, ADR 0019), keyed by its `chat:` card id. */
export type SavedWord = {
  pt: string;
  en: string;
  level: CefrLevel;
};

export type ProgressSnapshot = {
  completed: Record<string, LessonResult>;
  xp: number;
  streak: number;
  lastStudyDate: string | null;
  cards: Record<string, SrsCard>;
  savedWords: Record<string, SavedWord>;
  floor: CefrLevel;
  /** When the floor was last set (Date.toISOString), or null if never on record. */
  floorUpdatedAt?: string | null;
  /** #280 (ADR 0043): personal sessions-per-week goal, device-only; null = no goal. */
  weeklyGoal?: number | null;
  /** #329: theme preference, device-only; absent on old snapshots = "system". */
  theme?: ThemePreference;
  ttsEngine?: TtsEngine;
  ttsEngineExplicit?: boolean;
  /** #328: true once the onboarding flow completed or was skipped; absent on old snapshots = false. */
  onboarded?: boolean;
  /** #328: the learner's persona from onboarding; absent on old snapshots = null. */
  persona?: Persona | null;
  /** #333: the last content item opened, for the Today "Continue" card; absent on old snapshots = null. */
  lastActive?: LastActive | null;
};

export type ProgressState = {
  completed: Record<string, LessonResult>;
  xp: number;
  streak: number;
  lastStudyDate: string | null;
  floor: CefrLevel;
  floorUpdatedAt: string | null;
  cards: Record<string, SrsCard>;
  savedWords: Record<string, SavedWord>;
  weeklyGoal: number | null;
  /** #329: theme preference (light / dark / system), device-only. */
  theme: ThemePreference;
  ttsEngine: TtsEngine;
  ttsEngineExplicit: boolean;
  /** #328: true once the onboarding flow completed or was skipped. */
  onboarded: boolean;
  /** #328: the learner's persona (resident / traveller / social), null before onboarding. */
  persona: Persona | null;
  /** #333: the last content item opened, for the Today "Continue" card. */
  lastActive: LastActive | null;
  /** True once persist has restored this device's progress (false if that failed). */
  hydrated: boolean;
  /** Set when restoring this device's progress from localStorage failed. */
  hydrationFailed: boolean;
  markHydrated: () => void;
  setFloor: (level: CefrLevel) => void;
  /** #280: set the personal weekly goal (1..7 sessions); null or 0 clears it. */
  setWeeklyGoal: (goal: number | null) => void;
  /** #329: set the theme preference; invalid values are ignored. */
  setTheme: (theme: ThemePreference) => void;
  setTtsEngine: (engine: TtsEngine) => void;
  /** #328: mark onboarding as complete (or skipped). */
  setOnboarded: () => void;
  /** #328: set the learner's persona; invalid values are ignored. */
  setPersona: (persona: Persona | null) => void;
  /** #333: record the last content item opened; invalid types are ignored. */
  setLastActive: (type: LastActiveType, id: string) => void;
  clearLastActive: (type: LastActiveType, id: string) => void;
  completeLesson: (lessonId: string, result: Omit<LessonResult, "completedAt">) => void;
  gradeVocab: (cardId: string, grade: Grade) => void;
  /** Save a Travel Phrasebook phrase (#77, ADR 0015) or any card id to Palavras: due today, no XP/streak. */
  saveToPalabras: (cardId: string) => void;
  /** Save a Conversas word/phrase (#80, ADR 0019): `chat:` card due today, no XP/streak. */
  saveChatWord: (word: SavedWord) => void;
  touchStudy: (xp?: number) => void;
  mergeRemote: (remote: ProgressSnapshot) => void;
  snapshot: () => ProgressSnapshot;
};

const rank: Record<CefrLevel, number> = { A1: 0, A2: 1, B1: 2, B2: 3, C1: 4, C2: 5 };

function nextStreak(last: string | null, today: string): number {
  if (last === today) return -1;
  if (last === yesterdayKey()) return 1;
  return 0;
}

function applyStreak(
  lastStudyDate: string | null,
  streak: number,
  today: string,
): { streak: number; lastStudyDate: string } {
  const bump = nextStreak(lastStudyDate, today);
  return {
    lastStudyDate: today,
    streak: bump === -1 ? streak : bump === 1 ? streak + 1 : 1,
  };
}

/**
 * Field-wise merge, the same for preview and commit (#36): union of lesson and
 * card IDs; best quiz score wins (a tie selects remote); card reps, then later
 * due (an exact tie selects remote); XP is max; the streak goes with the later
 * study day; the newer floor setting wins (#15). Nothing is deleted.
 */
export function mergeProgress(
  local: Omit<ProgressSnapshot, "floorUpdatedAt"> & { floorUpdatedAt?: string | null },
  remote: ProgressSnapshot,
): Required<ProgressSnapshot> {
  const completed = { ...(remote.completed ?? {}) };
  for (const [id, row] of Object.entries(local.completed)) {
    const other = completed[id];
    if (!other || row.quizScore > other.quizScore) completed[id] = row;
  }
  const cards = migrateCardIds({ ...(remote.cards ?? {}) });
  for (const [id, row] of Object.entries(migrateCardIds(local.cards))) {
    const other = cards[id];
    if (!other || row.reps > other.reps || (row.reps === other.reps && row.due > other.due)) {
      cards[id] = row;
    }
  }
  // Saved words: union; the same id with different content selects remote (the `completed` tie convention).
  const savedWords = { ...(remote.savedWords ?? {}) };
  for (const [id, row] of Object.entries(local.savedWords ?? {})) {
    if (!(id in savedWords)) savedWords[id] = row;
  }
  const localDay = asDayKey(local.lastStudyDate);
  const remoteDay = asDayKey(remote.lastStudyDate);
  // The streak goes with the later study day, so a broken streak can drop; max only on a tie.
  const l = localDay ?? "";
  const r = remoteDay ?? "";
  const lastStudyDate = l > r ? localDay : remoteDay;
  const streak =
    l > r ? local.streak : l < r ? remote.streak : Math.max(local.streak, remote.streak);
  // Floor: the newer setting wins (#15). A timestamp beats none; rank max only when neither side has one; a tie keeps local.
  const remoteFloor = remote.floor ?? "A1";
  const lt = local.floorUpdatedAt ?? "";
  const rt = remote.floorUpdatedAt ?? "";
  const remoteWins = lt || rt ? rt > lt : rank[remoteFloor] > rank[local.floor];
  return {
    completed,
    cards,
    savedWords,
    xp: Math.max(local.xp, remote.xp),
    streak,
    lastStudyDate,
    floor: remoteWins ? remoteFloor : local.floor,
    floorUpdatedAt: remoteWins ? (remote.floorUpdatedAt ?? null) : (local.floorUpdatedAt ?? null),
    // #280: a goal set on this device wins; otherwise adopt the other device's.
    weeklyGoal: local.weeklyGoal ?? remote.weeklyGoal ?? null,
    // #329: an explicit theme on this device wins; "system" defers to the remote.
    theme:
      local.theme && local.theme !== "system"
        ? local.theme
        : (remote.theme ?? local.theme ?? "system"),
    ttsEngine: (() => {
      const localExplicit = local.ttsEngineExplicit === true || local.ttsEngine === "cloud";
      const remoteExplicit = remote.ttsEngineExplicit === true || remote.ttsEngine === "cloud";
      if (localExplicit) return local.ttsEngine ?? "local";
      if (remoteExplicit) return remote.ttsEngine ?? "local";
      return local.ttsEngine ?? remote.ttsEngine ?? "local";
    })(),
    ttsEngineExplicit: (() => {
      const localExplicit = local.ttsEngineExplicit === true || local.ttsEngine === "cloud";
      const remoteExplicit = remote.ttsEngineExplicit === true || remote.ttsEngine === "cloud";
      return localExplicit || remoteExplicit;
    })(),
    // #328: onboarding is one-way — once either device has onboarded, the flag stays true.
    onboarded: Boolean(local.onboarded || remote.onboarded),
    // #328: a persona set on this device wins; otherwise adopt the other device's.
    persona: local.persona ?? remote.persona ?? null,
    // #333: the newer lastActive timestamp wins; a set value beats null.
    lastActive: (() => {
      const l = local.lastActive ?? null;
      const r = remote.lastActive ?? null;
      if (!l) return r;
      if (!r) return l;
      return l.timestamp >= r.timestamp ? l : r;
    })(),
  };
}

export const PROGRESS_KEY = "bica.progress.v1";

/**
 * Card id migrations for content corrections (#437, #438). When a VocabItem's
 * `pt` text changed, its `${lesson.id}:${normalizePt(pt)}` card id changed with
 * it, orphaning the learner's SRS schedule. Map each old id to its replacement
 * so existing review history carries over.
 */
const CARD_ID_MIGRATIONS: Readonly<Record<string, string>> = {
  "a1-rotina:acordo-me": "a1-rotina:acordo",
  "a2-saude:a sns 24": "a2-saude:o sns 24",
  "b1-predio:a reclamecao / a reclamacao": "b1-predio:a reclamacao",
  "c2-filosofica:em abstracao": "c2-filosofica:em abstrato",
};

function migrateCardIds(cards: Record<string, SrsCard>): Record<string, SrsCard> {
  let migrated = cards;
  for (const [oldId, newId] of Object.entries(CARD_ID_MIGRATIONS)) {
    const oldCard = migrated[oldId];
    if (!oldCard) continue;
    if (migrated === cards) migrated = { ...cards };
    const newCard = migrated[newId];
    if (!newCard || oldCard.reps > newCard.reps) {
      migrated[newId] = oldCard;
    }
    delete migrated[oldId];
  }
  return migrated;
}

let hydrationWriteBlocked = false;
const jsonStorage = createJSONStorage<Partial<ProgressState>>(() => window.localStorage);
const storage: PersistStorage<Partial<ProgressState>> | undefined = jsonStorage
  ? {
      getItem: (name) => jsonStorage.getItem(name),
      setItem: (name, value) => {
        if (hydrationWriteBlocked) return;
        return jsonStorage.setItem(name, value);
      },
      removeItem: (name) => jsonStorage.removeItem(name),
    }
  : undefined;

export const useProgress = create<ProgressState>()(
  persist(
    (set, get) => ({
      completed: {},
      xp: 0,
      streak: 0,
      lastStudyDate: null,
      floor: "A1",
      floorUpdatedAt: null,
      weeklyGoal: null,
      theme: "system",
      ttsEngine: "local",
      ttsEngineExplicit: false,
      onboarded: false,
      persona: null,
      lastActive: null,
      cards: {},
      savedWords: {},
      hydrated: false,
      hydrationFailed: false,
      markHydrated: () => {
        if (!get().hydrationFailed) set({ hydrated: true });
      },
      setFloor: (level) => {
        if (get().hydrationFailed) return;
        set({
          floor: level,
          floorUpdatedAt: new Date().toISOString(),
        });
      },
      setWeeklyGoal: (goal) => {
        if (get().hydrationFailed) return;
        set({
          weeklyGoal: goal == null || goal <= 0 ? null : Math.min(WEEK_DAYS, Math.floor(goal)),
        });
      },
      setTheme: (theme) => {
        if (get().hydrationFailed || !isThemePreference(theme)) return;
        set({ theme });
      },
      setTtsEngine: (engine) => {
        if (get().hydrationFailed || !isTtsEngine(engine)) return;
        set({ ttsEngine: engine, ttsEngineExplicit: true });
      },
      setOnboarded: () => {
        if (!get().hydrationFailed) set({ onboarded: true });
      },
      setPersona: (persona) => {
        if (get().hydrationFailed || (persona !== null && !isPersona(persona))) return;
        set({ persona });
      },
      setLastActive: (type, id) => {
        if (get().hydrationFailed || !isLastActiveType(type)) return;
        set({ lastActive: { type, id, timestamp: new Date().toISOString() } });
      },
      clearLastActive: (type, id) => {
        if (get().hydrationFailed) return;
        const current = get().lastActive;
        if (current?.type === type && current.id === id) set({ lastActive: null });
      },
      completeLesson: (lessonId, result) => {
        const today = todayKey();
        if (get().hydrationFailed) return;
        const prev = get();
        const existing = prev.completed[lessonId];
        const better =
          !existing || result.quizScore >= existing.quizScore
            ? {
                ...result,
                completedAt: new Date().toISOString(),
              }
            : existing;
        const deltaXp = existing ? Math.max(0, better.xp - existing.xp) : result.xp;
        const { streak, lastStudyDate } = applyStreak(prev.lastStudyDate, prev.streak, today);
        set({
          completed: { ...prev.completed, [lessonId]: better },
          xp: prev.xp + deltaXp,
          streak,
          lastStudyDate,
          lastActive: prev.lastActive?.id === lessonId ? null : prev.lastActive,
        });
      },
      gradeVocab: (cardId, grade) => {
        const today = todayKey();
        if (get().hydrationFailed) return;
        const prev = get();
        set({
          cards: {
            ...prev.cards,
            [cardId]: gradeCard(prev.cards[cardId], grade, today),
          },
        });
      },
      saveToPalabras: (cardId) => {
        if (get().hydrationFailed) return;
        const prev = get();
        // Idempotent: never reset a card that already has review history.
        if (prev.cards[cardId]) return;
        set({
          cards: {
            ...prev.cards,
            [cardId]: { interval: 0, ease: 0, due: todayKey(), reps: 0, lapses: 0 },
          },
        });
      },
      saveChatWord: ({ pt, en, level }) => {
        const normalized = normalizePt(pt);
        // Reject empty or over-long input (the CARD_ID limit); no XP/streak (ADR 0016).
        if (!normalized || normalized.length > MAX_CHAT_TEXT || !en.trim()) return;
        if (get().hydrationFailed) return;
        const prev = get();
        const id = chatCardId(pt);
        set({
          savedWords: { ...prev.savedWords, [id]: { pt, en: en.trim(), level } },
          // Idempotent: never reset a card that already has review history.
          cards: prev.cards[id]
            ? prev.cards
            : {
                ...prev.cards,
                [id]: { interval: 0, ease: 0, due: todayKey(), reps: 0, lapses: 0 },
              },
        });
      },
      touchStudy: (xp = 0) => {
        const today = todayKey();
        if (get().hydrationFailed) return;
        const prev = get();
        const { streak, lastStudyDate } = applyStreak(prev.lastStudyDate, prev.streak, today);
        set({
          xp: prev.xp + xp,
          streak,
          lastStudyDate,
        });
      },
      mergeRemote: (remote) => {
        if (get().hydrationFailed) return;
        set(mergeProgress(get(), remote));
      },
      snapshot: () => {
        const s = get();
        return {
          completed: s.completed,
          xp: s.xp,
          streak: s.streak,
          lastStudyDate: asDayKey(s.lastStudyDate),
          cards: s.cards,
          savedWords: s.savedWords,
          floor: s.floor,
          floorUpdatedAt: s.floorUpdatedAt,
          weeklyGoal: s.weeklyGoal,
          theme: s.theme,
          ttsEngine: s.ttsEngine,
          ttsEngineExplicit: s.ttsEngineExplicit,
          onboarded: s.onboarded,
          persona: s.persona,
          lastActive: s.lastActive,
        };
      },
    }),
    {
      name: PROGRESS_KEY,
      storage,
      partialize: (s): Partial<ProgressState> => ({
        completed: s.completed,
        xp: s.xp,
        streak: s.streak,
        lastStudyDate: s.lastStudyDate,
        floor: s.floor,
        floorUpdatedAt: s.floorUpdatedAt,
        cards: s.cards,
        savedWords: s.savedWords,
        weeklyGoal: s.weeklyGoal,
        theme: s.theme,
        ttsEngine: s.ttsEngine,
        ttsEngineExplicit: s.ttsEngineExplicit,
        onboarded: s.onboarded,
        persona: s.persona,
        lastActive: s.lastActive,
      }),
      merge: (persisted, current) => {
        hydrationWriteBlocked = false;
        if (!persisted) return current;
        const parsed = transferSchema(todayKey()).safeParse({ v: 1, snapshot: persisted });
        if (!parsed.success) throw new Error("Saved progress does not match the transfer schema");
        const snapshot = parsed.data.snapshot;
        return {
          ...current,
          ...snapshot,
          cards: migrateCardIds(snapshot.cards ?? {}),
          savedWords: snapshot.savedWords ?? {},
          floorUpdatedAt: snapshot.floorUpdatedAt ?? null,
          weeklyGoal: snapshot.weeklyGoal ?? null,
          theme: snapshot.theme ?? "system",
          ttsEngine: snapshot.ttsEngine ?? "local",
          ttsEngineExplicit: snapshot.ttsEngineExplicit ?? false,
          onboarded: snapshot.onboarded ?? false,
          persona: snapshot.persona ?? null,
          lastActive: snapshot.lastActive ?? null,
          hydrated: false,
          hydrationFailed: false,
        };
      },
      // A failed hydration leaves `hydrated` false (#34's import must not merge into it).
      // Uses the callback's `state`: with synchronous storage this runs inside create(),
      // before `useProgress` is assigned. On error `state` is undefined and a throwing
      // synchronous getItem lands here inside create() too, so the flag is set later.
      onRehydrateStorage: () => (state, error) => {
        if (!error) return state?.markHydrated();
        hydrationWriteBlocked = true;
        console.error("[bica] progress hydration failed:", error);
        queueMicrotask(() => useProgress.setState({ hydrationFailed: true }));
      },
    },
  ),
);

useProgress.subscribe((state, previous) => {
  if (!state.lastStudyDate) return;
  if (state.lastStudyDate !== previous.lastStudyDate) {
    void reportStudied(state.lastStudyDate);
  } else if (state.xp !== previous.xp || state.completed !== previous.completed) {
    void retryStudyReport();
  }
});
