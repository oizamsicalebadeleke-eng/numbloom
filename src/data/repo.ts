import type { Attempt } from "../engine/lessonRunner";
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
}

export const now = () => new Date().toISOString();
export const uuid = () => crypto.randomUUID();
