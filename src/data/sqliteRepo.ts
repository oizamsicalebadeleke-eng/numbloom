import Database from "@tauri-apps/plugin-sql";
import { now, uuid, type CompletionInput, type Profile, type Repo } from "./repo";

// Tables are created by migrations registered in src-tauri/src/lib.rs.
const DB_URL = "sqlite:numbloom.db";
const ATTEMPT_COLUMNS = 10;

interface ProfileRow {
  id: string;
  display_name: string;
  created_at: string;
  total_xp: number;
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
        `SELECT p.id, p.display_name, p.created_at,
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
    return { id: r.id, displayName: r.display_name, createdAt: r.created_at, totalXp: r.total_xp };
  }

  async completedLessonIds(profileId: string): Promise<string[]> {
    const db = await this.conn();
    const rows = await db.select<{ lesson_id: string }[]>(
      "SELECT DISTINCT lesson_id FROM lesson_completion WHERE profile_id = $1 AND deleted = 0",
      [profileId],
    );
    return rows.map((r) => r.lesson_id);
  }

  async saveCompletion(profileId: string, { lessonId, score, attempts }: CompletionInput): Promise<void> {
    const db = await this.conn();
    const ts = now();
    const completionId = uuid();
    // Completion first: it's what XP and unlocks depend on. Attempts are analytics detail.
    await db.execute(
      `INSERT INTO lesson_completion
         (id, profile_id, lesson_id, xp_earned, accuracy, duration_ms, perfect, completed_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)`,
      [completionId, profileId, lessonId, score.xp, score.accuracy, Math.round(score.durationMs), score.perfect ? 1 : 0, ts],
    );
    if (attempts.length === 0) return;

    // One multi-row INSERT: $1..$10 for the first row, $11..$20 for the second, and so on.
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
      a.given,
      a.correct ? 1 : 0,
      a.firstTry ? 1 : 0,
      Math.round(a.msTaken),
      ts,
    ]);
    await db.execute(
      `INSERT INTO question_attempt
         (id, completion_id, template_id, skill_id, seed, given_answer, correct, first_try, ms_taken, updated_at)
       VALUES ${rows.join(", ")}`,
      values,
    );
  }
}
