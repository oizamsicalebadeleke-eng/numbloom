import { now, uuid, type CompletionInput, type Profile, type Repo } from "./repo";

/**
 * Browser fallback (plain `npm run dev` and Playwright). Same contract as SqliteRepo,
 * backed by localStorage. Not used inside the desktop app.
 */
const KEY = "numbloom:v1";

interface Stored {
  profile: Omit<Profile, "totalXp">;
  completions: {
    id: string;
    lessonId: string;
    xp: number;
    completedAt: string;
    attempts: CompletionInput["attempts"];
  }[];
}

export class LocalRepo implements Repo {
  private read(): Stored {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Stored;
    const fresh: Stored = { profile: { id: uuid(), displayName: "Learner", createdAt: now() }, completions: [] };
    this.write(fresh);
    return fresh;
  }

  private write(s: Stored) {
    localStorage.setItem(KEY, JSON.stringify(s));
  }

  async loadProfile(): Promise<Profile> {
    const s = this.read();
    return { ...s.profile, totalXp: s.completions.reduce((n, c) => n + c.xp, 0) };
  }

  async completedLessonIds(): Promise<string[]> {
    return [...new Set(this.read().completions.map((c) => c.lessonId))];
  }

  async saveCompletion(_profileId: string, { lessonId, score, attempts }: CompletionInput): Promise<void> {
    const s = this.read();
    s.completions.push({ id: uuid(), lessonId, xp: score.xp, completedAt: now(), attempts });
    this.write(s);
  }
}
