import { z } from "zod";

// ---------- Content schema (validated when YAML loads) ----------

const IntParam = z.object({ int: z.tuple([z.number().int(), z.number().int()]) });
const OneOfParam = z.object({ oneOf: z.array(z.number()).min(1) });

/** How a computed number is shown: 0.75 → "0.75" (number) or "3/4" (frac). */
export const NumberFormat = z.enum(["number", "frac"]);
export type NumberFormat = z.infer<typeof NumberFormat>;

const Base = z.object({
  id: z.string(),
  skill: z.string(),
  difficulty: z.number().int().min(1).max(5),
  params: z.record(z.string(), z.union([IntParam, OneOfParam])).default({}),
  constraints: z.array(z.string()).default([]),
  /** Evaluated in order; later entries can use earlier ones. */
  derive: z.record(z.string(), z.string()).default({}),
  /** Text with {expr} or {expr|frac} placeholders. */
  prompt: z.string(),
  /** Text with placeholders, shown after a wrong answer. */
  explain: z.string(),
});

export const TemplateSchema = z.discriminatedUnion("type", [
  Base.extend({
    type: z.literal("multiple_choice"),
    answer: z.string(),
    answerFormat: NumberFormat.default("number"),
    /** Expressions for wrong choices. */
    distractors: z.array(z.string()).default([]),
  }),
  Base.extend({
    type: z.literal("numeric"),
    answer: z.string(),
    answerFormat: NumberFormat.default("number"),
  }),
  Base.extend({
    type: z.literal("fill_blank"),
    /** The prompt must contain exactly one "__", where the input box goes. */
    prompt: z.string().refine((p) => p.split("__").length === 2, 'fill_blank prompt needs exactly one "__"'),
    answer: z.string(),
    answerFormat: NumberFormat.default("number"),
  }),
  Base.extend({
    type: z.literal("drag_order"),
    /**
     * order "asc"/"desc": each item is an expression, sorted by value and shown in itemFormat.
     * order "given": each item is a text template, already listed in the right order.
     */
    items: z.array(z.string()).min(2).max(6),
    order: z.enum(["asc", "desc", "given"]),
    itemFormat: NumberFormat.default("number"),
  }),
  Base.extend({
    type: z.literal("number_line"),
    min: z.string(),
    max: z.string(),
    /** Distance between ticks; the marker snaps to these. */
    step: z.string(),
    answer: z.string(),
    labelFormat: NumberFormat.default("number"),
  }),
  Base.extend({
    type: z.literal("fraction_shade"),
    shape: z.enum(["bar", "pie"]),
    /** How many equal parts the shape is cut into. */
    parts: z.string(),
    /** The fraction to shade, as a value (e.g. "1/2"). Any matching number of parts is right. */
    answer: z.string(),
  }),
  Base.extend({
    type: z.literal("match_pairs"),
    pairCount: z.number().int().min(2).max(5).default(4),
    /** Text template for the left card, e.g. "{a} × {b}". Params are re-sampled per pair. */
    left: z.string(),
    /** Expression for the matching right card. */
    right: z.string(),
    rightFormat: NumberFormat.default("number"),
  }),
  Base.extend({
    type: z.literal("true_false"),
    /** Expression: non-zero means the statement in the prompt is true. */
    answer: z.string(),
  }),
]);
export type Template = z.infer<typeof TemplateSchema>;
export type QuestionKind = Template["type"];

export const LessonSchema = z.object({
  id: z.string(),
  title: z.string(),
  templates: z.array(z.string()).min(1),
  questionCount: z.number().int().min(1).default(8),
  /** Speed round: seconds per question. Learners can switch timers off in settings. */
  timeLimitSec: z.number().int().min(3).optional(),
});
export type Lesson = z.infer<typeof LessonSchema>;

export const SkillSchema = z.object({
  id: z.string(),
  title: z.string(),
  icon: z.string(),
  lessons: z.array(LessonSchema).min(1),
});
export type Skill = z.infer<typeof SkillSchema>;

export const UnitSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  skills: z.array(SkillSchema).min(1),
  templates: z.array(TemplateSchema).min(1),
});
export type Unit = z.infer<typeof UnitSchema>;

// ---------- Runtime question ----------

interface QuestionBase {
  /** templateId#seed, stable for the same inputs. */
  id: string;
  templateId: string;
  skillId: string;
  seed: number;
  /** Adaptive difficulty used to draw it (-1 easier .. 1 harder); needed to replay it exactly. */
  lean: number;
  difficulty: number;
  prompt: string;
  /** Canonical answer. For list-like kinds it's a JSON array. */
  answer: string;
  explain: string;
}

export interface MultipleChoiceQuestion extends QuestionBase {
  kind: "multiple_choice";
  choices: string[];
}
export interface NumericQuestion extends QuestionBase {
  kind: "numeric";
}
export interface FillBlankQuestion extends QuestionBase {
  kind: "fill_blank";
  before: string;
  after: string;
}
export interface DragOrderQuestion extends QuestionBase {
  kind: "drag_order";
  /** Display order (shuffled, never already correct). answer = JSON of the correct order. */
  items: string[];
}
export interface NumberLineQuestion extends QuestionBase {
  kind: "number_line";
  min: number;
  max: number;
  step: number;
  labelFormat: NumberFormat;
}
export interface FractionShadeQuestion extends QuestionBase {
  kind: "fraction_shade";
  shape: "bar" | "pie";
  parts: number;
  /** answer = the fraction, e.g. "1/2". The learner's value is JSON of shaded part indexes. */
}
export interface MatchPairsQuestion extends QuestionBase {
  kind: "match_pairs";
  left: string[];
  /** Shuffled. answer = JSON of [left, right] pairs. */
  right: string[];
}
export interface TrueFalseQuestion extends QuestionBase {
  kind: "true_false";
  /** answer is "true" or "false". */
}

export type Question =
  | MultipleChoiceQuestion
  | NumericQuestion
  | FillBlankQuestion
  | DragOrderQuestion
  | NumberLineQuestion
  | FractionShadeQuestion
  | MatchPairsQuestion
  | TrueFalseQuestion;
