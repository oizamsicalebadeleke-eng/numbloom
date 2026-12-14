# Numbloom 🌱

Bite-sized math practice for the desktop. Lessons are short, the path winds, and Pip the sprout cheers you on. **Hearts are unlimited**: a mistake shows a quick "why", and the question comes back later in the lesson.

## Run it

You need Node 20+ and Rust (stable). On Linux you also need the WebKit libraries:

```bash
# Linux only (Debian/Ubuntu)
sudo apt install libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev build-essential libssl-dev
```

```bash
npm install
npm run tauri dev      # desktop app (SQLite progress, hot reload)
npm run dev            # browser only at http://localhost:1420 (progress in localStorage)
```

| Command | What it does |
|---|---|
| `npm test` | Unit tests for the engine (generator, grader, runner, XP) and a fuzz test of every content template |
| `npm run e2e` | Playwright plays real lessons in the browser build |
| `npm run tauri build` | Builds the installer for your OS |

Keyboard: **1–4** pick a choice · type numbers directly · **Enter** checks and continues · **Esc** leaves the lesson.

## Layout

```
src/engine/      Pure TS game and learning logic (no React, no Tauri). Everything testable lives here.
src/questions/   One component per question type, all using QuestionViewProps
src/screens/     Path, Lesson, Summary
src/stores/      Zustand: app (screen), profile (XP/progress), session (live lesson)
src/data/        Repo interface → SqliteRepo (desktop) / LocalRepo (browser)
content/units/   Lesson content as YAML: add a file and it appears in the app
src-tauri/       Rust shell, SQLite migrations, app icons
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

Run `npm test` after editing. It generates 300 questions from every template and fails on broken content.
