use crate::db::DbState;
use chrono::Utc;
use rusqlite::params;
use serde::{Deserialize, Serialize};
use tauri::State;
use uuid::Uuid;

#[derive(Debug, Serialize, Deserialize)]
pub struct FocusSession {
    pub id: String,
    #[serde(rename = "subjectId")]
    pub subject_id: String,
    pub duration: i32,
    #[serde(rename = "startedAt")]
    pub started_at: String,
    #[serde(rename = "completedAt")]
    pub completed_at: Option<String>,
    pub status: String,
}

/// Starts a new focus session and returns its ID.
#[tauri::command]
pub fn start_focus_session(
    state: State<'_, DbState>,
    subject_id: String,
    duration: i32,
) -> Result<String, String> {
    let conn = state.conn.lock().unwrap();
    let id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();

    conn.execute(
        "INSERT INTO FocusSession (id, subjectId, duration, startedAt, status)
         VALUES (?1, ?2, ?3, ?4, 'active')",
        params![id, subject_id, duration, now],
    )
    .map_err(|e| e.to_string())?;

    Ok(id)
}

/// Finishes a focus session (completed or cancelled).
/// If completed, automatically awards 2 points to the daily heatmap.
#[tauri::command]
pub fn finish_focus_session(
    state: State<'_, DbState>,
    id: String,
    status: String,
) -> Result<(), String> {
    let mut conn = state.conn.lock().unwrap();
    let now = Utc::now().to_rfc3339();

    let tx = conn.transaction().map_err(|e| e.to_string())?;

    // Update the focus session
    tx.execute(
        "UPDATE FocusSession SET status = ?1, completedAt = ?2 WHERE id = ?3",
        params![status, now, id],
    )
    .map_err(|e| e.to_string())?;

    // If it was fully completed, award study activity points
    if status == "completed" {
        // Fetch the subjectId for the logging
        let subject_id: String = tx
            .query_row(
                "SELECT subjectId FROM FocusSession WHERE id = ?1",
                params![id],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;

        let act_id = Uuid::new_v4().to_string();
        let act_date = Utc::now().format("%Y-%m-%d").to_string();

        tx.execute(
            "INSERT INTO StudyActivity (id, date, subjectId, activityType, points, createdAt)
             VALUES (?1, ?2, ?3, 'focus_session', 2, ?4)",
            params![act_id, act_date, subject_id, now],
        )
        .map_err(|e| e.to_string())?;
    }

    tx.commit().map_err(|e| e.to_string())?;
    Ok(())
}

/// Returns history of focus sessions
#[tauri::command]
pub fn get_focus_history(state: State<'_, DbState>) -> Result<Vec<FocusSession>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn
        .prepare(
            "SELECT id, subjectId, duration, startedAt, completedAt, status
             FROM FocusSession ORDER BY startedAt DESC",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            Ok(FocusSession {
                id: row.get(0)?,
                subject_id: row.get(1)?,
                duration: row.get(2)?,
                started_at: row.get(3)?,
                completed_at: row.get(4)?,
                status: row.get(5)?,
            })
        })
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .collect();

    Ok(rows)
}
