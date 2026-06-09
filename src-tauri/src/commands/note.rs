use crate::db::DbState;
use crate::models::note::{Note, NoteInput, GraphNode, GraphEdge, GraphData, NoteMetadata};
use tauri::State;
use chrono::Utc;
use regex::Regex;

fn map_row_to_note(row: &rusqlite::Row) -> rusqlite::Result<Note> {
    let id_int: i64 = row.get(0)?;
    Ok(Note {
        id: id_int.to_string(),
        title: row.get(1)?,
        content: row.get(2)?,
        note_type: row.get(3)?,
        parent_id: row.get(4)?,
        created_at: row.get(5)?,
        updated_at: row.get(6)?,
    })
}

#[tauri::command]
pub fn get_notes(
    state: State<'_, DbState>,
    note_type: Option<String>,
    parent_id: Option<String>,
) -> Result<Vec<Note>, String> {
    let conn = state.conn.lock().unwrap();
    let mut query = "SELECT id, title, content, note_type, parent_id, created_at, updated_at FROM Note WHERE 1=1".to_string();
    let mut params: Vec<String> = Vec::new();

    if let Some(ref nt) = note_type {
        query.push_str(" AND note_type = ?");
        params.push(nt.clone());
    }
    if let Some(ref pid) = parent_id {
        query.push_str(" AND parent_id = ?");
        params.push(pid.clone());
    }
    query.push_str(" ORDER BY updated_at DESC");

    let mut stmt = conn.prepare(&query).map_err(|e| e.to_string())?;
    let rusqlite_params = rusqlite::params_from_iter(params.iter());
    
    let note_iter = stmt.query_map(rusqlite_params, |row| {
        map_row_to_note(row)
    }).map_err(|e| e.to_string())?;

    let mut notes = Vec::new();
    for note in note_iter {
        notes.push(note.map_err(|e| e.to_string())?);
    }
    Ok(notes)
}

#[tauri::command]
pub fn get_note(state: State<'_, DbState>, id: String) -> Result<Note, String> {
    let conn = state.conn.lock().unwrap();
    let id_int = id.parse::<i64>().map_err(|_| "Invalid note ID".to_string())?;
    conn.query_row(
        "SELECT id, title, content, note_type, parent_id, created_at, updated_at FROM Note WHERE id = ?",
        [id_int],
        |row| map_row_to_note(row)
    ).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_note(state: State<'_, DbState>, input: NoteInput) -> Result<Note, String> {
    let conn = state.conn.lock().unwrap();
    let now = Utc::now().to_rfc3339();
    
    conn.execute(
        "INSERT INTO Note (title, content, note_type, parent_id, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        (
            &input.title,
            &input.content,
            &input.note_type,
            &input.parent_id,
            &now,
            &now,
        ),
    ).map_err(|e| e.to_string())?;

    let last_id = conn.last_insert_rowid();
    
    Ok(Note {
        id: last_id.to_string(),
        title: input.title,
        content: input.content,
        note_type: input.note_type,
        parent_id: input.parent_id,
        created_at: now.clone(),
        updated_at: now,
    })
}

