export type CefrLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

export type Skill = "speak" | "listen" | "read" | "mix";

export type VocabItem = {
  pt: string;
  hint: string;
  en: string;
  examplePt: string;
  exampleEn: string;
};

/** #325: one run of text with an explicit BCP-47 language. Unmarked runs inherit the document language (en). */
export type LangSegment = {
  text: string;
  lang?: "pt-PT" | "pt-BR";
};

/** #325: explicit per-run language segments for a mixed-language string. */
export type LangSegments = LangSegment[];

export type QuizQuestion = {
  id: string;
  kind: "choice" | "truefalse" | "listen" | "type" | "rewrite";
  prompt: string;
  /** #325: explicit language segments for a mixed-language prompt. When present, rendered instead of `prompt`. */
  promptSegments?: LangSegments;
  speak?: string;
  options?: string[];
  /** #325: BCP-47 language applied to every option, when the whole list is single-language. */
  optionsLang?: "pt-PT" | "pt-BR";
  /** #325: per-option language segments for mixed-language option lists. Overrides `optionsLang` per option. */
  optionsSegments?: (LangSegments | undefined)[];
  answer?: number;
  accept?: string[];
  /** #255 rewrite kind (DIPLE part III): the given opening the answer must start with, pt. */
  startWith?: string;
  explain: string;
  /** #325: explicit language segments for a mixed-language explanation. When present, rendered instead of `explain`. */
  explainSegments?: LangSegments;
};

/** Portugal × Brasil note (#82, ADR 0018): both forms of a contrast, side by side. */
export type PtNote = {
  pt: string;
  br: string;
  en: string;
};

export type LessonSection =
  | {
      type: "intro";
      kicker: string;
      title: string;
      body: string;
      phrase: { pt: string; en: string };
      ptNote?: PtNote;
    }
  | { type: "vocab"; items: VocabItem[]; ptNote?: PtNote }
  | {
      type: "grammar";
      title: string;
      body: string;
      examples: { pt: string; en: string }[];
      ptNote?: PtNote;
    }
  | {
      type: "dialogue";
      setting: string;
      lines: DialogueLine[];
      ptNote?: PtNote;
    }
  | { type: "culture"; title: string; body: string; ptNote?: PtNote };

export type Lesson = {
  id: string;
  level: CefrLevel;
  unitId: string;
  unit: string;
  order: number;
  minutes: number;
  title: string;
  titlePt: string;
  skill: Skill;
  summary: string;
  goals: string[];
  image: string;
  sections: LessonSection[];
  quiz: QuizQuestion[];
};

export type Unit = {
  id: string;
  level: CefrLevel;
  title: string;
  titlePt: string;
  blurb: string;
  image: string;
};

/** Social Scenes (#81, ADR 0021): the register the partner addresses the learner with. */
export type Register = "tu" | "você";

/** Conversas topics (#154, ADR 0022): fixed set in display order, inner groups on /speak. */
export const SCENARIO_TOPICS = [
  "social",
  "travel",
  "food",
  "shopping",
  "health",
  "work",
  "home",
  "leisure",
] as const;

export type ScenarioTopic = (typeof SCENARIO_TOPICS)[number];

export const topicLabels: Record<ScenarioTopic, string> = {
  social: "Social",
  travel: "Travel",
  food: "Food",
  shopping: "Shopping",
  health: "Health",
  work: "Work",
  home: "Home",
  leisure: "Leisure",
};

export type SpeakScenario = {
  id: string;
  level: CefrLevel;
  minutes: number;
  title: string;
  titlePt: string;
  setting: string;
  partner: string;
  openerPt: string;
  openerEn: string;
  goals: string[];
  image: string;
  /** Topic group on /speak (#154, ADR 0022); "social" keeps the ADR 0021 register contract. */
  topic: ScenarioTopic;
  /** Register the partner keeps to; server-side data only, never client input (#81, ADR 0021). */
  register?: Register;
  /** #224: CIPLE oral practice scene — labelled "Prática, não é o exame oficial" on the card and page. */
  examPractice?: boolean;
};

export type DialogueLine = { speaker: string; pt: string; en: string };

export const TRAVEL_SITUATIONS = [
  "cafe",
  "restaurant",
  "transport",
  "accommodation",
  "chemist",
  "directions",
  "market",
] as const;

export type TravelSituation = (typeof TRAVEL_SITUATIONS)[number];

export type TravelScene = {
  id: string;
  situation: TravelSituation;
  level: "A1" | "A2";
  minutes: number;
  title: string;
  titlePt: string;
  setting: string;
  partner: string;
  lines: DialogueLine[];
  image: string;
  /** Matching lesson; its words feed Palavras when finished (ADR 0016). */
  lessonId: string;
  /** Conversas partner, online-only (ADR 0016/0014). */
  scenarioId?: string;
};

/**
 * Social Scenes (#81, ADR 0021): scripted social situations on Practice — family,
 * friends, colleagues. Unlike TravelScene there is no `situation` field: the
 * phrasebook derives from `travelScenes` only and stays travel-only.
 */
export type SocialScene = {
  id: string;
  level: CefrLevel;
  minutes: number;
  title: string;
  titlePt: string;
  setting: string;
  partner: string;
  lines: DialogueLine[];
  image: string;
  /** Matching lesson; its words feed Palavras when finished (ADR 0021). */
  lessonId: string;
  /** Conversas partner, online-only; carries the register (ADR 0021). */
  scenarioId: string;
};

