use crate::db::DbState;
use serde::Serialize;
use tauri::State;

#[derive(Serialize)]
pub struct DashboardStats {
    pub active_projects: i64,
    pub upcoming_exams: i64,
    pub active_manga: i64,
    pub today_events: i64,
}

#[tauri::command]
pub async fn get_dashboard_stats(db: State<'_, DbState>) -> Result<DashboardStats, String> {
    let conn = db.conn.lock().unwrap();

    // Active Projects (status != ARCHIVED)
    let active_projects: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM Project WHERE status != 'ARCHIVED'",
            [],
            |row: &rusqlite::Row| row.get(0),
        )
        .unwrap_or(0);

    // Upcoming Exams (date >= today, within next 7 days, or just date >= today)
    // For simplicity, let's just get exams where date >= now()
    let upcoming_exams: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM Exam WHERE date >= datetime('now')",
            [],
            |row: &rusqlite::Row| row.get(0),
        )
        .unwrap_or(0);

    // Active Manga (status == READING)
    let active_manga: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM Manga WHERE status = 'READING'",
            [],
            |row: &rusqlite::Row| row.get(0),
        )
        .unwrap_or(0);

    // Today's Calendar Events (startDate today)
    let today_events: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM CalendarEvent WHERE date(startDate / 1000, 'unixepoch') = date('now')",
            [],
            |row: &rusqlite::Row| row.get(0),
        )
        .unwrap_or(0);

    Ok(DashboardStats {
        active_projects,
        upcoming_exams,
        active_manga,
        today_events,
    })
}
