import { generateQuestion, generateQuestions, templateMix } from "./generator";
import type { Mistake } from "./history";
import { createRng, shuffle } from "./rng";
import type { Question, Template } from "./types";

/** Practice lessons live outside the path; these are their lesson ids. */
export const REVIEW_ID = "review";
export const MISTAKES_ID = "mistakes";
export const REVIEW_QUESTIONS = 10;
export const MISTAKES_MAX = 8;

export interface ReviewSkill {
  skillId: string;
  /** Templates from the skill's lessons the learner has done. */
  templates: Template[];
  lean: number;
}

/** A review lesson: questions shared out evenly across the skills, each at its own lean. */
export function buildReview(skills: ReviewSkill[], seed: number, count = REVIEW_QUESTIONS): Question[] {
  const usable = skills.filter((s) => s.templates.length > 0);
  if (usable.length === 0) return [];
  const rng = createRng(seed);
  const questions = usable.flatMap((s, i) => {
    const share = Math.floor(count / usable.length) + (i < count % usable.length ? 1 : 0);
    return share > 0 ? generateQuestions(templateMix(s.templates, share, rng, s.lean), rng, s.lean) : [];
  });
  return shuffle(rng, questions);
}

/** The exact questions the learner missed (most recent first), regenerated from seed + lean. */
export function buildMistakes(mistakes: Mistake[], templates: Map<string, Template>, max = MISTAKES_MAX): Question[] {
  return mistakes
    .filter((m) => templates.has(m.templateId)) // content may have dropped a template since
    .slice(0, max)
    .map((m) => generateQuestion(templates.get(m.templateId)!, m.seed, m.lean));
}

/**
 * Unit checkpoints: a longer mixed test over a whole unit. Pass it after the unit to earn the
 * trophy, or before finishing the unit to test out and skip ahead.
 */
export const CHECKPOINT_PREFIX = "checkpoint:";
export const CHECKPOINT_QUESTIONS = 15;
/** First-try accuracy needed to pass. */
export const CHECKPOINT_PASS = 0.8;

export const checkpointId = (unitId: string) => `${CHECKPOINT_PREFIX}${unitId}`;
export const checkpointUnit = (lessonId: string) =>
  lessonId.startsWith(CHECKPOINT_PREFIX) ? lessonId.slice(CHECKPOINT_PREFIX.length) : null;
export const checkpointPassed = (accuracy: number) => accuracy >= CHECKPOINT_PASS - 1e-9;
