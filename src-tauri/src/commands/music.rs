use crate::db::DbState;
use rusqlite::params;
use serde::{Deserialize, Serialize};
use tauri::State;
use uuid::Uuid;
use std::path::{Path, PathBuf};
use std::fs;
use base64::prelude::*;
use id3::{Tag, TagLike};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Track {
    pub id: String,
    pub title: String,
    pub artist: Option<String>,
    pub album: Option<String>,
    pub duration: Option<i32>, // in seconds
    #[serde(rename = "filePath")]
    pub file_path: String,
    #[serde(rename = "coverUrl")]
    pub cover_url: Option<String>,
    #[serde(rename = "createdAt")]
    pub created_at: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Playlist {
    pub id: String,
    pub name: String,
    #[serde(rename = "createdAt")]
    pub created_at: String,
    #[serde(rename = "tracksCount")]
    pub tracks_count: i32,
}

// Helper: Scan directory recursively for audio files (.mp3, .wav, .m4a)
fn scan_directory_for_audio(dir: &Path, files: &mut Vec<PathBuf>) {
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                scan_directory_for_audio(&path, files);
            } else if let Some(ext) = path.extension() {
                let ext_str = ext.to_string_lossy().to_lowercase();
                if ext_str == "mp3" || ext_str == "m4a" || ext_str == "wav" {
                    files.push(path);
                }
            }
        }
    }
}

// ─── COMMANDS ────────────────────────────────────────────────────────────────

#[tauri::command]
pub async fn import_music_folder(
    folder_path: String,
    state: State<'_, DbState>,
) -> Result<Vec<Track>, String> {
    let folder = PathBuf::from(&folder_path);
    if !folder.exists() || !folder.is_dir() {
        return Err("Selected path is not a valid directory.".to_string());
    }

    let mut audio_files = Vec::new();
    scan_directory_for_audio(&folder, &mut audio_files);

    let conn = state.conn.lock().unwrap();
    let now = chrono::Utc::now().to_rfc3339();
    let mut imported = Vec::new();

    for path in audio_files {
        let path_str = path.to_string_lossy().into_owned();

        // 1. Check if track already exists in DB
        let exists: bool = conn
            .query_row(
                "SELECT EXISTS(SELECT 1 FROM Track WHERE filePath = ?1)",
                [&path_str],
                |row| row.get(0),
            )
            .unwrap_or(false);

        if exists {
            continue;
        }

        // 2. Parse file metadata (Default values fallback to filename)
        let filename = path.file_stem()
            .map(|s| s.to_string_lossy().into_owned())
            .unwrap_or_else(|| "Unknown Track".to_string());

        let mut title = filename.clone();
        let mut artist = None;
        let mut album = None;
        let mut duration = None;
        let mut cover_url = None;

        // Try reading ID3 tags
        if let Ok(tag) = Tag::read_from_path(&path) {
            if let Some(t) = tag.title() {
                title = t.to_string();
            }
            if let Some(a) = tag.artist() {
                artist = Some(a.to_string());
            }
            if let Some(al) = tag.album() {
                album = Some(al.to_string());
            }
            if let Some(dur_ms) = tag.duration() {
                duration = Some((dur_ms / 1000) as i32);
            }
            if let Some(picture) = tag.pictures().next() {
                let encoded = BASE64_STANDARD.encode(&picture.data);
                cover_url = Some(format!("data:{};base64,{}", picture.mime_type, encoded));
            }
        }

        // 3. Save to database
        let id = Uuid::new_v4().to_string();
        let query_res = conn.execute(
            "INSERT INTO Track (id, title, artist, album, duration, filePath, coverUrl, createdAt) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            params![&id, &title, &artist, &album, &duration, &path_str, &cover_url, &now],
        );

        if query_res.is_ok() {
            imported.push(Track {
                id,
                title,
                artist,
                album,
                duration,
                file_path: path_str,
                cover_url,
                created_at: now.clone(),
            });
        }
    }

    Ok(imported)
}

