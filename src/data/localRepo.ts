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
    day: string;
    xp: number;
    completedAt: string;
    attempts: CompletionInput["attempts"];
  }[];
  frozenDays: string[];
}

export class LocalRepo implements Repo {
  private read(): Stored {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      // Older saves (Slice 1–2) lack the newer fields: fill them like migration 002 does.
      const s = JSON.parse(raw) as Stored;
      s.profile.dailyGoalXp ??= 20;
      s.profile.freezesOwned ??= 0;
      s.frozenDays ??= [];
      for (const c of s.completions) c.day ??= c.completedAt.slice(0, 10);
      return s;
    }
    const fresh: Stored = {
      profile: { id: uuid(), displayName: "Learner", createdAt: now(), dailyGoalXp: 20, freezesOwned: 0 },
      completions: [],
      frozenDays: [],
    };
    this.write(fresh);
    return fresh;
  }

  private write(s: Stored) {
    localStorage.setItem(KEY, JSON.stringify(s));
  }

  private update(fn: (s: Stored) => void) {
    const s = this.read();
    fn(s);
    this.write(s);
  }

  async loadProfile(): Promise<Profile> {
    const s = this.read();
    return { ...s.profile, totalXp: s.completions.reduce((n, c) => n + c.xp, 0) };
  }

  async completedLessonIds(): Promise<string[]> {
    return [...new Set(this.read().completions.map((c) => c.lessonId))];
  }

  async saveCompletion(_profileId: string, { lessonId, day, score, attempts }: CompletionInput): Promise<void> {
    this.update((s) => s.completions.push({ id: uuid(), lessonId, day, xp: score.xp, completedAt: now(), attempts }));
  }

  async xpByDay(): Promise<Record<string, number>> {
    const out: Record<string, number> = {};
    for (const c of this.read().completions) out[c.day] = (out[c.day] ?? 0) + c.xp;
    return out;
  }

  async frozenDays(): Promise<string[]> {
    return this.read().frozenDays;
  }

  async useFreezes(_profileId: string, days: string[]): Promise<number> {
    let spent = 0;
    this.update((s) => {
      for (const day of days) {
        if (s.frozenDays.includes(day)) continue;
        s.frozenDays.push(day);
        spent++;
      }
      s.profile.freezesOwned = Math.max(0, s.profile.freezesOwned - spent);
    });
    return spent;
  }

  async addFreezes(_profileId: string, count: number, max: number): Promise<void> {
    if (count > 0) this.update((s) => (s.profile.freezesOwned = Math.min(max, s.profile.freezesOwned + count)));
  }

  async setDailyGoal(_profileId: string, xp: number): Promise<void> {
    this.update((s) => (s.profile.dailyGoalXp = xp));
  }
}
