# Math Learning App: One-Page Plan

## 1. Architecture

```
┌──────────────────── Tauri 2 shell (Rust) ────────────────────┐
│  tauri-plugin-sql (SQLite) · tauri-plugin-updater · window    │
└──────────────────────────────▲────────────────────────────────┘
                               │ SQL via plugin
┌──────────────────────────────┴──── React + TS (Vite) ─────────┐
│ screens/    Path · Lesson · Summary · Review · League · Profile│
│ questions/  8 components, all implement QuestionView<T>        │
│ stores/     Zustand: session (live lesson) · profile · settings│
├────────────────────────────────────────────────────────────────┤
│ engine/     PURE TS, no React/Tauri imports, fully unit-tested │
│   rng · generator · grader · lessonRunner · xp · streak ·      │
│   srs (ts-fsrs) · adaptive                                     │
├────────────────────────────────────────────────────────────────┤
│ data/       Repo interface → SqliteRepo   (later: SyncRepo)    │
│ content/    units/*.yaml → validated with zod at build time    │
└────────────────────────────────────────────────────────────────┘
```

**Key decision:** all game and learning logic lives in `engine/` as plain functions.
That makes it fast to test, keeps it independent of the UI, and lets a future mobile app (React Native) reuse it unchanged.

## 2. Folder structure

```
app/
  src-tauri/                 Rust shell, migrations/, tauri.conf.json
  src/
    engine/                  rng.ts generator.ts grader.ts lessonRunner.ts
                             xp.ts streak.ts srs.ts adaptive.ts  (+ *.test.ts)
    questions/               MultipleChoice.tsx NumericInput.tsx FillBlank.tsx
                             DragOrder.tsx NumberLine.tsx FractionShade.tsx
                             MatchPairs.tsx TrueFalseSpeed.tsx  types.ts
    screens/  components/  stores/  data/  audio/  styles/
  content/
    units/01-arithmetic.yaml ...   templates/*.yaml   schema.ts (zod)
  e2e/                       Playwright specs
```

## 3. Data model (SQLite)

Every row has a UUID `id`, `updated_at` and `deleted` flag, so cloud sync can be added later without migrating keys.

| Table | Key columns |
|---|---|
| `profile` | id, display_name, created_at (total XP is computed from `lesson_completion`, never stored; streak and goal columns arrive in Slice 3) |
| `skill_progress` | profile_id, skill_id, lessons_done, crowned (bool), test_out_passed |
| `lesson_completion` | id, profile_id, lesson_id, xp_earned, accuracy, duration_ms, perfect, completed_at |
| `question_attempt` | id, completion_id, template_id, seed, given_answer, correct, first_try, ms_taken |
| `srs_card` | profile_id, skill_id, fsrs_state (JSON), due_at, lapses |
| `daily_log` | profile_id, day (YYYY-MM-DD local), xp, freeze_used |
| `league_week` | profile_id, week_start, tier, bots_json, user_xp |
| `achievement` | profile_id, achievement_id, unlocked_at |

Content (units, skills, lessons and templates) is static YAML bundled with the app, so it is **not** stored in the DB. The DB only stores IDs that point to it.

## 4. Question-template schema

```yaml
id: add-missing-addend
type: fill_blank              # one of the 8 question types
skill: add-within-20
difficulty: 2                 # 1–5, used by adaptive engine
params:
  a: { int: [1, 10] }
  b: { int: [1, 10] }
constraints: ["a + b <= 20"]
derive:
  sum: "a + b"
prompt: "{a} + __ = {sum}"
answer: "{b}"
accept: numeric               # numeric (0.5 = 1/2 = .5) | exact | set | order
distractors: ["{b}+1", "{b}-1", "{sum}"]   # for multiple choice variants
explain: "{sum} − {a} = {b}, so the missing number is {b}."
```

The generator works like this: it takes a seeded RNG (mulberry32), samples the params, rejects any sample that breaks the constraints (up to 50 tries), evaluates the derived values with a small built-in evaluator in `engine/expr.ts` (never `eval`; `expr-eval` was dropped because of its 2025 code-injection CVE), and fills in the text.
Fractions are handled by `fraction.js` so equivalent answers are graded correct.

## 5. Decisions and pushback

- **Unlimited hearts invites guess-spamming.** The fix is that XP is earned only for answers that are right on the first try. Requeued questions give no XP, and the perfect bonus requires zero misses. Hearts stay unlimited, but mistakes still cost something.
- **FSRS over SM-2**, using the `ts-fsrs` library. It schedules reviews more accurately and is just as easy to use.
- **The speed round must have a "no timer" setting** for accessibility. Timed math is a known anxiety trigger.
- **Bot leagues** are fine for the MVP, but the bots are labelled clearly and given believable XP curves. Real leagues come with sync.
- **Libraries:** `@dnd-kit` for drag and drop, `howler` for audio, original sound effects made with jsfxr, and `canvas-confetti`.
- **Streak day** is based on the user's local midnight, with a 3am grace period for night owls.

## 6. Name and mascot concepts

1. **Numbloom**, with mascot **Pip** (recommended). Pip is a sprout whose leaves grow as the streak grows. If the learner misses a day, Pip droops but never dies, which keeps the tone kind.
   Palette: deep teal `#0F766E`, sunflower `#FACC15`, coral `#FB7185`, cream `#FFF8E7`.
2. **Pango Math**, with mascot **Pango**, a pangolin whose scales are number tiles. It curls into a "0" when thinking.
   Palette: navy `#1E3A8A`, tangerine `#F97316`, sand `#FDE68A`.
3. **Quanta**, with mascot **Q**, a small comet that glows brighter as you answer correctly. Each unit is a planet.
   Palette: indigo `#4338CA`, violet `#8B5CF6`, amber `#F59E0B`, starlight `#F8FAFC`.

Run a trademark and domain check on the chosen name before any public release.
