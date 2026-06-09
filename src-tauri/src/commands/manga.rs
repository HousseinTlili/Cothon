use crate::db::DbState;
use chrono::Utc;
use rusqlite::params;
use serde::{Deserialize, Serialize};
use tauri::State;
use uuid::Uuid;

#[derive(Debug, Serialize, Deserialize)]
pub struct Manga {
    pub id: String,
    #[serde(rename = "malId")]
    pub mal_id: i64,
    pub title: String,
    #[serde(rename = "titleJapanese")]
    pub title_japanese: Option<String>,
    pub synopsis: Option<String>,
    #[serde(rename = "coverUrl")]
    pub cover_url: Option<String>,
    pub status: String,
    #[serde(rename = "totalChapters")]
    pub total_chapters: Option<i32>,
    #[serde(rename = "totalVolumes")]
    pub total_volumes: Option<i32>,
    #[serde(rename = "currentChapter")]
    pub current_chapter: i32,
    #[serde(rename = "currentVolume")]
    pub current_volume: i32,
    pub rating: Option<i32>,
    pub genres: Option<String>,
    #[serde(rename = "publishStatus")]
    pub publish_status: Option<String>,
    pub notes: Option<String>,
    #[serde(rename = "createdAt")]
    pub created_at: String,
    #[serde(rename = "updatedAt")]
    pub updated_at: String,
    #[serde(rename = "dropDay")]
    pub drop_day: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct MangaInput {
    #[serde(rename = "malId")]
    pub mal_id: i64,
    pub title: String,
    #[serde(rename = "titleJapanese")]
    pub title_japanese: Option<String>,
    pub synopsis: Option<String>,
    #[serde(rename = "coverUrl")]
    pub cover_url: Option<String>,
    pub status: String,
    #[serde(rename = "totalChapters")]
    pub total_chapters: Option<i32>,
    #[serde(rename = "totalVolumes")]
    pub total_volumes: Option<i32>,
    pub genres: Option<String>,
    #[serde(rename = "publishStatus")]
    pub publish_status: Option<String>,
    #[serde(rename = "dropDay")]
    pub drop_day: Option<String>,
}

// ─── Commands ────────────────────────────────────────────────────────────────

#[tauri::command]
pub fn get_manga_list(state: State<'_, DbState>) -> Result<Vec<Manga>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn
        .prepare(
            "SELECT id, malId, title, titleJapanese, synopsis, coverUrl, status,
                    totalChapters, totalVolumes, currentChapter, currentVolume,
                    rating, genres, publishStatus, notes, createdAt, updatedAt, dropDay
             FROM Manga ORDER BY title ASC",
        )
        .map_err(|e| e.to_string())?;

    let iter = stmt
        .query_map([], |row| {
            Ok(Manga {
                id: row.get(0)?,
                mal_id: row.get(1)?,
                title: row.get(2)?,
                title_japanese: row.get(3)?,
                synopsis: row.get(4)?,
                cover_url: row.get(5)?,
                status: row.get(6)?,
                total_chapters: row.get(7)?,
                total_volumes: row.get(8)?,
                current_chapter: row.get(9)?,
                current_volume: row.get(10)?,
                rating: row.get(11)?,
                genres: row.get(12)?,
                publish_status: row.get(13)?,
                notes: row.get(14)?,
                created_at: row.get(15)?,
                updated_at: row.get(16)?,
                drop_day: row.get(17)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut list = Vec::new();
    for m in iter {
        list.push(m.map_err(|e| e.to_string())?);
    }
    Ok(list)
}

#[tauri::command]
pub fn add_manga(state: State<'_, DbState>, input: MangaInput) -> Result<Manga, String> {
    let conn = state.conn.lock().unwrap();
    let id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();

    conn.execute(
        "INSERT INTO Manga (id, malId, title, titleJapanese, synopsis, coverUrl, status,
                   totalChapters, totalVolumes, currentChapter, currentVolume,
                   genres, publishStatus, createdAt, updatedAt, dropDay)
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,0,0,?10,?11,?12,?13,?14)",
        params![
            &id,
            &input.mal_id,
            &input.title,
            &input.title_japanese,
            &input.synopsis,
            &input.cover_url,
            &input.status,
            &input.total_chapters,
            &input.total_volumes,
            &input.genres,
            &input.publish_status,
            &now,
            &now,
            &input.drop_day,
        ],
    )
    .map_err(|e| {
        eprintln!("add_manga error: {:?}", e);
        e.to_string()
    })?;

    Ok(Manga {
        id,
        mal_id: input.mal_id,
        title: input.title,
        title_japanese: input.title_japanese,
        synopsis: input.synopsis,
        cover_url: input.cover_url,
        status: input.status,
        total_chapters: input.total_chapters,
        total_volumes: input.total_volumes,
        current_chapter: 0,
        current_volume: 0,
        rating: None,
        genres: input.genres,
        publish_status: input.publish_status,
        notes: None,
        created_at: now.clone(),
        updated_at: now,
        drop_day: input.drop_day,
    })
}

#[tauri::command]
pub fn update_manga_progress(
    state: State<'_, DbState>,
    id: String,
    chapter: i32,
    volume: i32,
) -> Result<Manga, String> {
    let conn = state.conn.lock().unwrap();
    let now = Utc::now().to_rfc3339();

    // Retrieve old chapter to calculate points for heatmap
    let old_chapter: i32 = conn
        .query_row(
            "SELECT currentChapter FROM Manga WHERE id = ?1",
            [&id],
            |row| row.get(0),
        )
        .unwrap_or(0);

    conn.execute(
        "UPDATE Manga SET currentChapter = ?1, currentVolume = ?2, updatedAt = ?3 WHERE id = ?4",
        params![chapter, volume, &now, &id],
    )
    .map_err(|e| e.to_string())?;

    // Log progress diff as points to the StudyActivity table for Contribution Heatmap integration
    let diff = chapter - old_chapter;
    if diff > 0 {
        let activity_id = Uuid::new_v4().to_string();
        let today = Utc::now().format("%Y-%m-%d").to_string();
        let created_at = Utc::now().to_rfc3339();
        let _ = conn.execute(
            "INSERT INTO StudyActivity (id, date, subjectId, activityType, points, createdAt)
             VALUES (?1, ?2, NULL, 'manga_read', ?3, ?4)",
            params![activity_id, today, diff, created_at],
        );
    }

    let mut stmt = conn
        .prepare(
            "SELECT id, malId, title, titleJapanese, synopsis, coverUrl, status,
                totalChapters, totalVolumes, currentChapter, currentVolume,
                rating, genres, publishStatus, notes, createdAt, updatedAt, dropDay
         FROM Manga WHERE id = ?1",
        )
        .map_err(|e| e.to_string())?;
    let manga = stmt
        .query_row(params![&id], |row| {
            Ok(Manga {
                id: row.get(0)?,
                mal_id: row.get(1)?,
                title: row.get(2)?,
                title_japanese: row.get(3)?,
                synopsis: row.get(4)?,
                cover_url: row.get(5)?,
                status: row.get(6)?,
                total_chapters: row.get(7)?,
                total_volumes: row.get(8)?,
                current_chapter: row.get(9)?,
                current_volume: row.get(10)?,
                rating: row.get(11)?,
                genres: row.get(12)?,
                publish_status: row.get(13)?,
                notes: row.get(14)?,
                created_at: row.get(15)?,
                updated_at: row.get(16)?,
                drop_day: row.get(17)?,
            })
        })
        .map_err(|e| e.to_string())?;
    Ok(manga)
}

#[tauri::command]
pub fn update_manga_status(
    state: State<'_, DbState>,
    id: String,
    status: String,
) -> Result<Manga, String> {
    let conn = state.conn.lock().unwrap();
    let now = Utc::now().to_rfc3339();
    conn.execute(
        "UPDATE Manga SET status = ?1, updatedAt = ?2 WHERE id = ?3",
        params![&status, &now, &id],
    )
    .map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare(
            "SELECT id, malId, title, titleJapanese, synopsis, coverUrl, status,
                totalChapters, totalVolumes, currentChapter, currentVolume,
                rating, genres, publishStatus, notes, createdAt, updatedAt, dropDay
         FROM Manga WHERE id = ?1",
        )
        .map_err(|e| e.to_string())?;
    let manga = stmt
        .query_row(params![&id], |row| {
            Ok(Manga {
                id: row.get(0)?,
                mal_id: row.get(1)?,
                title: row.get(2)?,
                title_japanese: row.get(3)?,
                synopsis: row.get(4)?,
                cover_url: row.get(5)?,
                status: row.get(6)?,
                total_chapters: row.get(7)?,
                total_volumes: row.get(8)?,
                current_chapter: row.get(9)?,
                current_volume: row.get(10)?,
                rating: row.get(11)?,
                genres: row.get(12)?,
                publish_status: row.get(13)?,
                notes: row.get(14)?,
                created_at: row.get(15)?,
                updated_at: row.get(16)?,
                drop_day: row.get(17)?,
            })
        })
        .map_err(|e| e.to_string())?;
    Ok(manga)
}

#[tauri::command]
pub fn delete_manga(state: State<'_, DbState>, id: String) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    conn.execute("DELETE FROM Manga WHERE id = ?1", params![&id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn update_manga_notes_rating(
    state: State<'_, DbState>,
    id: String,
    notes: Option<String>,
    rating: Option<i32>,
    drop_day: Option<String>,
) -> Result<Manga, String> {
    let conn = state.conn.lock().unwrap();
    let now = Utc::now().to_rfc3339();
    conn.execute(
        "UPDATE Manga SET notes = ?1, rating = ?2, dropDay = ?3, updatedAt = ?4 WHERE id = ?5",
        params![&notes, &rating, &drop_day, &now, &id],
    )
    .map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare(
            "SELECT id, malId, title, titleJapanese, synopsis, coverUrl, status,
                totalChapters, totalVolumes, currentChapter, currentVolume,
                rating, genres, publishStatus, notes, createdAt, updatedAt, dropDay
         FROM Manga WHERE id = ?1",
        )
        .map_err(|e| e.to_string())?;
    let manga = stmt
        .query_row(params![&id], |row| {
            Ok(Manga {
                id: row.get(0)?,
                mal_id: row.get(1)?,
                title: row.get(2)?,
                title_japanese: row.get(3)?,
                synopsis: row.get(4)?,
                cover_url: row.get(5)?,
                status: row.get(6)?,
                total_chapters: row.get(7)?,
                total_volumes: row.get(8)?,
                current_chapter: row.get(9)?,
                current_volume: row.get(10)?,
                rating: row.get(11)?,
                genres: row.get(12)?,
                publish_status: row.get(13)?,
                notes: row.get(14)?,
                created_at: row.get(15)?,
                updated_at: row.get(16)?,
                drop_day: row.get(17)?,
            })
        })
        .map_err(|e| e.to_string())?;
    Ok(manga)
}