#[tauri::command]
pub fn get_tracks(state: State<'_, DbState>) -> Result<Vec<Track>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn
        .prepare("SELECT id, title, artist, album, duration, filePath, coverUrl, createdAt FROM Track ORDER BY title ASC")
        .map_err(|e| e.to_string())?;

    let iter = stmt
        .query_map([], |row| {
            Ok(Track {
                id: row.get(0)?,
                title: row.get(1)?,
                artist: row.get(2)?,
                album: row.get(3)?,
                duration: row.get(4)?,
                file_path: row.get(5)?,
                cover_url: row.get(6)?,
                created_at: row.get(7)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut list = Vec::new();
    for r in iter {
        list.push(r.map_err(|e| e.to_string())?);
    }
    Ok(list)
}

#[tauri::command]
pub fn delete_track(track_id: String, state: State<'_, DbState>) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    conn.execute("DELETE FROM Track WHERE id = ?1", [&track_id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn create_playlist(name: String, state: State<'_, DbState>) -> Result<Playlist, String> {
    let conn = state.conn.lock().unwrap();
    let id = Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();

    conn.execute(
        "INSERT INTO Playlist (id, name, createdAt) VALUES (?1, ?2, ?3)",
        params![&id, &name, &now],
    )
    .map_err(|e| e.to_string())?;

    Ok(Playlist {
        id,
        name,
        created_at: now,
        tracks_count: 0,
    })
}

#[tauri::command]
pub fn get_playlists(state: State<'_, DbState>) -> Result<Vec<Playlist>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn
        .prepare(
            "SELECT p.id, p.name, p.createdAt, COUNT(pt.trackId) \
             FROM Playlist p \
             LEFT JOIN PlaylistTrack pt ON p.id = pt.playlistId \
             GROUP BY p.id \
             ORDER BY p.name ASC",
        )
        .map_err(|e| e.to_string())?;

    let iter = stmt
        .query_map([], |row| {
            Ok(Playlist {
                id: row.get(0)?,
                name: row.get(1)?,
                created_at: row.get(2)?,
                tracks_count: row.get(3)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut list = Vec::new();
    for r in iter {
        list.push(r.map_err(|e| e.to_string())?);
    }
    Ok(list)
}

#[tauri::command]
pub fn delete_playlist(playlist_id: String, state: State<'_, DbState>) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    conn.execute("DELETE FROM Playlist WHERE id = ?1", [&playlist_id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn get_playlist_tracks(playlist_id: String, state: State<'_, DbState>) -> Result<Vec<Track>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn
        .prepare(
            "SELECT t.id, t.title, t.artist, t.album, t.duration, t.filePath, t.coverUrl, t.createdAt \
             FROM Track t \
             JOIN PlaylistTrack pt ON t.id = pt.trackId \
             WHERE pt.playlistId = ?1 \
             ORDER BY pt.sortOrder ASC",
        )
        .map_err(|e| e.to_string())?;

    let iter = stmt
        .query_map([&playlist_id], |row| {
            Ok(Track {
                id: row.get(0)?,
                title: row.get(1)?,
                artist: row.get(2)?,
                album: row.get(3)?,
                duration: row.get(4)?,
                file_path: row.get(5)?,
                cover_url: row.get(6)?,
                created_at: row.get(7)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut list = Vec::new();
    for r in iter {
        list.push(r.map_err(|e| e.to_string())?);
    }
    Ok(list)
}

#[tauri::command]
pub fn add_track_to_playlist(
    playlist_id: String,
    track_id: String,
    state: State<'_, DbState>,
) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    
    // Find next sortOrder
    let next_order: i32 = conn
        .query_row(
            "SELECT COALESCE(MAX(sortOrder), 0) + 1 FROM PlaylistTrack WHERE playlistId = ?1",
            [&playlist_id],
            |row| row.get(0),
        )
        .unwrap_or(1);

    conn.execute(
        "INSERT OR IGNORE INTO PlaylistTrack (playlistId, trackId, sortOrder) VALUES (?1, ?2, ?3)",
        params![&playlist_id, &track_id, next_order],
    )
    .map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
pub fn remove_track_from_playlist(
    playlist_id: String,
    track_id: String,
    state: State<'_, DbState>,
) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    conn.execute(
        "DELETE FROM PlaylistTrack WHERE playlistId = ?1 AND trackId = ?2",
        [&playlist_id, &track_id],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}
