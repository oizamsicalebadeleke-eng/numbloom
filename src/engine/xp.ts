import type { Attempt } from "./lessonRunner";

export const XP_RULES = {
  /** Only first-try correct answers earn XP. That's what keeps unlimited hearts honest. */
  perFirstTryCorrect: 1,
  completion: 5,
  perfect: 5,
  fast: 3,
  /** Average time per question at or under this counts as fast. */
  fastMsPerQuestion: 7000,
  /** Fast bonus also needs decent accuracy, so speed-guessing doesn't pay. */
  fastMinAccuracy: 0.8,
};

export interface LessonScore {
  xp: number;
  firstTryCorrect: number;
  total: number;
  accuracy: number;
  perfect: boolean;
  fast: boolean;
  durationMs: number;
  breakdown: { label: string; xp: number }[];
}

export function scoreLesson(attempts: Attempt[], total: number, durationMs: number): LessonScore {
  const firstTryCorrect = attempts.filter((a) => a.firstTry && a.correct).length;
  const accuracy = total === 0 ? 0 : firstTryCorrect / total;
  const perfect = total > 0 && firstTryCorrect === total;
  const fast = accuracy >= XP_RULES.fastMinAccuracy && durationMs <= total * XP_RULES.fastMsPerQuestion;

  const breakdown = [
    { label: "Lesson complete", xp: XP_RULES.completion },
    { label: "Right first time", xp: firstTryCorrect * XP_RULES.perFirstTryCorrect },
  ];
  if (perfect) breakdown.push({ label: "Perfect lesson", xp: XP_RULES.perfect });
  if (fast) breakdown.push({ label: "Speedy", xp: XP_RULES.fast });

  return {
    xp: breakdown.reduce((sum, b) => sum + b.xp, 0),
    firstTryCorrect,
    total,
    accuracy,
    perfect,
    fast,
    durationMs,
    breakdown,
  };
}
