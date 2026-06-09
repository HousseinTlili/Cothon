use crate::db::DbState;
use chrono::{Duration, NaiveDate, Utc};
use rusqlite::params;
use serde::{Deserialize, Serialize};
use tauri::State;
use uuid::Uuid;

// ── Types ────────────────────────────────────────────────────────────────────

#[derive(Debug, Serialize, Deserialize)]
pub struct HeatmapDay {
    pub date: String,
    pub points: i32,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ActivityDetail {
    pub id: String,
    pub date: String,
    #[serde(rename = "subjectId")]
    pub subject_id: Option<String>,
    #[serde(rename = "activityType")]
    pub activity_type: String,
    pub points: i32,
    #[serde(rename = "createdAt")]
    pub created_at: String,
}

// ── Commands ─────────────────────────────────────────────────────────────────

/// Insert a single study activity row.
#[tauri::command]
pub fn log_study_activity(
    state: State<'_, DbState>,
    subject_id: Option<String>,
    activity_type: String,
    points: i32,
) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    let id = Uuid::new_v4().to_string();
    let now = Utc::now();
    let date = now.format("%Y-%m-%d").to_string();
    let created_at = now.to_rfc3339();

    conn.execute(
        "INSERT INTO StudyActivity (id, date, subjectId, activityType, points, createdAt)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![id, date, subject_id, activity_type, points, created_at],
    )
    .map_err(|e| e.to_string())?;

    Ok(())
}

/// Return per-day aggregated points for the last 90 days.
/// Days with no activity are filled with 0 automatically.
#[tauri::command]
pub fn get_heatmap_data(state: State<'_, DbState>) -> Result<Vec<HeatmapDay>, String> {
    let conn = state.conn.lock().unwrap();

    // Fetch aggregated points from the DB for the last 90 days
    let mut stmt = conn
        .prepare(
            "SELECT date, SUM(points) as total
             FROM StudyActivity
             WHERE date >= date('now', '-90 days')
             GROUP BY date
             ORDER BY date ASC",
        )
        .map_err(|e| e.to_string())?;

    let db_rows: std::collections::HashMap<String, i32> = stmt
        .query_map([], |row| {
            let d: String = row.get(0)?;
            let p: i32 = row.get(1)?;
            Ok((d, p))
        })
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .collect();

    // Build the full 90-day array, filling missing days with 0
    let today = Utc::now().date_naive();
    let start = today - Duration::days(89);

    let mut result = Vec::with_capacity(90);
    let mut current = start;
    while current <= today {
        let date_str = current.format("%Y-%m-%d").to_string();
        let points = *db_rows.get(&date_str).unwrap_or(&0);
        result.push(HeatmapDay {
            date: date_str,
            points,
        });
        current = current.succ_opt().unwrap_or(current);
    }

    Ok(result)
}

/// Return all individual activity rows for a specific date (for tooltip detail).
#[tauri::command]
pub fn get_activity_detail(
    state: State<'_, DbState>,
    date: String,
) -> Result<Vec<ActivityDetail>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn
        .prepare(
            "SELECT id, date, subjectId, activityType, points, createdAt
             FROM StudyActivity WHERE date = ?1
             ORDER BY createdAt ASC",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map(params![date], |row| {
            Ok(ActivityDetail {
                id: row.get(0)?,
                date: row.get(1)?,
                subject_id: row.get(2)?,
                activity_type: row.get(3)?,
                points: row.get(4)?,
                created_at: row.get(5)?,
            })
        })
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .collect();

    Ok(rows)
}