/**
 * Service Scenes (#173, ADR 0032): scripted public-service situations on Practice
 * (e.g. booking a consulta at the centro de saúde by phone). The Travel Scenes
 * pattern (ADR 0016) with a required `lessonId` and a 1:1 Conversas `scenarioId`
 * partner; the partner carries the register (ADR 0021), not the scene.
 */
export type ServiceScene = {
  id: string;
  level: CefrLevel;
  minutes: number;
  title: string;
  titlePt: string;
  setting: string;
  partner: string;
  lines: DialogueLine[];
  image: string;
  /** Matching lesson; its words feed Palavras when finished (ADR 0016 pattern). */
  lessonId: string;
  /** Conversas partner, online-only (ADR 0032). */
  scenarioId: string;
};

/** Travel Phrasebook (#77, ADR 0015): a trip situation, or "anywhere" for the staples group. */
export type PhraseSituation = TravelSituation | "anywhere";

export type TravelPhrase = {
  id: string;
  situation: PhraseSituation;
  level: "A1" | "A2";
  pt: string;
  en: string;
};

export type RadioBulletin = {
  id: string;
  level: CefrLevel;
  minutes: number;
  station: string;
  title: string;
  titlePt: string;
  kicker: string;
  script: string;
  translation: string;
  image: string;
  quiz: QuizQuestion[];
};

/** #178 (gap P1, plan #210): a written task on a reading piece — offline self-check, no AI call. */
export type ReadingTask = {
  prompt: { pt: string; en: string };
  /** Model answer; played with the on-device Speak button. */
  model: { pt: string; en: string };
  checklist: { pt: string; en: string }[];
  /** Optional word-count range for the counter; absent means no word-count claim (#295, B1: #292). */
  minWords?: number;
  maxWords?: number;
  /** Visible label: practice, not an official exam (#86 AC). */
  practiceLabel: string;
  /** #228: optional writing-review Conversas Scene this task links to. A link only — nothing is sent until the learner opens the Scene. */
  scenarioId?: string;
};

export type ReadingPiece = {
  id: string;
  level: CefrLevel;
  minutes: number;
  kind: "notice" | "message" | "news" | "page" | "column" | "task";
  /** Only for kind "task" (#178): the written-task block on /read/$id. */
  task?: ReadingTask;
  source: string;
  title: string;
  titlePt: string;
  paragraphs: { pt: string; en: string }[];
  notes: { pt: string; en: string }[];
  /** Portugal × Brasil note (#164, ADR 0027), rendered below the notes on /read/$id. */
  ptNote?: PtNote;
  image: string;
  quiz: QuizQuestion[];
};

/** #331: one reviewable grammar point a drill exports to Palavras (cloze prompt + answer). */
export type GrammarSrsItem = {
  /** Cloze prompt on the review card, e.g. "Mesóclise: dar + o → ___". */
  prompt: string;
  /** The answer revealed on tap; also the card's pt text for TTS. */
  answer: string;
  /** Optional English gloss shown with the answer. */
  en?: string;
};

export type GrammarDrill = {
  id: string;
  level: CefrLevel;
  minutes: number;
  title: string;
  titlePt: string;
  focus: string;
  body: string;
  examples: { pt: string; en: string }[];
  /** Portugal × Brasil note (#160, ADR 0024), rendered below the examples on /grammar/$id. */
  ptNote?: PtNote;
  quiz: QuizQuestion[];
  /** #331: reviewable grammar points that feed Palavras when the drill is completed. */
  srsItems?: GrammarSrsItem[];
};

export type VerbForm = {
  person: string;
  form: string;
};

export type VerbTense = {
  label: string;
  labelEn: string;
  forms: VerbForm[];
};

export type VerbEntry = {
  inf: string;
  en: string;
  note?: string;
  tenses: VerbTense[];
};

export type VerbDesk = {
  id: string;
  level: CefrLevel;
  minutes: number;
  title: string;
  titlePt: string;
  focus: string;
  body: string;
  verbs: VerbEntry[];
  quiz: QuizQuestion[];
};

export type LevelMetadata = {
  id: CefrLevel;
  title: string;
  blurb: string;
};

export type LessonMetadata = Omit<Lesson, "sections" | "quiz"> & {
  vocabIds: string[];
};

export type RadioBulletinMetadata = Omit<RadioBulletin, "script" | "translation" | "quiz">;

export type ReadingPieceMetadata = Omit<
  ReadingPiece,
  "paragraphs" | "notes" | "quiz" | "task" | "ptNote"
>;

export type GrammarDrillMetadata = Omit<
  GrammarDrill,
  "body" | "examples" | "ptNote" | "quiz" | "srsItems"
> & {
  srsIds: string[];
};

export type VerbDeskMetadata = Omit<VerbDesk, "body" | "verbs" | "quiz">;

export type SpeakScenarioMetadata = Omit<
  SpeakScenario,
  "setting" | "partner" | "openerPt" | "openerEn" | "goals" | "examPractice"
>;

export type TravelSceneMetadata = Omit<TravelScene, "setting" | "partner" | "lines">;
export type SocialSceneMetadata = Omit<SocialScene, "setting" | "partner" | "lines">;
export type ServiceSceneMetadata = Omit<ServiceScene, "setting" | "partner" | "lines">;
export type TravelPhraseMetadata = Pick<TravelPhrase, "id" | "level">;
