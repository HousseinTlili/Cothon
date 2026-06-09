use crate::db::DbState;
use chrono::Utc;
use rusqlite::params;
use serde::{Deserialize, Serialize};
use tauri::State;
use uuid::Uuid;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Series {
    pub id: String,
    #[serde(rename = "tvmazeId")]
    pub tvmaze_id: Option<i64>,
    pub title: String,
    pub synopsis: Option<String>,
    #[serde(rename = "coverUrl")]
    pub cover_url: Option<String>,
    pub status: String,
    #[serde(rename = "totalEpisodes")]
    pub total_episodes: Option<i32>,
    #[serde(rename = "currentEpisode")]
    pub current_episode: i32,
    #[serde(rename = "currentSeason")]
    pub current_season: i32,
    pub rating: Option<i32>,
    pub genres: Option<String>,
    pub network: Option<String>,
    pub notes: Option<String>,
    #[serde(rename = "createdAt")]
    pub created_at: String,
    #[serde(rename = "updatedAt")]
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SeriesInput {
    #[serde(rename = "tvmazeId")]
    pub tvmaze_id: Option<i64>,
    pub title: String,
    pub synopsis: Option<String>,
    #[serde(rename = "coverUrl")]
    pub cover_url: Option<String>,
    pub status: String,
    #[serde(rename = "totalEpisodes")]
    pub total_episodes: Option<i32>,
    pub genres: Option<String>,
    pub network: Option<String>,
}

#[tauri::command]
pub fn get_series_list(state: State<'_, DbState>) -> Result<Vec<Series>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn
        .prepare(
            "SELECT id, tvmazeId, title, synopsis, coverUrl, status, \
                    totalEpisodes, currentEpisode, currentSeason, rating, genres, \
                    network, notes, createdAt, updatedAt \
             FROM Series ORDER BY title ASC",
        )
        .map_err(|e| e.to_string())?;

    let iter = stmt
        .query_map([], |row| {
            Ok(Series {
                id: row.get(0)?,
                tvmaze_id: row.get(1)?,
                title: row.get(2)?,
                synopsis: row.get(3)?,
                cover_url: row.get(4)?,
                status: row.get(5)?,
                total_episodes: row.get(6)?,
                current_episode: row.get(7)?,
                current_season: row.get(8)?,
                rating: row.get(9)?,
                genres: row.get(10)?,
                network: row.get(11)?,
                notes: row.get(12)?,
                created_at: row.get(13)?,
                updated_at: row.get(14)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut list = Vec::new();
    for s in iter {
        list.push(s.map_err(|e| e.to_string())?);
    }
    Ok(list)
}

#[tauri::command]
pub fn add_series(state: State<'_, DbState>, input: SeriesInput) -> Result<Series, String> {
    let conn = state.conn.lock().unwrap();
    let id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();

    conn.execute(
        "INSERT INTO Series (id, tvmazeId, title, synopsis, coverUrl, status, \
                            totalEpisodes, currentEpisode, currentSeason, genres, \
                            network, createdAt, updatedAt) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 0, 1, ?8, ?9, ?10, ?11)",
        params![
            &id,
            &input.tvmaze_id,
            &input.title,
            &input.synopsis,
            &input.cover_url,
            &input.status,
            &input.total_episodes,
            &input.genres,
            &input.network,
            &now,
            &now,
        ],
    )
    .map_err(|e| e.to_string())?;

    Ok(Series {
        id,
        tvmaze_id: input.tvmaze_id,
        title: input.title,
        synopsis: input.synopsis,
        cover_url: input.cover_url,
        status: input.status,
        total_episodes: input.total_episodes,
        current_episode: 0,
        current_season: 1,
        rating: None,
        genres: input.genres,
        network: input.network,
        notes: None,
        created_at: now.clone(),
        updated_at: now,
    })
}

#[tauri::command]
pub fn update_series_progress(
    state: State<'_, DbState>,
    id: String,
    season: i32,
    episode: i32,
) -> Result<Series, String> {
    let conn = state.conn.lock().unwrap();
    let now = Utc::now().to_rfc3339();

    // Retrieve old progress to log study/life heatmap activities
    let old_episode: i32 = conn
        .query_row(
            "SELECT currentEpisode FROM Series WHERE id = ?1",
            [&id],
            |row| row.get(0),
        )
        .unwrap_or(0);

    conn.execute(
        "UPDATE Series SET currentSeason = ?1, currentEpisode = ?2, updatedAt = ?3 WHERE id = ?4",
        params![season, episode, &now, &id],
    )
    .map_err(|e| e.to_string())?;

    // Log progress diff as points to the StudyActivity table
    let diff = episode - old_episode;
    if diff > 0 {
        let activity_id = Uuid::new_v4().to_string();
        let today = Utc::now().format("%Y-%m-%d").to_string();
        let created_at = Utc::now().to_rfc3339();
        let _ = conn.execute(
            "INSERT INTO StudyActivity (id, date, subjectId, activityType, points, createdAt) \
             VALUES (?1, ?2, NULL, 'series_watched', ?3, ?4)",
            params![activity_id, today, diff, created_at],
        );
    }

    let mut stmt = conn
        .prepare(
            "SELECT id, tvmazeId, title, synopsis, coverUrl, status, \
                    totalEpisodes, currentEpisode, currentSeason, rating, genres, \
                    network, notes, createdAt, updatedAt \
             FROM Series WHERE id = ?1",
        )
        .map_err(|e| e.to_string())?;

    let series = stmt
        .query_row(params![&id], |row| {
            Ok(Series {
                id: row.get(0)?,
                tvmaze_id: row.get(1)?,
                title: row.get(2)?,
                synopsis: row.get(3)?,
                cover_url: row.get(4)?,
                status: row.get(5)?,
                total_episodes: row.get(6)?,
                current_episode: row.get(7)?,
                current_season: row.get(8)?,
                rating: row.get(9)?,
                genres: row.get(10)?,
                network: row.get(11)?,
                notes: row.get(12)?,
                created_at: row.get(13)?,
                updated_at: row.get(14)?,
            })
        })
        .map_err(|e| e.to_string())?;

    Ok(series)
}

#[tauri::command]
pub fn update_series_status(
    state: State<'_, DbState>,
    id: String,
    status: String,
) -> Result<Series, String> {
    let conn = state.conn.lock().unwrap();
    let now = Utc::now().to_rfc3339();

    conn.execute(
        "UPDATE Series SET status = ?1, updatedAt = ?2 WHERE id = ?3",
        params![&status, &now, &id],
    )
    .map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare(
            "SELECT id, tvmazeId, title, synopsis, coverUrl, status, \
                    totalEpisodes, currentEpisode, currentSeason, rating, genres, \
                    network, notes, createdAt, updatedAt \
             FROM Series WHERE id = ?1",
        )
        .map_err(|e| e.to_string())?;

    let series = stmt
        .query_row(params![&id], |row| {
            Ok(Series {
                id: row.get(0)?,
                tvmaze_id: row.get(1)?,
                title: row.get(2)?,
                synopsis: row.get(3)?,
                cover_url: row.get(4)?,
                status: row.get(5)?,
                total_episodes: row.get(6)?,
                current_episode: row.get(7)?,
                current_season: row.get(8)?,
                rating: row.get(9)?,
                genres: row.get(10)?,
                network: row.get(11)?,
                notes: row.get(12)?,
                created_at: row.get(13)?,
                updated_at: row.get(14)?,
            })
        })
        .map_err(|e| e.to_string())?;

    Ok(series)
}

#[tauri::command]
pub fn delete_series(state: State<'_, DbState>, id: String) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    conn.execute("DELETE FROM Series WHERE id = ?1", params![&id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn update_series_notes_rating(
    state: State<'_, DbState>,
    id: String,
    notes: Option<String>,
    rating: Option<i32>,
) -> Result<Series, String> {
    let conn = state.conn.lock().unwrap();
    let now = Utc::now().to_rfc3339();

    conn.execute(
        "UPDATE Series SET notes = ?1, rating = ?2, updatedAt = ?3 WHERE id = ?4",
        params![&notes, &rating, &now, &id],
    )
    .map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare(
            "SELECT id, tvmazeId, title, synopsis, coverUrl, status, \
                    totalEpisodes, currentEpisode, currentSeason, rating, genres, \
                    network, notes, createdAt, updatedAt \
             FROM Series WHERE id = ?1",
        )
        .map_err(|e| e.to_string())?;

    let series = stmt
        .query_row(params![&id], |row| {
            Ok(Series {
                id: row.get(0)?,
                tvmaze_id: row.get(1)?,
                title: row.get(2)?,
                synopsis: row.get(3)?,
                cover_url: row.get(4)?,
                status: row.get(5)?,
                total_episodes: row.get(6)?,
                current_episode: row.get(7)?,
                current_season: row.get(8)?,
                rating: row.get(9)?,
                genres: row.get(10)?,
                network: row.get(11)?,
                notes: row.get(12)?,
                created_at: row.get(13)?,
                updated_at: row.get(14)?,
            })
        })
        .map_err(|e| e.to_string())?;

    Ok(series)
}
