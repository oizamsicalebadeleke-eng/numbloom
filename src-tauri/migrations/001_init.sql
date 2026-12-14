-- Every row: UUID id + updated_at + deleted flag, so cloud sync can be added without re-keying.
CREATE TABLE profile (
  id           TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  deleted      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE lesson_completion (
  id           TEXT PRIMARY KEY,
  profile_id   TEXT NOT NULL REFERENCES profile(id),
  lesson_id    TEXT NOT NULL,
  xp_earned    INTEGER NOT NULL,
  accuracy     REAL NOT NULL,
  duration_ms  INTEGER NOT NULL,
  perfect      INTEGER NOT NULL,
  completed_at TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  deleted      INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_completion_profile ON lesson_completion(profile_id, lesson_id);

CREATE TABLE question_attempt (
  id            TEXT PRIMARY KEY,
  completion_id TEXT NOT NULL REFERENCES lesson_completion(id),
  template_id   TEXT NOT NULL,
  skill_id      TEXT NOT NULL,
  seed          INTEGER NOT NULL,
  given_answer  TEXT NOT NULL,
  correct       INTEGER NOT NULL,
  first_try     INTEGER NOT NULL,
  ms_taken      INTEGER NOT NULL,
  updated_at    TEXT NOT NULL,
  deleted       INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_attempt_completion ON question_attempt(completion_id);
