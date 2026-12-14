-- Slice 5: weekly league results and achievements.

-- One row per league week the learner played, written when the week is over.
CREATE TABLE league_week (
  id         TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profile(id),
  week       TEXT NOT NULL,          -- Monday's day key
  tier       INTEGER NOT NULL,       -- league the week was played in
  rank       INTEGER NOT NULL,
  xp         INTEGER NOT NULL,
  outcome    TEXT NOT NULL,          -- promoted | stayed | demoted
  updated_at TEXT NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0,
  UNIQUE (profile_id, week)
);

CREATE TABLE achievement (
  id             TEXT PRIMARY KEY,
  profile_id     TEXT NOT NULL REFERENCES profile(id),
  achievement_id TEXT NOT NULL,
  unlocked_at    TEXT NOT NULL,
  updated_at     TEXT NOT NULL,
  deleted        INTEGER NOT NULL DEFAULT 0,
  UNIQUE (profile_id, achievement_id)
);
