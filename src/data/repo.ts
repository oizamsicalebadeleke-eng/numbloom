import type { Attempt } from "../engine/lessonRunner";
import type { LessonScore } from "../engine/xp";

export interface Profile {
  id: string;
  displayName: string;
  /** Derived from lesson completions, never stored, so it can't drift. */
  totalXp: number;
  createdAt: string;
}

export interface CompletionInput {
  lessonId: string;
  score: LessonScore;
  attempts: Attempt[];
}

/** The UI only talks to this interface. SqliteRepo today; a SyncRepo can wrap it later. */
export interface Repo {
  loadProfile(): Promise<Profile>;
  completedLessonIds(profileId: string): Promise<string[]>;
  saveCompletion(profileId: string, input: CompletionInput): Promise<void>;
}

export const now = () => new Date().toISOString();
export const uuid = () => crypto.randomUUID();
