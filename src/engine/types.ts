import { z } from "zod";

// ---------- Content schema (validated when YAML loads) ----------

const IntParam = z.object({ int: z.tuple([z.number().int(), z.number().int()]) });
const OneOfParam = z.object({ oneOf: z.array(z.number()).min(1) });

export const QuestionKind = z.enum(["multiple_choice", "numeric"]);
export type QuestionKind = z.infer<typeof QuestionKind>;

export const TemplateSchema = z.object({
  id: z.string(),
  type: QuestionKind,
  skill: z.string(),
  difficulty: z.number().int().min(1).max(5),
  params: z.record(z.string(), z.union([IntParam, OneOfParam])),
  constraints: z.array(z.string()).default([]),
  /** Evaluated in order; later entries can use earlier ones. */
  derive: z.record(z.string(), z.string()).default({}),
  /** Text with {expr} placeholders. */
  prompt: z.string(),
  /** Expression for the correct answer. */
  answer: z.string(),
  /** Expressions for wrong choices (multiple_choice only). */
  distractors: z.array(z.string()).default([]),
  /** Text with {expr} placeholders, shown after a wrong answer. */
  explain: z.string(),
});
export type Template = z.infer<typeof TemplateSchema>;

export const LessonSchema = z.object({
  id: z.string(),
  title: z.string(),
  templates: z.array(z.string()).min(1),
  questionCount: z.number().int().min(1).default(8),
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
  difficulty: number;
  prompt: string;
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

export type Question = MultipleChoiceQuestion | NumericQuestion;
