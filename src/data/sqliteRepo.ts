import Database from "@tauri-apps/plugin-sql";
import type { HistoryAttempt } from "../engine/history";
import type { LeagueWeek, WeekOutcome } from "../engine/league";
import { parseCard, serializeCard, type SkillCard } from "../engine/srs";
import { now, uuid, type CompletionInput, type CompletionSummary, type Profile, type Repo } from "./repo";

// Tables are created by migrations registered in src-tauri/src/lib.rs.
const DB_URL = "sqlite:numbloom.db";
const ATTEMPT_COLUMNS = 11;

interface ProfileRow {
  id: string;
  display_name: string;
  created_at: string;
  total_xp: number;
  daily_goal_xp: number;
  freezes_owned: number;
}

export class SqliteRepo implements Repo {
  private db: Promise<Database> | null = null;

  private conn() {
    this.db ??= Database.load(DB_URL);
    return this.db;
  }

  async loadProfile(): Promise<Profile> {
    const db = await this.conn();
    const select = () =>
      db.select<ProfileRow[]>(
        `SELECT p.id, p.display_name, p.created_at, p.daily_goal_xp, p.freezes_owned,
                COALESCE((SELECT SUM(xp_earned) FROM lesson_completion c
                          WHERE c.profile_id = p.id AND c.deleted = 0), 0) AS total_xp
           FROM profile p WHERE p.deleted = 0 ORDER BY p.created_at LIMIT 1`,
      );
    let rows = await select();
    if (rows.length === 0) {
      const ts = now();
      // One atomic statement: two concurrent first launches can't both create a profile.
      await db.execute(
        `INSERT INTO profile (id, display_name, created_at, updated_at)
         SELECT $1, $2, $3, $3 WHERE NOT EXISTS (SELECT 1 FROM profile WHERE deleted = 0)`,
        [uuid(), "Learner", ts],
      );
      rows = await select();
    }
    const r = rows[0];
    return {
      id: r.id,
      displayName: r.display_name,
      createdAt: r.created_at,
      totalXp: r.total_xp,
      dailyGoalXp: r.daily_goal_xp,
      freezesOwned: r.freezes_owned,
    };
  }

  async completedLessonIds(profileId: string): Promise<string[]> {
    const db = await this.conn();
    const rows = await db.select<{ lesson_id: string }[]>(
      "SELECT DISTINCT lesson_id FROM lesson_completion WHERE profile_id = $1 AND deleted = 0",
      [profileId],
    );
    return rows.map((r) => r.lesson_id);
  }

  async saveCompletion(profileId: string, { lessonId, day, score, attempts }: CompletionInput): Promise<void> {
    const db = await this.conn();
    const ts = now();
    const completionId = uuid();
    // Completion first: it's what XP and unlocks depend on. Attempts are analytics detail.
    await db.execute(
      `INSERT INTO lesson_completion
         (id, profile_id, lesson_id, xp_earned, accuracy, duration_ms, perfect, completed_at, updated_at, day)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8, $9)`,
      [completionId, profileId, lessonId, score.xp, score.accuracy, Math.round(score.durationMs), score.perfect ? 1 : 0, ts, day],
    );
    if (attempts.length === 0) return;

    // One multi-row INSERT: $1..$11 for the first row, $12..$22 for the second, and so on.
    const rows = attempts.map((_, row) => {
      const params = Array.from({ length: ATTEMPT_COLUMNS }, (_, col) => "$" + (row * ATTEMPT_COLUMNS + col + 1));
      return "(" + params.join(", ") + ")";
    });
    const values = attempts.flatMap((a) => [
      uuid(),
      completionId,
      a.templateId,
      a.skillId,
      a.seed,
      a.lean,
      a.given,
      a.correct ? 1 : 0,
      a.firstTry ? 1 : 0,
      Math.round(a.msTaken),
      ts,
    ]);
    await db.execute(
      `INSERT INTO question_attempt
         (id, completion_id, template_id, skill_id, seed, lean, given_answer, correct, first_try, ms_taken, updated_at)
       VALUES ${rows.join(", ")}`,
      values,
    );
  }

  async xpByDay(profileId: string): Promise<Record<string, number>> {
    const db = await this.conn();
    const rows = await db.select<{ day: string; xp: number }[]>(
      "SELECT day, SUM(xp_earned) AS xp FROM lesson_completion WHERE profile_id = $1 AND deleted = 0 GROUP BY day",
      [profileId],
    );
    return Object.fromEntries(rows.map((r) => [r.day, r.xp]));
  }

  async frozenDays(profileId: string): Promise<string[]> {
    const db = await this.conn();
    const rows = await db.select<{ day: string }[]>(
      "SELECT day FROM streak_freeze WHERE profile_id = $1 AND deleted = 0",
      [profileId],
    );
    return rows.map((r) => r.day);
  }

  async useFreezes(profileId: string, days: string[]): Promise<number> {
    const db = await this.conn();
    let spent = 0;
    for (const day of days) {
      // INSERT OR IGNORE + rowsAffected: if two loads race, each day is only paid for once.
      const res = await db.execute(
        "INSERT OR IGNORE INTO streak_freeze (id, profile_id, day, updated_at) VALUES ($1, $2, $3, $4)",
        [uuid(), profileId, day, now()],
      );
      spent += res.rowsAffected;
    }
    if (spent > 0) {
      await db.execute(
        "UPDATE profile SET freezes_owned = MAX(0, freezes_owned - $1), updated_at = $2 WHERE id = $3",
        [spent, now(), profileId],
      );
    }
    return spent;
  }

