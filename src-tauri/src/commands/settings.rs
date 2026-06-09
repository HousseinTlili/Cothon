use crate::db::DbState;
use rusqlite::params;
use tauri::State;

#[tauri::command]
pub async fn get_user_preference(
    db: State<'_, DbState>,
    key: String,
) -> Result<Option<String>, String> {
    let conn = db.conn.lock().unwrap();
    let result: Result<String, _> = conn.query_row(
        "SELECT value FROM UserPreference WHERE key = ?",
        params![key],
        |row: &rusqlite::Row| row.get(0),
    );

    match result {
        Ok(value) => Ok(Some(value)),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
        Err(e) => Err(format!("Failed to get preference: {}", e)),
    }
}

#[tauri::command]
pub async fn set_user_preference(
    db: State<'_, DbState>,
    key: String,
    value: String,
) -> Result<(), String> {
    let conn = db.conn.lock().unwrap();
    conn.execute(
        "INSERT INTO UserPreference (id, key, value, createdAt, updatedAt)
         VALUES (lower(hex(randomblob(16))), ?1, ?2, datetime('now'), datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = ?2, updatedAt = datetime('now')",
        params![key, value],
    )
    .map_err(|e| format!("Failed to set preference: {}", e))?;

    Ok(())
}
