import type { CefrLevel } from "./types";

/** #226: one CIPLE A2 practice set — reading (notices + two short texts) and
 * writing (two `task` items), offline, labelled as practice. Unlocks after
 * Level A2 (checked on the route via `isLevelComplete`). */
export type CipleSet = {
  id: string;
  level: CefrLevel;
  /** Optional CIPLE-style timer, in minutes. */
  minutes: number;
  practiceLabel: string;
  /** Reading part: two notices + two short texts (existing Uma página pieces). */
  readingIds: string[];
  /** Writing part: two `task` items with model answer and self-check. */
  taskIds: string[];
};

export const cipleSet: CipleSet = {
  id: "ciple-a2",
  level: "A2",
  minutes: 75,
  practiceLabel: "Prática, não é o exame oficial",
  readingIds: ["read-talho", "read-aviso-horario", "read-mensagem", "read-postal"],
  taskIds: ["read-tarefa-mensagem", "read-tarefa-postal"],
};
