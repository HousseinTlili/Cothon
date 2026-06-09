use chrono::{DateTime, Duration, Utc};
use rusqlite::{params, OptionalExtension};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::State;
use uuid::Uuid;

use crate::db::DbState;
use crate::models::workspace::{SubjectFile, SubjectNote, SubjectRevision};

// ── GET FILES ────────────────────────────────────────────────────────────────
#[tauri::command]
pub async fn get_subject_files(
    subject_id: String,
    db: State<'_, DbState>,
) -> Result<Vec<SubjectFile>, String> {
    let conn = db.conn.lock().unwrap();
    let mut stmt = conn
        .prepare(
            "SELECT id, subjectId, fileName, filePath, fileType, category, createdAt \
             FROM SubjectFile WHERE subjectId = ? ORDER BY createdAt DESC",
        )
        .map_err(|e| e.to_string())?;

    let files_iter = stmt
        .query_map(params![subject_id], |row| {
            Ok(SubjectFile {
                id: row.get(0)?,
                subject_id: row.get(1)?,
                file_name: row.get(2)?,
                file_path: row.get(3)?,
                file_type: row.get(4)?,
                category: row.get(5)?,
                created_at: row.get(6)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut files = Vec::new();
    for r in files_iter {
        files.push(r.map_err(|e| e.to_string())?);
    }
    Ok(files)
}

// ── ADD FILE ─────────────────────────────────────────────────────────────────
#[tauri::command]
pub async fn add_subject_file(
    subject_id: String,
    file_name: String,
    source_path: String,
    category: String,
    db: State<'_, DbState>,
) -> Result<SubjectFile, String> {
    let target_dir = PathBuf::from("./cothon-data/subjects")
        .join(&subject_id)
        .join(&category);

    if !target_dir.exists() {
        fs::create_dir_all(&target_dir).map_err(|e| format!("Failed to create dirs: {}", e))?;
    }

    let unique_id = Uuid::new_v4().to_string();
    let file_ext = Path::new(&file_name)
        .extension()
        .and_then(|s| s.to_str())
        .map(|s| format!(".{}", s))
        .unwrap_or_default();

    let base_name = Path::new(&file_name)
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("file");

    let saved_file_name = format!("{}_{}{}", base_name, &unique_id[0..8], file_ext);
    let target_path = target_dir.join(&saved_file_name);

    fs::copy(&source_path, &target_path).map_err(|e| format!("Failed to copy file: {}", e))?;

    let abs_target_path = fs::canonicalize(&target_path)
        .unwrap_or(target_path)
        .to_string_lossy()
        .into_owned();

    let file_type = file_ext.replace(".", "").to_uppercase();
    let file_type = if file_type.is_empty() {
        "UNKNOWN".to_string()
    } else {
        file_type
    };

    let id = Uuid::new_v4().to_string();
    let created_at = Utc::now().to_rfc3339();

    let conn = db.conn.lock().unwrap();
    conn.execute(
        "INSERT INTO SubjectFile (id, subjectId, fileName, filePath, fileType, category, createdAt) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![id, subject_id, file_name, abs_target_path, file_type, category, created_at],
    )
    .map_err(|e| e.to_string())?;

    Ok(SubjectFile {
        id,
        subject_id,
        file_name,
        file_path: abs_target_path,
        file_type,
        category,
        created_at,
    })
}

// ── DELETE FILE ──────────────────────────────────────────────────────────────
#[tauri::command]
pub async fn delete_subject_file(id: String, db: State<'_, DbState>) -> Result<(), String> {
    let conn = db.conn.lock().unwrap();

    let file_path: Option<String> = conn
        .query_row(
            "SELECT filePath FROM SubjectFile WHERE id = ?1",
            params![id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| e.to_string())?;

    if let Some(path) = file_path {
        let _ = fs::remove_file(&path);
        conn.execute("DELETE FROM SubjectFile WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
    }

    Ok(())
}

// ── NOTES CRUD ───────────────────────────────────────────────────────────────
#[tauri::command]
pub async fn get_subject_notes(
    subject_id: String,
    db: State<'_, DbState>,
) -> Result<Vec<SubjectNote>, String> {
    let conn = db.conn.lock().unwrap();
    let mut stmt = conn
        .prepare(
            "SELECT id, subjectId, title, content, createdAt, updatedAt \
             FROM SubjectNote WHERE subjectId = ? ORDER BY updatedAt DESC",
        )
        .map_err(|e| e.to_string())?;

    let notes_iter = stmt
        .query_map(params![subject_id], |row| {
            Ok(SubjectNote {
                id: row.get(0)?,
                subject_id: row.get(1)?,
                title: row.get(2)?,
                content: row.get(3)?,
                created_at: row.get(4)?,
                updated_at: row.get(5)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut notes = Vec::new();
    for r in notes_iter {
        notes.push(r.map_err(|e| e.to_string())?);
    }
    Ok(notes)
}

#[tauri::command]
pub async fn get_subject_note(
    id: String,
    db: State<'_, DbState>,
) -> Result<Option<SubjectNote>, String> {
    let conn = db.conn.lock().unwrap();
    let note = conn
        .query_row(
            "SELECT id, subjectId, title, content, createdAt, updatedAt \
             FROM SubjectNote WHERE id = ?1",
            params![id],
            |row| {
                Ok(SubjectNote {
                    id: row.get(0)?,
                    subject_id: row.get(1)?,
                    title: row.get(2)?,
                    content: row.get(3)?,
                    created_at: row.get(4)?,
                    updated_at: row.get(5)?,
                })
            },
        )
        .optional()
        .map_err(|e| e.to_string())?;

    Ok(note)
}

#[tauri::command]
pub async fn create_subject_note(
    subject_id: String,
    title: String,
    content: String,
    db: State<'_, DbState>,
) -> Result<SubjectNote, String> {
    let id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();

    let conn = db.conn.lock().unwrap();
    conn.execute(
        "INSERT INTO SubjectNote (id, subjectId, title, content, createdAt, updatedAt) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![id, subject_id, title, content, now, now],
    )
    .map_err(|e| e.to_string())?;

    Ok(SubjectNote {
        id,
        subject_id,
        title,
        content,
        created_at: now.clone(),
        updated_at: now,
    })
}

#[tauri::command]
pub async fn update_subject_note(
    id: String,
    title: String,
    content: String,
    db: State<'_, DbState>,
) -> Result<SubjectNote, String> {
    let now = Utc::now().to_rfc3339();

    let conn = db.conn.lock().unwrap();
    conn.execute(
        "UPDATE SubjectNote SET title = ?1, content = ?2, updatedAt = ?3 WHERE id = ?4",
        params![title, content, now, id],
    )
    .map_err(|e| e.to_string())?;

    // Fetch the updated note to return
    let note = conn
        .query_row(
            "SELECT id, subjectId, title, content, createdAt, updatedAt FROM SubjectNote WHERE id = ?1",
            params![id],
            |row| {
                Ok(SubjectNote {
                    id: row.get(0)?,
                    subject_id: row.get(1)?,
                    title: row.get(2)?,
                    content: row.get(3)?,
                    created_at: row.get(4)?,
                    updated_at: row.get(5)?,
                })
            },
        )
        .map_err(|e| e.to_string())?;

    Ok(note)
}

#[tauri::command]
pub async fn delete_subject_note(id: String, db: State<'_, DbState>) -> Result<(), String> {
    let conn = db.conn.lock().unwrap();
    conn.execute("DELETE FROM SubjectNote WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

// ── REVISIONS & STUDY PLANNER ────────────────────────────────────────────────
#[tauri::command]
pub async fn get_subject_revisions(
    subject_id: String,
    db: State<'_, DbState>,
) -> Result<Vec<SubjectRevision>, String> {
    let conn = db.conn.lock().unwrap();
    let mut stmt = conn
        .prepare(
            "SELECT id, subjectId, date, type, status \
             FROM SubjectRevision WHERE subjectId = ? ORDER BY date ASC",
        )
        .map_err(|e| e.to_string())?;

    let revs_iter = stmt
        .query_map(params![subject_id], |row| {
            Ok(SubjectRevision {
                id: row.get(0)?,
                subject_id: row.get(1)?,
                date: row.get(2)?,
                revision_type: row.get(3)?,
                status: row.get(4)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut revs = Vec::new();
    for r in revs_iter {
        revs.push(r.map_err(|e| e.to_string())?);
    }
    Ok(revs)
}

#[tauri::command]
pub async fn generate_smart_study_plan(
    subject_id: String,
    exam_date: String, // ISO formatted
    difficulty: i32,   // 1 to 5
    db: State<'_, DbState>,
) -> Result<Vec<SubjectRevision>, String> {
    let exam_dt = DateTime::parse_from_rfc3339(&exam_date)
        .map_err(|_| "Invalid exam_date format. Must be ISO 8601 (RFC3339).".to_string())?
        .with_timezone(&Utc);

    let today = Utc::now();
    let days_left = (exam_dt - today).num_days();

    if days_left <= 0 {
        return Err("Exam is already in the past or today.".to_string());
    }

    let study_blocks = (difficulty * 2).max(1) as i64;
    let mut interval_days = days_left / study_blocks;
    if interval_days < 1 {
        interval_days = 1;
    }

    let mut generated_revisions = Vec::new();

    let mut conn = db.conn.lock().unwrap();
    // Get subject details for calendar
    let (subj_name, subj_color): (String, String) = conn
        .query_row(
            "SELECT name, color FROM Subject WHERE id = ?1",
            params![subject_id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .map_err(|e| e.to_string())?;

    let tx = conn.transaction().map_err(|e| e.to_string())?;

    for i in 0..study_blocks {
        let rev_date = today + Duration::days(i * interval_days);
        let rev_date_str = rev_date.to_rfc3339();

        let rev_id = Uuid::new_v4().to_string();
        let cal_id = Uuid::new_v4().to_string();
        let r_type = "revision".to_string();
        let r_status = "pending".to_string();
        let now = Utc::now().to_rfc3339();

        // 1. Create SubjectRevision
        tx.execute(
            "INSERT INTO SubjectRevision (id, subjectId, date, type, status) \
             VALUES (?1, ?2, ?3, ?4, ?5)",
            params![rev_id, subject_id, rev_date_str, r_type, r_status],
        )
        .map_err(|e| e.to_string())?;

        // 2. Create Linked Calendar Event
        // Ensure type = 'REVISION' and energyLevel = 'HIGH'
        let cal_title = format!("Review Session: {}", subj_name);
        tx.execute(
            "INSERT INTO CalendarEvent (id, title, startDate, allDay, type, energyLevel, color, subjectRevisionId, createdAt, updatedAt) \
             VALUES (?1, ?2, ?3, 1, 'REVISION', 'HIGH', ?4, ?5, ?6, ?7)",
             params![cal_id, cal_title, rev_date_str, subj_color, rev_id, now, now],
        )
        .map_err(|e| e.to_string())?;

        generated_revisions.push(SubjectRevision {
            id: rev_id,
            subject_id: subject_id.clone(),
            date: rev_date_str,
            revision_type: r_type,
            status: r_status,
        });
    }

    tx.commit().map_err(|e| e.to_string())?;

    Ok(generated_revisions)
}

#[tauri::command]
pub async fn discard_study_plan(
    subject_id: String,
    db: State<'_, DbState>,
) -> Result<(), String> {
    let mut conn = db.conn.lock().unwrap();
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    // Delete linked calendar events where subjectRevisionId is not null
    // and points to a revision for this subject
    tx.execute(
        "DELETE FROM CalendarEvent 
         WHERE subjectRevisionId IN (SELECT id FROM SubjectRevision WHERE subjectId = ?1)",
        params![subject_id],
    )
    .map_err(|e| e.to_string())?;

    // Delete the revisions themselves
    tx.execute(
        "DELETE FROM SubjectRevision WHERE subjectId = ?1",
        params![subject_id],
    )
    .map_err(|e| e.to_string())?;

    tx.commit().map_err(|e| e.to_string())?;
    Ok(())
}

