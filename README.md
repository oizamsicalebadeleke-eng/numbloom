# Numbloom 🌱

Bite-sized math practice for the desktop. Lessons are short, the path winds, and Pip the sprout cheers you on. **Hearts are unlimited**: a mistake shows a quick "why", and the question comes back later in the lesson.

## Run it

You need **Node 20+** and **Rust** (stable), plus a few OS-specific bits.

**Windows (PowerShell):**

1. Install Node 20+ from nodejs.org (the LTS installer).
2. Install Rust with `rustup` from rustup.rs. When it asks, let it install the **Visual Studio C++ Build Tools** (the "Desktop development with C++" workload); Rust needs them on Windows.
3. WebView2 is already on Windows 10 and 11, so there's nothing to do there.
4. Then, in PowerShell, one command per line:

```powershell
git clone https://github.com/oizamsicalebadeleke-eng/numbloom
cd numbloom
npm install
npm run tauri dev
```

The first `tauri dev` compiles the Rust side and takes a few minutes; after that it starts in seconds.
If PowerShell refuses to run `npm` with an "execution policy" error, run
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once and try again.
Windows PowerShell 5.1 (the built-in blue one) doesn't understand `&&`: run commands one at a time,
or use PowerShell 7 (`winget install Microsoft.PowerShell`), where `&&` works.

**macOS:** `xcode-select --install`, then the same four commands in Terminal.

**Linux (Debian/Ubuntu):**

```bash
sudo apt install libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev build-essential libssl-dev
```

then the same commands. Other useful ones:

```bash
npm run dev            # browser only at http://localhost:1420 (progress in localStorage)
npm test               # unit tests
npm run e2e            # browser tests (first time: npx playwright install chromium)
```

| Command | What it does |
|---|---|
| `npm test` | Unit tests for the engine (generator, grader, runner, XP, streaks, review scheduling, mistakes, adaptive difficulty) and a fuzz test of every content template |
| `npm run e2e` | Playwright plays real lessons in the browser build, and time-travels with a fake clock to test streaks and freezes |
| `npm run tauri build` | Builds the installer for your OS |

Keyboard: **Enter** checks and continues · **Esc** leaves the lesson · each question type has its own keys (shown at the bottom of the screen).

## Streaks, goals and freezes

- **Day boundary:** a "day" runs from 3am to 3am local time, so a late-night lesson counts for the evening it belongs to.
- **Streak:** any completed lesson waters today's sprout. Your streak counts consecutive watered days. It stays alive until today ends, and Pip warns you when it's at risk.
- **Daily goal:** pick 10, 20, 30 or 50 XP a day. It's a target, not a gate, and it resets each day.
- **Streak freezes:** you earn one for every 7 streak days, and you can hold up to 2. When you open the app after missing days, freezes are spent automatically, but only if you have enough to cover the whole gap. Otherwise your freezes are kept and the streak restarts.

The rules are in `src/engine/streak.ts`, with tests that also run under other time zones (`TZ=Australia/Sydney npm test`).

## Review, mistakes and adaptive difficulty

- **Spaced review (FSRS, via `ts-fsrs`):** each *skill* has a review schedule. Questions are generated fresh every time, so remembering a single question means little. Every lesson that touches a skill counts as a review, rated by first-try accuracy and speed (Again under 60%, Hard under 85%, Easy for a fast, flawless lesson, Good otherwise). Intervals are whole days, capped at 180. When a skill is due, it shows a "needs water" badge on the path and the **Review** card offers a 10-question lesson over the most overdue skills (up to 3).
- **Fix mistakes:** any question answered wrong, even if a retry got it right, goes on the list. Questions are reproducible from template + seed + lean, so the review shows the *exact* question again. It's fixed once a later lesson gets it right first time.
- **Adaptive difficulty:** each skill gets a *lean* from -1 to 1, based on your last 20 first-try answers on it (6 needed before it kicks in). It aims for about 80% first-try accuracy. The lean skews how numbers are drawn (in every template, bigger params mean harder numbers) and which templates fill a lesson. The lesson card tells you when Pip has eased off or turned it up.

Engine code: `src/engine/srs.ts`, `history.ts`, `adaptive.ts`, `practice.ts`. `src/lessonPlans.ts` turns a lesson id (`review`, `mistakes` or a path lesson) into questions for this learner.

## Leagues, achievements, checkpoints

- **Leagues:** six tiers (Seed → Sprout → Bud → Bloom → Blossom → Grove). Weeks run Monday to Monday, changing over at 3am. You join a week by earning XP in it. Your 19 rivals are bots generated from your profile, the week and the tier, and their XP is a pure function of the clock, so no server and nothing stored. At the week's end the top 5 move up and the bottom 5 move down. Bots are tuned so a lesson a day usually lifts you out of Seed League, and the top tiers need real effort (`src/engine/league.test.ts` pins this down).
- **Achievements:** 16 milestones, each a threshold on a stat (lessons, perfect lessons, longest streak, XP, speed rounds, reviews, mistakes fixed, units, checkpoints, promotions, league wins), with progress shown on the achievements screen.
- **Unit checkpoints:** the 🏆 at the end of each unit is a 15-question test across the whole unit. Score 80% first time to pass. Take it after the unit for the trophy, or before finishing it to **test out**: every lesson in the unit is ticked off and the next unit opens.
- **Pip and sound:** three first-try answers in a row and Pip starts counting the combo. Sounds are synthesised with Web Audio (no audio files) and can be switched off. Confetti respects the system's reduced-motion setting.

