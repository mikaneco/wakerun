use tauri_plugin_sql::{Migration, MigrationKind};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let migrations = vec![
        Migration {
            version: 1,
            description: "initial schema",
            sql: include_str!("../migrations/001_init.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "seed categories",
            sql: include_str!("../migrations/002_seed_categories.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 3,
            description: "add transactions.to_account_id",
            sql: include_str!("../migrations/003_transactions_to_account.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 4,
            description: "add settings profile fields",
            sql: include_str!("../migrations/004_add_profile_fields.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 5,
            description: "add recurring rules and invoices",
            sql: include_str!("../migrations/005_recurring_and_invoices.sql"),
            kind: MigrationKind::Up,
        },
    ];

    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:wakerun.db", migrations)
                .build(),
        )
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_fs::init())
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
