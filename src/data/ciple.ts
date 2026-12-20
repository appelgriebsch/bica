import type { CefrLevel } from "./types";

/** #226: one CIPLE A2 practice set — reading (notices + two short texts) and
 * writing (two `task` items), offline, labelled as practice. Unlocks after
 * Level A2 (checked on the route via `isLevelComplete`). #279 adds the DEPLE B1
 * set on the same pattern. */
export type CipleSet = {
  id: string;
  level: CefrLevel;
  /** Optional CIPLE-style timer, in minutes. */
  minutes: number;
  /** #292: optional per-part timer split (official DEPLE B1 format: 30 min reading,
   * 60 min writing). Absent on A2, which keeps one timer for the whole set. */
  partMinutes?: { reading: number; writing: number };
  practiceLabel: string;
  /** Page title, e.g. "CIPLE A2 practice". */
  title: string;
  /** Listening-set route for this level. */
  listeningRoute: string;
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
  title: "CIPLE A2 practice",
  listeningRoute: "/ciple/listening",
  readingIds: ["read-talho", "read-aviso-horario", "read-mensagem", "read-postal"],
  taskIds: ["read-tarefa-mensagem", "read-tarefa-postal"],
};

/** #279 (ADR 0046): the DEPLE B1 practice set — same pattern, unlocked after
 * Level B1. Reading: two new B1 notices/messages + two existing B1 pages;
 * writing: an informal letter and a formal email (the `rewrite` quiz kind in
 * the new pieces is plain practice, #255). #292: the timer follows the official
 * DEPLE format, 30 min reading + 60 min writing. */
export const cipleSetB1: CipleSet = {
  id: "diple-b1",
  level: "B1",
  minutes: 90,
  partMinutes: { reading: 30, writing: 60 },
  practiceLabel: "Prática, não é o exame oficial",
  title: "DEPLE B1 practice",
  listeningRoute: "/ciple/b1-listening",
  readingIds: ["read-aviso-reuniao-b1", "read-mensagem-senhorio-b1", "read-noticia", "read-bula"],
  taskIds: ["read-tarefa-b1-carta-amigo", "read-tarefa-b1-email-formal", "read-tarefa-b1-postal"],
};

/** #336 (ADR 0051): the DEPLE C1 practice set — same pattern, unlocked after
 * Level C1. Reading: two new C1 notices/messages + the existing C1 crónica and
 * a second C1 column; writing: a C1 opinion text and a formal request (the
 * `rewrite` quiz kind in the new pieces is plain practice, #255). The timer
 * follows the official DEPLE format, 40 min reading + 90 min writing. */
export const cipleSetC1: CipleSet = {
  id: "diple-c1",
  level: "C1",
  minutes: 130,
  partMinutes: { reading: 40, writing: 90 },
  practiceLabel: "Prática, não é o exame oficial",
  title: "DEPLE C1 practice",
  listeningRoute: "/ciple/c1-listening",
  readingIds: [
    "read-aviso-condominio-c1",
    "read-mensagem-camara-c1",
    "read-cronica-electrico",
    "read-cronica-mercado-c1",
  ],
  taskIds: ["read-tarefa-c1-opiniao", "read-tarefa-c1-reclamacao"],
};

export const cipleSets: CipleSet[] = [cipleSet, cipleSetB1, cipleSetC1];