## Releases and updates

Releases are built by GitHub Actions (`.github/workflows/release.yml`) for Windows (`.exe`/`.msi`), macOS (`.dmg`, Apple silicon and Intel) and Linux (`.AppImage`/`.deb`/`.rpm`). Installed copies update themselves: a few seconds after start, Numbloom checks the latest release. If there's a newer version, a banner on the path offers **Update and restart**. Nothing downloads until you click, and it never interrupts a lesson. Settings also has **Check for updates**.

**One-time setup:** in the GitHub repo, go to **Settings → Secrets and variables → Actions → New repository secret** and add:

- `TAURI_SIGNING_PRIVATE_KEY`: the whole contents of the updater private key file.

Every update is signed with that key, and the app (which carries the matching public key in `src-tauri/tauri.conf.json`) refuses any update that isn't. **Keep a backup of the private key** (a password manager is ideal). If it's lost, installed copies can't auto-update any more: you'd make a new key, and everyone would reinstall once by hand. Never commit it; `.secrets/` is git-ignored for that reason.

**To release a new version:**

```bash
npm run version:set -- 0.2.0      # updates package.json, tauri.conf.json and Cargo.toml together
git commit -am "Release 0.2.0"
git tag v0.2.0
git push origin main --tags
```

The workflow checks the tag matches the app version, builds every platform (about 15–20 minutes), and publishes the release only if every build succeeded.

**Code signing (later):** the installers aren't code-signed yet, so Windows SmartScreen and macOS Gatekeeper show an "unknown developer" warning the first time. The release notes tell people how to get past it. To remove the warning, add an Apple Developer ID and/or a Windows code-signing certificate as secrets and pass them to `tauri-action` (see the Tauri "Code signing" guides). The macOS build is ad-hoc signed (`signingIdentity: "-"`) so it runs on Apple silicon in the meantime.

**CI:** `.github/workflows/ci.yml` runs the typecheck, unit tests, browser tests and a desktop compile on every push and pull request.

## Layout

```
src/engine/      Pure TS game and learning logic (no React, no Tauri). Everything testable lives here.
src/questions/   One component per question type, all using QuestionViewProps
src/screens/     Path, Lesson, Summary
src/stores/      Zustand: app (screen), profile (XP/progress), session (live lesson)
src/data/        Repo interface → SqliteRepo (desktop) / LocalRepo (browser)
content/units/   Lesson content as YAML: add a file and it appears in the app
src-tauri/       Rust shell, SQLite migrations, app icons, bundle and updater config
scripts/         set-version.mjs keeps the version in step across package.json, tauri.conf.json, Cargo.toml
.github/         CI and release workflows
```

## Adding content

Each unit is one YAML file in `content/units/`. A template looks like this:

```yaml
- id: add10-num
  type: numeric                     # numeric | multiple_choice
  skill: add-10
  difficulty: 1
  params: { a: { int: [1, 9] }, b: { int: [1, 9] } }
  constraints: ["a + b <= 10"]
  prompt: "{a} + {b} = ?"
  answer: "a + b"
  explain: "Start with {max(a, b)} and count on {min(a, b)}: {a + b}."
```

Question types (`type:`) and their extra fields:

| type | What the learner does | Extra fields |
|---|---|---|
| `multiple_choice` | Picks one of 4 (keys 1–4) | `answer`, `distractors`, `answerFormat` |
| `numeric` | Types a number (0.5 = 1/2 = .5, mixed numbers OK) | `answer`, `answerFormat` |
| `fill_blank` | Types into the box where `__` is in the prompt | `answer` |
| `drag_order` | Drags cards into order (or ▲▼, or Space + arrows) | `items`, `order: asc/desc/given`, `itemFormat` |
| `number_line` | Places a marker (click, drag, or ← →) | `min`, `max`, `step`, `answer`, `labelFormat` |
| `fraction_shade` | Shades parts of a bar or pie (keys 1–9) | `shape: bar/pie`, `parts`, `answer` |
| `match_pairs` | Joins left cards to right cards (1–4, then A–D) | `left`, `right`, `pairCount`, `rightFormat` |
| `true_false` | True or false (T / F) | `answer` (an expression) |

Placeholders can show fractions: `{n/d|frac}` prints `3/4`. A lesson with `timeLimitSec` is a speed round; learners can switch timers off.

Run `npm test` after editing. It generates 300 questions from every template and fails on broken content.