#[tauri::command]
pub fn update_note(
    state: State<'_, DbState>,
    id: String,
    title: String,
    content: String,
) -> Result<Note, String> {
    let conn = state.conn.lock().unwrap();
    let id_int = id.parse::<i64>().map_err(|_| "Invalid note ID".to_string())?;
    let now = Utc::now().to_rfc3339();

    conn.execute(
        "UPDATE Note SET title = ?1, content = ?2, updated_at = ?3 WHERE id = ?4",
        (&title, &content, &now, &id_int),
    ).map_err(|e| e.to_string())?;

    conn.query_row(
        "SELECT id, title, content, note_type, parent_id, created_at, updated_at FROM Note WHERE id = ?",
        [id_int],
        |row| map_row_to_note(row)
    ).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_note(state: State<'_, DbState>, id: String) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    let id_int = id.parse::<i64>().map_err(|_| "Invalid note ID".to_string())?;
    
    let _ = conn.execute("DELETE FROM NoteLink WHERE source_id = ?1 OR target_id = ?1", [&id]);
    let _ = conn.execute("DELETE FROM NoteMetadata WHERE note_id = ?1", [&id]);
    conn.execute("DELETE FROM Note WHERE id = ?1", [id_int]).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn search_notes(state: State<'_, DbState>, query: String) -> Result<Vec<Note>, String> {
    let conn = state.conn.lock().unwrap();
    let query_trimmed = query.trim();
    
    if query_trimmed.is_empty() {
        return Ok(Vec::new());
    }

    if query_trimmed.len() < 2 {
        let search_pattern = format!("%{}%", query_trimmed);
        let mut stmt = conn.prepare(
            "SELECT id, title, content, note_type, parent_id, created_at, updated_at 
             FROM Note 
             WHERE title LIKE ?1 OR content LIKE ?1 
             ORDER BY updated_at DESC"
        ).map_err(|e| e.to_string())?;
        
        let note_iter = stmt.query_map([&search_pattern], |row| map_row_to_note(row))
            .map_err(|e| e.to_string())?;
        
        let mut notes = Vec::new();
        for n in note_iter {
            notes.push(n.map_err(|e| e.to_string())?);
        }
        return Ok(notes);
    }

    let fts_query = format!("{}*", query_trimmed);
    
    let mut stmt = conn.prepare(
        "SELECT Note.id, Note.title, Note.content, Note.note_type, Note.parent_id, Note.created_at, Note.updated_at 
         FROM Note 
         JOIN NoteSearch ON Note.id = NoteSearch.rowid 
         WHERE NoteSearch MATCH ?1 
         ORDER BY rank"
    ).map_err(|e| e.to_string())?;

    let note_iter = stmt.query_map([&fts_query], |row| map_row_to_note(row));
    
    match note_iter {
        Ok(iter) => {
            let mut notes = Vec::new();
            for n in iter {
                notes.push(n.map_err(|e| e.to_string())?);
            }
            Ok(notes)
        }
        Err(_) => {
            let search_pattern = format!("%{}%", query_trimmed);
            let mut stmt = conn.prepare(
                "SELECT id, title, content, note_type, parent_id, created_at, updated_at 
                 FROM Note 
                 WHERE title LIKE ?1 OR content LIKE ?1 
                 ORDER BY updated_at DESC"
            ).map_err(|e| e.to_string())?;
            
            let note_iter = stmt.query_map([&search_pattern], |row| map_row_to_note(row))
                .map_err(|e| e.to_string())?;
            
            let mut notes = Vec::new();
            for n in note_iter {
                notes.push(n.map_err(|e| e.to_string())?);
            }
            Ok(notes)
        }
    }
}

#[tauri::command]
pub fn sync_note_links(
    state: State<'_, DbState>,
    note_id: String,
    content: String,
) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    
    let re = Regex::new(r"\[\[([^\]]+)\]\]").map_err(|e| e.to_string())?;
    let mut unique_titles = std::collections::HashSet::new();
    
    for cap in re.captures_iter(&content) {
        let inner = &cap[1];
        let title = match inner.find('|') {
            Some(idx) => &inner[..idx],
            None => inner
        };
        unique_titles.insert(title.trim().to_string());
    }

    let mut target_ids = Vec::new();
    let now = Utc::now().to_rfc3339();
    
    for title in unique_titles {
        if title.is_empty() { continue; }
        
        let existing_id: Option<i64> = conn.query_row(
            "SELECT id FROM Note WHERE LOWER(title) = LOWER(?) LIMIT 1",
            [&title],
            |row| row.get(0)
        ).ok();

        let target_id = match existing_id {
            Some(id) => id.to_string(),
            None => {
                conn.execute(
                    "INSERT INTO Note (title, content, note_type, created_at, updated_at) VALUES (?1, '', 'standalone', ?2, ?2)",
                    (&title, &now)
                ).map_err(|e| e.to_string())?;
                conn.last_insert_rowid().to_string()
            }
        };
        target_ids.push(target_id);
    }

    conn.execute("DELETE FROM NoteLink WHERE source_id = ?", [&note_id]).map_err(|e| e.to_string())?;
    
    for tid in target_ids {
        let _ = conn.execute(
            "INSERT OR IGNORE INTO NoteLink (source_id, target_id) VALUES (?, ?)",
            (&note_id, &tid)
        );
    }

    Ok(())
}

#[tauri::command]
pub fn get_backlinks(state: State<'_, DbState>, note_id: String) -> Result<Vec<Note>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn.prepare(
        "SELECT Note.id, Note.title, Note.content, Note.note_type, Note.parent_id, Note.created_at, Note.updated_at 
         FROM Note 
         JOIN NoteLink ON NoteLink.source_id = Note.id 
         WHERE NoteLink.target_id = ? 
         ORDER BY Note.updated_at DESC"
    ).map_err(|e| e.to_string())?;

    let note_iter = stmt.query_map([&note_id], |row| map_row_to_note(row))
        .map_err(|e| e.to_string())?;

    let mut notes = Vec::new();
    for n in note_iter {
        notes.push(n.map_err(|e| e.to_string())?);
    }
    Ok(notes)
}

