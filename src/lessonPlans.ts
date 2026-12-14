import { findLesson, pathLessons, templatesById, units } from "./content";
import { skillLean } from "./engine/adaptive";
import { buildLesson } from "./engine/generator";
import { outstandingMistakes } from "./engine/history";
import { CHECKPOINT_QUESTIONS, MISTAKES_ID, REVIEW_ID, buildMistakes, buildReview, checkpointUnit } from "./engine/practice";
import { newSeed } from "./engine/rng";
import { pickReviewSkills } from "./engine/srs";
import type { Question, Template } from "./engine/types";
import { useProfile } from "./stores/profile";

export type LessonKind = "path" | "review" | "mistakes" | "checkpoint";

/** Everything the lesson screen needs to run one lesson. */
export interface LessonPlan {
  id: string;
  kind: LessonKind;
  title: string;
  questions: Question[];
  /** Seconds per question for speed rounds; null = untimed. */
  timeLimitSec: number | null;
}

/** Templates from the lessons of a skill the learner has completed (or all of them, if none). */
function practisedTemplates(skillId: string, completed: Set<string>): Template[] {
  const lessons = pathLessons.filter((l) => l.skill.id === skillId);
  const done = lessons.filter((l) => completed.has(l.lesson.id));
  const ids = new Set((done.length ? done : lessons).flatMap((l) => l.lesson.templates));
  return [...ids].flatMap((id) => templatesById.get(id) ?? []);
}

/**
 * Turn a lesson id into questions, adapted to the learner. Path lessons use their own content;
 * "review" and "mistakes" are built from the learner's history. null = nothing to practise.
 */
export function planLesson(lessonId: string, seed = newSeed()): LessonPlan | null {
  const { history, cards, completed } = useProfile.getState();

  if (lessonId === REVIEW_ID) {
    const skills = pickReviewSkills(cards).map((skillId) => ({
      skillId,
      templates: practisedTemplates(skillId, completed),
      lean: skillLean(history, skillId),
    }));
    const questions = buildReview(skills, seed);
    return questions.length ? { id: lessonId, kind: "review", title: "Review", questions, timeLimitSec: null } : null;
  }

  if (lessonId === MISTAKES_ID) {
    const questions = buildMistakes(outstandingMistakes(history), templatesById);
    return questions.length ? { id: lessonId, kind: "mistakes", title: "Fix mistakes", questions, timeLimitSec: null } : null;
  }

  const unitId = checkpointUnit(lessonId);
  if (unitId) {
    const unit = units.find((u) => u.id === unitId);
    if (!unit) return null;
    // Every skill in the unit, at the content's own difficulty: a checkpoint measures, it doesn't adapt.
    const skills = unit.skills.map((skill) => ({
      skillId: skill.id,
      templates: [...new Set(skill.lessons.flatMap((l) => l.templates))].flatMap((id) => templatesById.get(id) ?? []),
      lean: 0,
    }));
    const finished = unit.skills.every((sk) => sk.lessons.every((l) => completed.has(l.id)));
    return {
      id: lessonId,
      kind: "checkpoint",
      title: finished ? "Checkpoint" : "Test out",
      questions: buildReview(skills, seed, CHECKPOINT_QUESTIONS),
      timeLimitSec: null,
    };
  }

  const found = findLesson(lessonId);
  if (!found) return null;
  return {
    id: lessonId,
    kind: "path",
    title: found.lesson.title,
    questions: buildLesson(found.lesson, templatesById, seed, skillLean(history, found.skill.id)),
    timeLimitSec: found.lesson.timeLimitSec ?? null,
  };
}
