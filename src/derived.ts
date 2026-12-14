import { findLesson, pathLessons, units } from "./content";
import type { CompletionSummary } from "./data/repo";
import type { Stats } from "./engine/achievements";
import { mistakeLedger, type HistoryAttempt } from "./engine/history";
import {
  currentTier, learnerWeekXp, makeBots, standings, weekOf, type LeagueWeek, type Standing,
} from "./engine/league";
import { REVIEW_ID, checkpointPassed, checkpointUnit } from "./engine/practice";
import { longestStreak } from "./engine/streak";

/** Units whose checkpoint has been passed (after finishing them, or to test out). */
export function passedCheckpoints(completions: CompletionSummary[]): Set<string> {
  return new Set(
    completions.flatMap((c) => {
      const unit = checkpointUnit(c.lessonId);
      return unit && checkpointPassed(c.accuracy) ? [unit] : [];
    }),
  );
}

/** Path lessons that count as done: finished ones, plus every lesson in a unit you tested out of. */
export function doneLessons(completions: CompletionSummary[]): Set<string> {
  const passed = passedCheckpoints(completions);
  return new Set([
    ...completions.map((c) => c.lessonId),
    ...pathLessons.filter((l) => passed.has(l.unit.id)).map((l) => l.lesson.id),
  ]);
}

export function computeStats(input: {
  completions: CompletionSummary[];
  xpByDay: Record<string, number>;
  frozenDays: string[];
  history: HistoryAttempt[];
  leagueWeeks: LeagueWeek[];
  totalXp: number;
}): Stats {
  const { completions, xpByDay, frozenDays, history, leagueWeeks, totalXp } = input;
  const done = doneLessons(completions);
  return {
    lessons: completions.length,
    perfectLessons: completions.filter((c) => c.perfect).length,
    totalXp,
    longestStreak: longestStreak(Object.keys(xpByDay), frozenDays),
    speedRounds: completions.filter((c) => findLesson(c.lessonId)?.lesson.timeLimitSec).length,
    reviews: completions.filter((c) => c.lessonId === REVIEW_ID).length,
    mistakesFixed: mistakeLedger(history).fixed,
    unitsCompleted: units.filter((u) => u.skills.every((s) => s.lessons.every((l) => done.has(l.id)))).length,
    checkpointsPassed: passedCheckpoints(completions).size,
    promotions: leagueWeeks.filter((w) => w.outcome === "promoted").length,
    leagueWins: leagueWeeks.filter((w) => w.rank === 1).length,
  };
}

export interface LeagueBoard {
  tier: number;
  week: string;
  rows: Standing[];
  you: Standing;
  /** False until you earn XP this week: you join a league week by playing in it. */
  joined: boolean;
}

export function leagueBoard(input: {
  profileId: string;
  name: string;
  xpByDay: Record<string, number>;
  leagueWeeks: LeagueWeek[];
  today: string;
  now: Date;
}): LeagueBoard {
  const tier = currentTier(input.leagueWeeks);
  const week = weekOf(input.today);
  const xp = learnerWeekXp(input.xpByDay, week);
  const rows = standings(makeBots(input.profileId, week, tier), { name: input.name, xp }, week, tier, input.now);
  return { tier, week, rows, you: rows.find((r) => r.isLearner)!, joined: xp > 0 };
}
