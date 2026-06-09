use crate::db::DbState;
use crate::models::academic::{RevisionBlock, RevisionBlockInput};
use crate::sm2;
use chrono::Utc;
use tauri::State;
use uuid::Uuid;

#[tauri::command]
pub fn get_revision_blocks(state: State<'_, DbState>) -> Result<Vec<RevisionBlock>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn
        .prepare(
            "SELECT id, subjectId, examId, date, startTime, duration, technique, easeFactor, interval, repetition, quality, isCompleted, createdAt, updatedAt
             FROM RevisionBlock ORDER BY date ASC",
        )
        .map_err(|e| e.to_string())?;

    let iter = stmt
        .query_map([], |row| {
            Ok(RevisionBlock {
                id: row.get(0)?,
                subject_id: row.get(1)?,
                exam_id: row.get(2)?,
                date: row.get(3)?,
                start_time: row.get(4)?,
                duration: row.get(5)?,
                technique: row.get(6)?,
                ease_factor: row.get(7)?,
                interval: row.get(8)?,
                repetition: row.get(9)?,
                quality: row.get(10)?,
                is_completed: row.get(11)?,
                created_at: row.get(12)?,
                updated_at: row.get(13)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut blocks = Vec::new();
    for b in iter {
        blocks.push(b.map_err(|e| e.to_string())?);
    }
    Ok(blocks)
}

#[tauri::command]
pub fn add_revision_block(
    state: State<'_, DbState>,
    input: RevisionBlockInput,
) -> Result<RevisionBlock, String> {
    let conn = state.conn.lock().unwrap();
    let id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();

    conn.execute(
        "INSERT INTO RevisionBlock (id, subjectId, examId, date, startTime, duration, technique, easeFactor, interval, repetition, isCompleted, createdAt, updatedAt)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 2.5, 1, 0, false, ?8, ?9)",
        (
            &id, &input.subject_id, &input.exam_id,
            &input.date, &input.start_time, &input.duration, &input.technique,
            &now, &now,
        ),
    )
    .map_err(|e| { eprintln!("add_revision_block error: {:?}", e); e.to_string() })?;

    Ok(RevisionBlock {
        id,
        subject_id: input.subject_id,
        exam_id: input.exam_id,
        date: input.date,
        start_time: input.start_time,
        duration: input.duration,
        technique: input.technique,
        ease_factor: 2.5,
        interval: 1,
        repetition: 0,
        quality: None,
        is_completed: false,
        created_at: now.clone(),
        updated_at: now,
    })
}

/// `quality` — 0-5 feedback to run SM-2
#[tauri::command]
pub fn review_revision_block(
    state: State<'_, DbState>,
    id: String,
    quality: i32,
) -> Result<RevisionBlock, String> {
    let conn = state.conn.lock().unwrap();

    // Fetch current state
    let (ef, interval, rep): (f64, i32, i32) = conn
        .query_row(
            "SELECT easeFactor, interval, repetition FROM RevisionBlock WHERE id = ?1",
            [&id],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
        )
        .map_err(|e| e.to_string())?;

    let (new_interval, new_ef) = sm2::sm2(ef, interval, rep, quality);
    let new_rep = rep + 1;
    let now = Utc::now().to_rfc3339();

    conn.execute(
        "UPDATE RevisionBlock SET easeFactor = ?1, interval = ?2, repetition = ?3, quality = ?4, isCompleted = true, updatedAt = ?5 WHERE id = ?6",
        (new_ef, new_interval, new_rep, quality, &now, &id),
    )
    .map_err(|e| e.to_string())?;

    // Return updated block
    let mut stmt = conn.prepare(
        "SELECT id, subjectId, examId, date, startTime, duration, technique, easeFactor, interval, repetition, quality, isCompleted, createdAt, updatedAt FROM RevisionBlock WHERE id = ?1"
    ).map_err(|e| e.to_string())?;
    let block = stmt
        .query_row([&id], |row| {
            Ok(RevisionBlock {
                id: row.get(0)?,
                subject_id: row.get(1)?,
                exam_id: row.get(2)?,
                date: row.get(3)?,
                start_time: row.get(4)?,
                duration: row.get(5)?,
                technique: row.get(6)?,
                ease_factor: row.get(7)?,
                interval: row.get(8)?,
                repetition: row.get(9)?,
                quality: row.get(10)?,
                is_completed: row.get(11)?,
                created_at: row.get(12)?,
                updated_at: row.get(13)?,
            })
        })
        .map_err(|e| e.to_string())?;

    Ok(block)
}

#[tauri::command]
pub fn delete_revision_block(state: State<'_, DbState>, id: String) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    conn.execute("DELETE FROM RevisionBlock WHERE id = ?1", [&id])
        .map_err(|e| e.to_string())?;
    Ok(())
}
