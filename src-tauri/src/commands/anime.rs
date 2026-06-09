use crate::db::DbState;
use chrono::Utc;
use rusqlite::params;
use serde::{Deserialize, Serialize};
use tauri::State;
use uuid::Uuid;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Anime {
    pub id: String,
    #[serde(rename = "malId")]
    pub mal_id: Option<i64>,
    pub title: String,
    #[serde(rename = "titleJapanese")]
    pub title_japanese: Option<String>,
    pub synopsis: Option<String>,
    #[serde(rename = "coverUrl")]
    pub cover_url: Option<String>,
    pub status: String,
    #[serde(rename = "totalEpisodes")]
    pub total_episodes: Option<i32>,
    #[serde(rename = "currentEpisode")]
    pub current_episode: i32,
    pub rating: Option<i32>,
    pub genres: Option<String>,
    #[serde(rename = "publishStatus")]
    pub publish_status: Option<String>,
    #[serde(rename = "dropDay")]
    pub drop_day: Option<String>,
    pub notes: Option<String>,
    #[serde(rename = "createdAt")]
    pub created_at: String,
    #[serde(rename = "updatedAt")]
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct AnimeInput {
    #[serde(rename = "malId")]
    pub mal_id: Option<i64>,
    pub title: String,
    #[serde(rename = "titleJapanese")]
    pub title_japanese: Option<String>,
    pub synopsis: Option<String>,
    #[serde(rename = "coverUrl")]
    pub cover_url: Option<String>,
    pub status: String,
    #[serde(rename = "totalEpisodes")]
    pub total_episodes: Option<i32>,
    pub genres: Option<String>,
    #[serde(rename = "publishStatus")]
    pub publish_status: Option<String>,
    #[serde(rename = "dropDay")]
    pub drop_day: Option<String>,
}

#[tauri::command]
pub fn get_anime_list(state: State<'_, DbState>) -> Result<Vec<Anime>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn
        .prepare(
            "SELECT id, malId, title, titleJapanese, synopsis, coverUrl, status, \
                    totalEpisodes, currentEpisode, rating, genres, publishStatus, \
                    dropDay, notes, createdAt, updatedAt \
             FROM Anime ORDER BY title ASC",
        )
        .map_err(|e| e.to_string())?;

    let iter = stmt
        .query_map([], |row| {
            Ok(Anime {
                id: row.get(0)?,
                mal_id: row.get(1)?,
                title: row.get(2)?,
                title_japanese: row.get(3)?,
                synopsis: row.get(4)?,
                cover_url: row.get(5)?,
                status: row.get(6)?,
                total_episodes: row.get(7)?,
                current_episode: row.get(8)?,
                rating: row.get(9)?,
                genres: row.get(10)?,
                publish_status: row.get(11)?,
                drop_day: row.get(12)?,
                notes: row.get(13)?,
                created_at: row.get(14)?,
                updated_at: row.get(15)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut list = Vec::new();
    for a in iter {
        list.push(a.map_err(|e| e.to_string())?);
    }
    Ok(list)
}

#[tauri::command]
pub fn add_anime(state: State<'_, DbState>, input: AnimeInput) -> Result<Anime, String> {
    let conn = state.conn.lock().unwrap();
    let id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();

    conn.execute(
        "INSERT INTO Anime (id, malId, title, titleJapanese, synopsis, coverUrl, status, \
                           totalEpisodes, currentEpisode, genres, publishStatus, dropDay, \
                           createdAt, updatedAt) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 0, ?9, ?10, ?11, ?12, ?13)",
        params![
            &id,
            &input.mal_id,
            &input.title,
            &input.title_japanese,
            &input.synopsis,
            &input.cover_url,
            &input.status,
            &input.total_episodes,
            &input.genres,
            &input.publish_status,
            &input.drop_day,
            &now,
            &now,
        ],
    )
    .map_err(|e| e.to_string())?;

    Ok(Anime {
        id,
        mal_id: input.mal_id,
        title: input.title,
        title_japanese: input.title_japanese,
        synopsis: input.synopsis,
        cover_url: input.cover_url,
        status: input.status,
        total_episodes: input.total_episodes,
        current_episode: 0,
        rating: None,
        genres: input.genres,
        publish_status: input.publish_status,
        drop_day: input.drop_day,
        notes: None,
        created_at: now.clone(),
        updated_at: now,
    })
}

#[tauri::command]
pub fn update_anime_progress(
    state: State<'_, DbState>,
    id: String,
    episode: i32,
) -> Result<Anime, String> {
    let conn = state.conn.lock().unwrap();
    let now = Utc::now().to_rfc3339();

    // Retrieve old progress to log study/life heatmap activities
    let old_episode: i32 = conn
        .query_row(
            "SELECT currentEpisode FROM Anime WHERE id = ?1",
            [&id],
            |row| row.get(0),
        )
        .unwrap_or(0);

    conn.execute(
        "UPDATE Anime SET currentEpisode = ?1, updatedAt = ?2 WHERE id = ?3",
        params![episode, &now, &id],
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
             VALUES (?1, ?2, NULL, 'anime_watched', ?3, ?4)",
            params![activity_id, today, diff, created_at],
        );
    }

    let mut stmt = conn
        .prepare(
            "SELECT id, malId, title, titleJapanese, synopsis, coverUrl, status, \
                    totalEpisodes, currentEpisode, rating, genres, publishStatus, \
                    dropDay, notes, createdAt, updatedAt \
             FROM Anime WHERE id = ?1",
        )
        .map_err(|e| e.to_string())?;

    let anime = stmt
        .query_row(params![&id], |row| {
            Ok(Anime {
                id: row.get(0)?,
                mal_id: row.get(1)?,
                title: row.get(2)?,
                title_japanese: row.get(3)?,
                synopsis: row.get(4)?,
                cover_url: row.get(5)?,
                status: row.get(6)?,
                total_episodes: row.get(7)?,
                current_episode: row.get(8)?,
                rating: row.get(9)?,
                genres: row.get(10)?,
                publish_status: row.get(11)?,
                drop_day: row.get(12)?,
                notes: row.get(13)?,
                created_at: row.get(14)?,
                updated_at: row.get(15)?,
            })
        })
        .map_err(|e| e.to_string())?;

    Ok(anime)
}

#[tauri::command]
pub fn update_anime_status(
    state: State<'_, DbState>,
    id: String,
    status: String,
) -> Result<Anime, String> {
    let conn = state.conn.lock().unwrap();
    let now = Utc::now().to_rfc3339();

    conn.execute(
        "UPDATE Anime SET status = ?1, updatedAt = ?2 WHERE id = ?3",
        params![&status, &now, &id],
    )
    .map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare(
            "SELECT id, malId, title, titleJapanese, synopsis, coverUrl, status, \
                    totalEpisodes, currentEpisode, rating, genres, publishStatus, \
                    dropDay, notes, createdAt, updatedAt \
             FROM Anime WHERE id = ?1",
        )
        .map_err(|e| e.to_string())?;

    let anime = stmt
        .query_row(params![&id], |row| {
            Ok(Anime {
                id: row.get(0)?,
                mal_id: row.get(1)?,
                title: row.get(2)?,
                title_japanese: row.get(3)?,
                synopsis: row.get(4)?,
                cover_url: row.get(5)?,
                status: row.get(6)?,
                total_episodes: row.get(7)?,
                current_episode: row.get(8)?,
                rating: row.get(9)?,
                genres: row.get(10)?,
                publish_status: row.get(11)?,
                drop_day: row.get(12)?,
                notes: row.get(13)?,
                created_at: row.get(14)?,
                updated_at: row.get(15)?,
            })
        })
        .map_err(|e| e.to_string())?;

    Ok(anime)
}

#[tauri::command]
pub fn delete_anime(state: State<'_, DbState>, id: String) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    conn.execute("DELETE FROM Anime WHERE id = ?1", params![&id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn update_anime_notes_rating(
    state: State<'_, DbState>,
    id: String,
    notes: Option<String>,
    rating: Option<i32>,
    drop_day: Option<String>,
) -> Result<Anime, String> {
    let conn = state.conn.lock().unwrap();
    let now = Utc::now().to_rfc3339();

    conn.execute(
        "UPDATE Anime SET notes = ?1, rating = ?2, dropDay = ?3, updatedAt = ?4 WHERE id = ?5",
        params![&notes, &rating, &drop_day, &now, &id],
    )
    .map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare(
            "SELECT id, malId, title, titleJapanese, synopsis, coverUrl, status, \
                    totalEpisodes, currentEpisode, rating, genres, publishStatus, \
                    dropDay, notes, createdAt, updatedAt \
             FROM Anime WHERE id = ?1",
        )
        .map_err(|e| e.to_string())?;

    let anime = stmt
        .query_row(params![&id], |row| {
            Ok(Anime {
                id: row.get(0)?,
                mal_id: row.get(1)?,
                title: row.get(2)?,
                title_japanese: row.get(3)?,
                synopsis: row.get(4)?,
                cover_url: row.get(5)?,
                status: row.get(6)?,
                total_episodes: row.get(7)?,
                current_episode: row.get(8)?,
                rating: row.get(9)?,
                genres: row.get(10)?,
                publish_status: row.get(11)?,
                drop_day: row.get(12)?,
                notes: row.get(13)?,
                created_at: row.get(14)?,
                updated_at: row.get(15)?,
            })
        })
        .map_err(|e| e.to_string())?;

    Ok(anime)
}
