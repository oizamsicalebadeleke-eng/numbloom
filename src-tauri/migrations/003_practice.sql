-- Slice 4: spaced review per skill, mistakes review, adaptive difficulty.

-- The lean a question was drawn at, so a missed question can be regenerated exactly.
ALTER TABLE question_attempt ADD COLUMN lean REAL NOT NULL DEFAULT 0;

-- History is read newest-first per profile.
CREATE INDEX idx_completion_time ON lesson_completion(profile_id, completed_at);

-- One FSRS card per skill. `card` is the scheduler's JSON; `due` is copied out for queries.
CREATE TABLE skill_card (
  id         TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profile(id),
  skill_id   TEXT NOT NULL,
  due        TEXT NOT NULL,
  card       TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0,
  UNIQUE (profile_id, skill_id)
);
