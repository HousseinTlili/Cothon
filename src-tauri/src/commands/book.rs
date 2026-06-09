use crate::db::DbState;
use rusqlite::{params, OptionalExtension};
use serde::{Deserialize, Serialize};
use tauri::{State, AppHandle, Manager};
use uuid::Uuid;
use std::path::PathBuf;
use std::fs;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Book {
    pub id: String,
    pub title: String,
    pub author: Option<String>,
    #[serde(rename = "filePath")]
    pub file_path: String,
    #[serde(rename = "coverUrl")]
    pub cover_url: Option<String>,
    #[serde(rename = "createdAt")]
    pub created_at: String,
}

#[tauri::command]
pub async fn import_book(
    file_path: String,
    app_handle: AppHandle,
    state: State<'_, DbState>,
) -> Result<Book, String> {
    let source_path = PathBuf::from(&file_path);
    if !source_path.exists() || !source_path.is_file() {
        return Err("Selected path is not a valid file.".to_string());
    }

    // Get app data directory to avoid writing to development workspace
    let app_data_dir = app_handle.path().app_data_dir()
        .map_err(|e| format!("Failed to get app data directory: {}", e))?;
    let target_dir = app_data_dir.join("books");
    if !target_dir.exists() {
        fs::create_dir_all(&target_dir).map_err(|e| format!("Failed to create books directory: {}", e))?;
    }

    let unique_id = Uuid::new_v4().to_string();
    let file_ext = source_path.extension()
        .and_then(|s| s.to_str())
        .map(|s| format!(".{}", s))
        .unwrap_or_else(|| ".pdf".to_string());

    // Generate safe file name
    let clean_title = source_path.file_stem()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_else(|| "book".to_string())
        .replace(|c: char| !c.is_alphanumeric() && c != '_' && c != '-', "_");

    let saved_file_name = format!("{}_{}{}", clean_title, &unique_id[0..8], file_ext);
    let target_path = target_dir.join(&saved_file_name);

    fs::copy(&source_path, &target_path).map_err(|e| format!("Failed to copy book file: {}", e))?;

    let abs_target_path = fs::canonicalize(&target_path)
        .unwrap_or(target_path)
        .to_string_lossy()
        .into_owned();

    // Remove prefix "\\?\" on Windows if canonicalize adds it
    let clean_abs_path = if abs_target_path.starts_with(r"\\?\") {
        abs_target_path.trim_start_matches(r"\\?\").to_string()
    } else {
        abs_target_path
    };

    let now = chrono::Utc::now().to_rfc3339();
    let conn = state.conn.lock().unwrap();

    conn.execute(
        "INSERT INTO Book (id, title, author, filePath, coverUrl, createdAt) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![&unique_id, &clean_title, None::<String>, &clean_abs_path, None::<String>, &now],
    ).map_err(|e| e.to_string())?;

    Ok(Book {
        id: unique_id,
        title: clean_title,
        author: None,
        file_path: clean_abs_path,
        cover_url: None,
        created_at: now,
    })
}

#[tauri::command]
pub fn update_book_cover(
    book_id: String,
    cover_url: String,
    state: State<'_, DbState>,
) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    conn.execute(
        "UPDATE Book SET coverUrl = ?1 WHERE id = ?2",
        params![&cover_url, &book_id],
    ).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn get_books(state: State<'_, DbState>) -> Result<Vec<Book>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn
        .prepare("SELECT id, title, author, filePath, coverUrl, createdAt FROM Book ORDER BY title ASC")
        .map_err(|e| e.to_string())?;

    let iter = stmt
        .query_map([], |row| {
            Ok(Book {
                id: row.get(0)?,
                title: row.get(1)?,
                author: row.get(2)?,
                file_path: row.get(3)?,
                cover_url: row.get(4)?,
                created_at: row.get(5)?,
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
pub fn delete_book(book_id: String, state: State<'_, DbState>) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    
    // Find the file path first to delete the file
    let file_path: Option<String> = conn
        .query_row(
            "SELECT filePath FROM Book WHERE id = ?1",
            [&book_id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| e.to_string())?;

    if let Some(path) = file_path {
        let _ = fs::remove_file(&path);
    }

    // Delete chunks
    let _ = conn.execute("DELETE FROM PdfChunk WHERE pdfId = ?1", [&book_id]);

    conn.execute("DELETE FROM Book WHERE id = ?1", [&book_id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn update_book_metadata(
    book_id: String,
    title: String,
    author: String,
    state: State<'_, DbState>,
) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    let author_opt = if author.trim().is_empty() { None } else { Some(author) };
    conn.execute(
        "UPDATE Book SET title = ?1, author = ?2 WHERE id = ?3",
        params![&title, &author_opt, &book_id],
    ).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn save_pdf_progress(
    pdf_id: String,
    page: i32,
    state: State<'_, DbState>,
) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    let now = chrono::Utc::now().to_rfc3339();
    conn.execute(
        "INSERT INTO PdfProgress (pdfId, lastPage, updatedAt) \
         VALUES (?1, ?2, ?3) \
         ON CONFLICT(pdfId) DO UPDATE SET lastPage = ?2, updatedAt = ?3",
        params![&pdf_id, &page, &now],
    ).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn get_pdf_progress(
    pdf_id: String,
    state: State<'_, DbState>,
) -> Result<i32, String> {
    let conn = state.conn.lock().unwrap();
    let page: Option<i32> = conn
        .query_row(
            "SELECT lastPage FROM PdfProgress WHERE pdfId = ?1",
            [&pdf_id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| e.to_string())?;
    Ok(page.unwrap_or(1))
}