#[tauri::command]
pub fn get_forward_links(state: State<'_, DbState>, note_id: String) -> Result<Vec<Note>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn.prepare(
        "SELECT Note.id, Note.title, Note.content, Note.note_type, Note.parent_id, Note.created_at, Note.updated_at 
         FROM Note 
         JOIN NoteLink ON NoteLink.target_id = Note.id 
         WHERE NoteLink.source_id = ? 
         ORDER BY Note.updated_at DESC"
    ).map_err(|e| e.to_string())?;

    let note_iter = stmt.query_map([&note_id], |row| map_row_to_note(row))
        .map_err(|e| e.to_string())?;

    let mut notes = Vec::new();
    for n in note_iter {
        notes.push(n.map_err(|e| e.to_string())?);
    }
    Ok(notes)
}

#[tauri::command]
pub fn get_graph_data(state: State<'_, DbState>) -> Result<GraphData, String> {
    let conn = state.conn.lock().unwrap();
    
    let mut stmt_nodes = conn.prepare(
        "SELECT id, title, note_type, parent_id FROM Note"
    ).map_err(|e| e.to_string())?;
    
    let node_iter = stmt_nodes.query_map([], |row| {
        let id_int: i64 = row.get(0)?;
        Ok(GraphNode {
            id: id_int.to_string(),
            title: row.get(1)?,
            note_type: row.get(2)?,
            parent_id: row.get(3)?,
        })
    }).map_err(|e| e.to_string())?;

    let mut nodes = Vec::new();
    for n in node_iter {
        nodes.push(n.map_err(|e| e.to_string())?);
    }

    let mut stmt_edges = conn.prepare(
        "SELECT source_id, target_id FROM NoteLink"
    ).map_err(|e| e.to_string())?;
    
    let edge_iter = stmt_edges.query_map([], |row| {
        Ok(GraphEdge {
            source: row.get(0)?,
            target: row.get(1)?,
        })
    }).map_err(|e| e.to_string())?;

    let mut edges = Vec::new();
    for e in edge_iter {
        edges.push(e.map_err(|e| e.to_string())?);
    }

    Ok(GraphData { nodes, edges })
}

