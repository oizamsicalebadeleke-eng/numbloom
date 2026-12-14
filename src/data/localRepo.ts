import type { HistoryAttempt } from "../engine/history";
import type { LeagueWeek } from "../engine/league";
import { parseCard, serializeCard, type SkillCard } from "../engine/srs";
import { now, uuid, type CompletionInput, type CompletionSummary, type Profile, type Repo } from "./repo";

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
    accuracy: number;
    perfect: boolean;
    completedAt: string;
    attempts: CompletionInput["attempts"];
  }[];
  frozenDays: string[];
  /** Skill id → FSRS card JSON. */
  cards: Record<string, string>;
  leagueWeeks: LeagueWeek[];
  /** Achievement id → unlocked at. */
  achievements: Record<string, string>;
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
      s.cards ??= {};
      s.leagueWeeks ??= [];
      s.achievements ??= {};
      for (const c of s.completions) {
        c.day ??= c.completedAt.slice(0, 10);
        c.accuracy ??= 1;
        c.perfect ??= false;
        for (const a of c.attempts) a.lean ??= 0;
      }
      return s;
    }
    const fresh: Stored = {
      profile: { id: uuid(), displayName: "Learner", createdAt: now(), dailyGoalXp: 20, freezesOwned: 0 },
      completions: [],
      frozenDays: [],
      cards: {},
      leagueWeeks: [],
      achievements: {},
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
    this.update((s) =>
      s.completions.push({
        id: uuid(), lessonId, day, xp: score.xp, accuracy: score.accuracy, perfect: score.perfect, completedAt: now(), attempts,
      }),
    );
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

  async recentHistory(_profileId: string, limit: number): Promise<HistoryAttempt[]> {
    const all = [...this.read().completions]
      .sort((a, b) => a.completedAt.localeCompare(b.completedAt))
      .flatMap((c) =>
        c.attempts.map(({ questionId: _q, given: _g, ...a }) => ({ ...a, completionId: c.id, completedAt: c.completedAt })),
      );
    return all.slice(-limit);
  }

  async skillCards(): Promise<Record<string, SkillCard>> {
    return Object.fromEntries(Object.entries(this.read().cards).map(([id, json]) => [id, parseCard(json)]));
  }

  async saveSkillCards(_profileId: string, cards: Record<string, SkillCard>): Promise<void> {
    this.update((s) => {
      for (const [id, card] of Object.entries(cards)) s.cards[id] = serializeCard(card);
    });
  }

  async completions(): Promise<CompletionSummary[]> {
    return [...this.read().completions]
      .sort((a, b) => a.completedAt.localeCompare(b.completedAt))
      .map(({ lessonId, day, xp, accuracy, perfect, completedAt }) => ({ lessonId, day, xp, accuracy, perfect, completedAt }));
  }

  async leagueWeeks(): Promise<LeagueWeek[]> {
    return [...this.read().leagueWeeks].sort((a, b) => a.week.localeCompare(b.week));
  }

  async saveLeagueWeeks(_profileId: string, weeks: LeagueWeek[]): Promise<void> {
    this.update((s) => {
      for (const w of weeks) if (!s.leagueWeeks.some((x) => x.week === w.week)) s.leagueWeeks.push(w);
    });
  }

  async achievements(): Promise<Record<string, string>> {
    return this.read().achievements;
  }

  async unlockAchievements(_profileId: string, ids: string[], at: string): Promise<void> {
    this.update((s) => {
      for (const id of ids) s.achievements[id] ??= at;
    });
  }
}
