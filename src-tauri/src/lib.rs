use tauri_plugin_sql::{Migration, MigrationKind};

/// Schema migrations. Append new ones; never edit one that has shipped.
fn migrations() -> Vec<Migration> {
    vec![
        Migration {
            version: 1,
            description: "init: profile, lesson_completion, question_attempt",
            sql: include_str!("../migrations/001_init.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "streaks and goals: daily goal, freezes, completion day",
            sql: include_str!("../migrations/002_streaks_goals.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 3,
            description: "practice: skill cards, attempt lean",
            sql: include_str!("../migrations/003_practice.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 4,
            description: "leagues and achievements",
            sql: include_str!("../migrations/004_leagues_achievements.sql"),
            kind: MigrationKind::Up,
        },
    ]
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:numbloom.db", migrations())
                .build(),
        )
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            // Self-update from GitHub releases (signed; see README "Releases").
            #[cfg(desktop)]
            app.handle().plugin(tauri_plugin_updater::Builder::new().build())?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Numbloom");
}