#[tauri::command]
pub fn resolve_wiki_link(state: State<'_, DbState>, title: String) -> Result<Option<Note>, String> {
    let conn = state.conn.lock().unwrap();
    let res = conn.query_row(
        "SELECT id, title, content, note_type, parent_id, created_at, updated_at 
         FROM Note 
         WHERE LOWER(title) = LOWER(?) LIMIT 1",
        [&title],
        |row| map_row_to_note(row)
    );

    match res {
        Ok(note) => Ok(Some(note)),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
pub fn save_note_metadata(
    state: State<'_, DbState>,
    note_id: String,
    tags: String,
    status: String,
    confidence: i64,
    linked_subject: Option<String>,
    review_date: Option<String>,
) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    let now = Utc::now().to_rfc3339();

    conn.execute(
        "INSERT INTO NoteMetadata (note_id, tags, status, confidence, linked_subject, review_date, created_at, updated_at) 
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7)
         ON CONFLICT(note_id) DO UPDATE SET 
            tags = excluded.tags,
            status = excluded.status,
            confidence = excluded.confidence,
            linked_subject = excluded.linked_subject,
            review_date = excluded.review_date,
            updated_at = excluded.updated_at",
        (
            &note_id,
            &tags,
            &status,
            &confidence,
            &linked_subject,
            &review_date,
            &now,
        ),
    ).map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
pub fn get_note_metadata(state: State<'_, DbState>, note_id: String) -> Result<Option<NoteMetadata>, String> {
    let conn = state.conn.lock().unwrap();
    let res = conn.query_row(
        "SELECT id, note_id, tags, status, confidence, linked_subject, review_date, created_at, updated_at 
         FROM NoteMetadata 
         WHERE note_id = ?",
        [&note_id],
        |row| {
            let id_int: i64 = row.get(0)?;
            Ok(NoteMetadata {
                id: id_int.to_string(),
                note_id: row.get(1)?,
                tags: row.get(2)?,
                status: row.get(3)?,
                confidence: row.get(4)?,
                linked_subject: row.get(5)?,
                review_date: row.get(6)?,
                created_at: row.get(7)?,
                updated_at: row.get(8)?,
            })
        }
    );

    match res {
        Ok(metadata) => Ok(Some(metadata)),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
pub fn search_notes_by_tag(state: State<'_, DbState>, tag: String) -> Result<Vec<Note>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn.prepare(
        "SELECT DISTINCT Note.id, Note.title, Note.content, Note.note_type, Note.parent_id, Note.created_at, Note.updated_at 
         FROM Note 
         JOIN NoteMetadata ON Note.id = NoteMetadata.note_id, json_each(NoteMetadata.tags) 
         WHERE json_each.value = ?1 
         ORDER BY Note.updated_at DESC"
    ).map_err(|e| e.to_string())?;

    let note_iter = stmt.query_map([&tag], |row| map_row_to_note(row))
        .map_err(|e| e.to_string())?;

    let mut notes = Vec::new();
    for n in note_iter {
        notes.push(n.map_err(|e| e.to_string())?);
    }
    Ok(notes)
}

#[tauri::command]
pub fn search_notes_by_status(state: State<'_, DbState>, status: String) -> Result<Vec<Note>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn.prepare(
        "SELECT Note.id, Note.title, Note.content, Note.note_type, Note.parent_id, Note.created_at, Note.updated_at 
         FROM Note 
         JOIN NoteMetadata ON Note.id = NoteMetadata.note_id 
         WHERE NoteMetadata.status = ?1 
         ORDER BY Note.updated_at DESC"
    ).map_err(|e| e.to_string())?;

    let note_iter = stmt.query_map([&status], |row| map_row_to_note(row))
        .map_err(|e| e.to_string())?;

    let mut notes = Vec::new();
    for n in note_iter {
        notes.push(n.map_err(|e| e.to_string())?);
    }
    Ok(notes)
}

#[tauri::command]
pub fn get_all_tags(state: State<'_, DbState>) -> Result<Vec<String>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn.prepare(
        "SELECT DISTINCT json_each.value 
         FROM NoteMetadata, json_each(NoteMetadata.tags) 
         ORDER BY json_each.value"
    ).map_err(|e| e.to_string())?;

    let tag_iter = stmt.query_map([], |row| row.get::<_, String>(0))
        .map_err(|e| e.to_string())?;

    let mut tags = Vec::new();
    for t in tag_iter {
        tags.push(t.map_err(|e| e.to_string())?);
    }
    Ok(tags)
}
