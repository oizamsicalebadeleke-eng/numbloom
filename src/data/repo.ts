import type { HistoryAttempt } from "../engine/history";
import type { LeagueWeek } from "../engine/league";
import type { Attempt } from "../engine/lessonRunner";
import type { SkillCard } from "../engine/srs";
import type { LessonScore } from "../engine/xp";

export interface Profile {
  id: string;
  displayName: string;
  /** Derived from lesson completions, never stored, so it can't drift. */
  totalXp: number;
  createdAt: string;
  dailyGoalXp: number;
  freezesOwned: number;
}

/** A finished lesson without its answers. */
export interface CompletionSummary {
  lessonId: string;
  day: string;
  xp: number;
  accuracy: number;
  perfect: boolean;
  completedAt: string;
}

export interface CompletionInput {
  lessonId: string;
  /** The learner's local day this lesson counts towards (see engine/streak dayKey). */
  day: string;
  score: LessonScore;
  attempts: Attempt[];
}

/** The UI only talks to this interface. SqliteRepo today; a SyncRepo can wrap it later. */
export interface Repo {
  loadProfile(): Promise<Profile>;
  completedLessonIds(profileId: string): Promise<string[]>;
  saveCompletion(profileId: string, input: CompletionInput): Promise<void>;
  /** XP earned per local day, for streaks and the daily goal. */
  xpByDay(profileId: string): Promise<Record<string, number>>;
  frozenDays(profileId: string): Promise<string[]>;
  /**
   * Cover these days with freezes. Safe to call twice: a day already frozen is skipped and not
   * charged again. Returns how many freezes were actually spent.
   */
  useFreezes(profileId: string, days: string[]): Promise<number>;
  /** Add freezes, never going above max. */
  addFreezes(profileId: string, count: number, max: number): Promise<void>;
  setDailyGoal(profileId: string, xp: number): Promise<void>;
  /** The most recent answers (up to limit), returned oldest first. */
  recentHistory(profileId: string, limit: number): Promise<HistoryAttempt[]>;
  skillCards(profileId: string): Promise<Record<string, SkillCard>>;
  /** Insert or replace cards by skill. */
  saveSkillCards(profileId: string, cards: Record<string, SkillCard>): Promise<void>;
  /** Every lesson finished, oldest first. */
  completions(profileId: string): Promise<CompletionSummary[]>;
  leagueWeeks(profileId: string): Promise<LeagueWeek[]>;
  /** Record finished league weeks. A week already recorded is left as it is. */
  saveLeagueWeeks(profileId: string, weeks: LeagueWeek[]): Promise<void>;
  /** Achievement id → when it was unlocked. */
  achievements(profileId: string): Promise<Record<string, string>>;
  /** Unlock achievements. One already unlocked keeps its original date. */
  unlockAchievements(profileId: string, ids: string[], at: string): Promise<void>;
}

/** How much history the app keeps in memory: plenty for mistakes and adaptive difficulty. */
export const HISTORY_LIMIT = 3000;

export const now = () => new Date().toISOString();
export const uuid = () => crypto.randomUUID();