  async addFreezes(profileId: string, count: number, max: number): Promise<void> {
    if (count <= 0) return;
    const db = await this.conn();
    await db.execute(
      "UPDATE profile SET freezes_owned = MIN($1, freezes_owned + $2), updated_at = $3 WHERE id = $4",
      [max, count, now(), profileId],
    );
  }

  async setDailyGoal(profileId: string, xp: number): Promise<void> {
    const db = await this.conn();
    await db.execute("UPDATE profile SET daily_goal_xp = $1, updated_at = $2 WHERE id = $3", [xp, now(), profileId]);
  }

  async recentHistory(profileId: string, limit: number): Promise<HistoryAttempt[]> {
    const db = await this.conn();
    const rows = await db.select<
      {
        completion_id: string; completed_at: string; template_id: string; skill_id: string; seed: number;
        lean: number; correct: number; first_try: number; ms_taken: number;
      }[]
    >(
      // Newest N, then flipped back to oldest first. rowid keeps answer order within a lesson.
      `SELECT * FROM (
         SELECT a.completion_id, c.completed_at, a.template_id, a.skill_id, a.seed, a.lean,
                a.correct, a.first_try, a.ms_taken, a.rowid AS rid
           FROM question_attempt a JOIN lesson_completion c ON c.id = a.completion_id
          WHERE c.profile_id = $1 AND c.deleted = 0 AND a.deleted = 0
          ORDER BY c.completed_at DESC, a.rowid DESC
          LIMIT $2)
       ORDER BY completed_at, rid`,
      [profileId, limit],
    );
    return rows.map((r) => ({
      completionId: r.completion_id,
      completedAt: r.completed_at,
      templateId: r.template_id,
      skillId: r.skill_id,
      seed: r.seed,
      lean: r.lean,
      correct: !!r.correct,
      firstTry: !!r.first_try,
      msTaken: r.ms_taken,
    }));
  }

  async skillCards(profileId: string): Promise<Record<string, SkillCard>> {
    const db = await this.conn();
    const rows = await db.select<{ skill_id: string; card: string }[]>(
      "SELECT skill_id, card FROM skill_card WHERE profile_id = $1 AND deleted = 0",
      [profileId],
    );
    return Object.fromEntries(rows.map((r) => [r.skill_id, parseCard(r.card)]));
  }

  async saveSkillCards(profileId: string, cards: Record<string, SkillCard>): Promise<void> {
    const db = await this.conn();
    for (const [skillId, card] of Object.entries(cards)) {
      await db.execute(
        `INSERT INTO skill_card (id, profile_id, skill_id, due, card, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (profile_id, skill_id)
         DO UPDATE SET due = excluded.due, card = excluded.card, updated_at = excluded.updated_at, deleted = 0`,
        [uuid(), profileId, skillId, card.due.toISOString(), serializeCard(card), now()],
      );
    }
  }

  async completions(profileId: string): Promise<CompletionSummary[]> {
    const db = await this.conn();
    const rows = await db.select<
      { lesson_id: string; day: string; xp_earned: number; accuracy: number; perfect: number; completed_at: string }[]
    >(
      `SELECT lesson_id, day, xp_earned, accuracy, perfect, completed_at FROM lesson_completion
        WHERE profile_id = $1 AND deleted = 0 ORDER BY completed_at`,
      [profileId],
    );
    return rows.map((r) => ({
      lessonId: r.lesson_id,
      day: r.day,
      xp: r.xp_earned,
      accuracy: r.accuracy,
      perfect: !!r.perfect,
      completedAt: r.completed_at,
    }));
  }

  async leagueWeeks(profileId: string): Promise<LeagueWeek[]> {
    const db = await this.conn();
    const rows = await db.select<{ week: string; tier: number; rank: number; xp: number; outcome: WeekOutcome }[]>(
      "SELECT week, tier, rank, xp, outcome FROM league_week WHERE profile_id = $1 AND deleted = 0 ORDER BY week",
      [profileId],
    );
    return rows;
  }

  async saveLeagueWeeks(profileId: string, weeks: LeagueWeek[]): Promise<void> {
    const db = await this.conn();
    for (const w of weeks) {
      await db.execute(
        `INSERT OR IGNORE INTO league_week (id, profile_id, week, tier, rank, xp, outcome, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [uuid(), profileId, w.week, w.tier, w.rank, w.xp, w.outcome, now()],
      );
    }
  }

  async achievements(profileId: string): Promise<Record<string, string>> {
    const db = await this.conn();
    const rows = await db.select<{ achievement_id: string; unlocked_at: string }[]>(
      "SELECT achievement_id, unlocked_at FROM achievement WHERE profile_id = $1 AND deleted = 0",
      [profileId],
    );
    return Object.fromEntries(rows.map((r) => [r.achievement_id, r.unlocked_at]));
  }

  async unlockAchievements(profileId: string, ids: string[], at: string): Promise<void> {
    const db = await this.conn();
    for (const id of ids) {
      await db.execute(
        `INSERT OR IGNORE INTO achievement (id, profile_id, achievement_id, unlocked_at, updated_at)
         VALUES ($1, $2, $3, $4, $4)`,
        [uuid(), profileId, id, at],
      );
    }
  }
}
