-- Slice 3: daily goal, streak freezes, and the learner's local day on each completion.
ALTER TABLE profile ADD COLUMN daily_goal_xp INTEGER NOT NULL DEFAULT 20;
ALTER TABLE profile ADD COLUMN freezes_owned INTEGER NOT NULL DEFAULT 0;

-- Local day (YYYY-MM-DD, rolling over at 3am) the lesson counts towards. Older rows fall back
-- to their UTC date, which can be off by one for lessons near midnight: acceptable for history.
ALTER TABLE lesson_completion ADD COLUMN day TEXT;
UPDATE lesson_completion SET day = substr(completed_at, 1, 10) WHERE day IS NULL;
CREATE INDEX idx_completion_day ON lesson_completion(profile_id, day);

-- One row per day a freeze covered. UNIQUE makes using a freeze idempotent.
CREATE TABLE streak_freeze (
  id         TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profile(id),
  day        TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0,
  UNIQUE (profile_id, day)
);
