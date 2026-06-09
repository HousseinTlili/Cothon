use crate::db::DbState;
use crate::models::note::Note;
use tauri::State;
use chrono::{Utc, Datelike};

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

fn generate_daily_note_markdown(conn: &rusqlite::Connection, date: &str) -> String {
    let naive_date = chrono::NaiveDate::parse_from_str(date, "%Y-%m-%d").unwrap_or_else(|_| chrono::Utc::now().date_naive());
    
    let day_of_week_int = match naive_date.weekday() {
        chrono::Weekday::Sun => 0,
        chrono::Weekday::Mon => 1,
        chrono::Weekday::Tue => 2,
        chrono::Weekday::Wed => 3,
        chrono::Weekday::Thu => 4,
        chrono::Weekday::Fri => 5,
        chrono::Weekday::Sat => 6,
    };

    let mut markdown = format!("# Daily Note — {}\n\n", date);

    // 1. Timetable Slots
    markdown.push_str("## 📅 Today's Schedule\n");
    if let Ok(mut stmt) = conn.prepare(
        "SELECT Subject.name, TimetableSlot.startTime, TimetableSlot.endTime, TimetableSlot.room, TimetableSlot.type 
         FROM TimetableSlot 
         JOIN Subject ON TimetableSlot.subjectId = Subject.id 
         WHERE TimetableSlot.dayOfWeek = ?1 
         ORDER BY TimetableSlot.startTime ASC"
    ) {
        let slots = stmt.query_map([day_of_week_int], |row| {
            let s_name: String = row.get(0)?;
            let start: String = row.get(1)?;
            let end: String = row.get(2)?;
            let room: Option<String> = row.get(3)?;
            let s_type: String = row.get(4)?;
            Ok(format!("- **{} - {}**: {} ({}){}", start, end, s_name, s_type, room.map(|r| format!(" in {}", r)).unwrap_or_default()))
        });
        if let Ok(iter) = slots {
            let mut count = 0;
            for s in iter.flatten() {
                markdown.push_str(&format!("{}\n", s));
                count += 1;
            }
            if count == 0 {
                markdown.push_str("No classes scheduled today.\n");
            }
        }
    }
    markdown.push_str("\n");

    // 2. Revision Queue
    markdown.push_str("## 🧠 Revision Queue\n");
    if let Ok(mut stmt) = conn.prepare(
        "SELECT Subject.name, RevisionBlock.technique, RevisionBlock.startTime 
         FROM RevisionBlock 
         JOIN Subject ON RevisionBlock.subjectId = Subject.id 
         WHERE RevisionBlock.date = ?1 AND RevisionBlock.isCompleted = 0 
         ORDER BY RevisionBlock.startTime ASC"
    ) {
        let revisions = stmt.query_map([date], |row| {
            let s_name: String = row.get(0)?;
            let tech: String = row.get(1)?;
            let start: String = row.get(2)?;
            Ok(format!("- **{}**: Study {} using {} technique", start, s_name, tech))
        });
        if let Ok(iter) = revisions {
            let mut count = 0;
            for r in iter.flatten() {
                markdown.push_str(&format!("{}\n", r));
                count += 1;
            }
            if count == 0 {
                markdown.push_str("No revisions due today.\n");
            }
        }
    }
    markdown.push_str("\n");

    // 3. Active Kanban Tasks
    markdown.push_str("## 📋 Active Tasks\n");
    if let Ok(mut stmt) = conn.prepare(
        "SELECT KanbanCard.title, Project.name, KanbanCard.status 
         FROM KanbanCard 
         JOIN Sprint ON KanbanCard.sprintId = Sprint.id 
         JOIN Project ON Sprint.projectId = Project.id 
         WHERE KanbanCard.status != 'DONE' 
         ORDER BY Project.name ASC"
    ) {
        let cards = stmt.query_map([], |row| {
            let title: String = row.get(0)?;
            let proj_name: String = row.get(1)?;
            let status: String = row.get(2)?;
            Ok(format!("- **[{}]** {} ({})", proj_name, title, status))
        });
        if let Ok(iter) = cards {
            let mut count = 0;
            for c in iter.flatten() {
                markdown.push_str(&format!("{}\n", c));
                count += 1;
            }
            if count == 0 {
                markdown.push_str("No active sprint tasks.\n");
            }
        }
    }
    markdown.push_str("\n");

    // 4. Pending Todos
    markdown.push_str("## ✅ Pending Todos\n");
    if let Ok(mut stmt) = conn.prepare(
        "SELECT title, priority, due_date 
         FROM todos 
         WHERE completed = 0 AND (due_date IS NULL OR due_date <= ?1) 
         ORDER BY priority DESC, due_date ASC"
    ) {
        let todos = stmt.query_map([date], |row| {
            let title: String = row.get(0)?;
            let priority: String = row.get(1)?;
            let due: Option<String> = row.get(2)?;
            let due_text = due.map(|d| format!(" (Due: {})", d)).unwrap_or_default();
            Ok(format!("- [ ] **[{}]** {}{}", priority, title, due_text))
        });
        if let Ok(iter) = todos {
            let mut count = 0;
            for t in iter.flatten() {
                markdown.push_str(&format!("{}\n", t));
                count += 1;
            }
            if count == 0 {
                markdown.push_str("No pending tasks.\n");
            }
        }
    }
    markdown.push_str("\n");

    markdown
}

#[tauri::command]
pub fn get_or_create_daily_note(state: State<'_, DbState>, date: String) -> Result<Note, String> {
    let conn = state.conn.lock().unwrap();
    
    // Check if daily note exists for this date
    let res = conn.query_row(
        "SELECT id, title, content, note_type, parent_id, created_at, updated_at 
         FROM Note 
         WHERE note_type = 'daily' AND title = ?1 LIMIT 1",
        [&date],
        |row| map_row_to_note(row)
    );

    match res {
        Ok(note) => Ok(note),
        Err(rusqlite::Error::QueryReturnedNoRows) => {
            // Create a daily note with auto-populated markdown content
            let content = generate_daily_note_markdown(&conn, &date);
            let now = Utc::now().to_rfc3339();
            
            conn.execute(
                "INSERT INTO Note (title, content, note_type, created_at, updated_at) VALUES (?1, ?2, 'daily', ?3, ?3)",
                (&date, &content, &now)
            ).map_err(|e| e.to_string())?;

            let last_id = conn.last_insert_rowid();
            Ok(Note {
                id: last_id.to_string(),
                title: date,
                content,
                note_type: "daily".to_string(),
                parent_id: None,
                created_at: now.clone(),
                updated_at: now,
            })
        }
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
pub fn get_daily_notes_range(
    state: State<'_, DbState>,
    start_date: String,
    end_date: String,
) -> Result<Vec<Note>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn.prepare(
        "SELECT id, title, content, note_type, parent_id, created_at, updated_at 
         FROM Note 
         WHERE note_type = 'daily' AND title >= ?1 AND title <= ?2 
         ORDER BY title ASC"
    ).map_err(|e| e.to_string())?;

    let note_iter = stmt.query_map([&start_date, &end_date], |row| map_row_to_note(row))
        .map_err(|e| e.to_string())?;

    let mut notes = Vec::new();
    for n in note_iter {
        notes.push(n.map_err(|e| e.to_string())?);
    }
    Ok(notes)
}

#[tauri::command]
pub fn get_daily_note_header_data(
    state: State<'_, DbState>,
    date: String,
) -> Result<serde_json::Value, String> {
    let conn = state.conn.lock().unwrap();
    let naive_date = chrono::NaiveDate::parse_from_str(&date, "%Y-%m-%d")
        .unwrap_or_else(|_| chrono::Utc::now().date_naive());
    
    let day_of_week_int = match naive_date.weekday() {
        chrono::Weekday::Sun => 0,
        chrono::Weekday::Mon => 1,
        chrono::Weekday::Tue => 2,
        chrono::Weekday::Wed => 3,
        chrono::Weekday::Thu => 4,
        chrono::Weekday::Fri => 5,
        chrono::Weekday::Sat => 6,
    };

    // Query Timetable
    let mut timetable_slots = Vec::new();
    if let Ok(mut stmt) = conn.prepare(
        "SELECT TimetableSlot.id, TimetableSlot.subjectId, Subject.name, TimetableSlot.startTime, TimetableSlot.endTime, TimetableSlot.room, TimetableSlot.type, TimetableSlot.instructor 
         FROM TimetableSlot 
         JOIN Subject ON TimetableSlot.subjectId = Subject.id 
         WHERE TimetableSlot.dayOfWeek = ?"
    ) {
        let rows = stmt.query_map([day_of_week_int], |row| {
            Ok(serde_json::json!({
                "id": row.get::<_, String>(0)?,
                "subjectId": row.get::<_, String>(1)?,
                "subjectName": row.get::<_, String>(2)?,
                "startTime": row.get::<_, String>(3)?,
                "endTime": row.get::<_, String>(4)?,
                "room": row.get::<_, Option<String>>(5)?,
                "type": row.get::<_, String>(6)?,
                "instructor": row.get::<_, Option<String>>(7)?,
            }))
        });
        if let Ok(iter) = rows {
            for r in iter.flatten() {
                timetable_slots.push(r);
            }
        }
    }

    // Query Revisions
    let mut revisions_due = Vec::new();
    if let Ok(mut stmt) = conn.prepare(
        "SELECT RevisionBlock.id, RevisionBlock.subjectId, Subject.name, RevisionBlock.technique, RevisionBlock.startTime, RevisionBlock.duration 
         FROM RevisionBlock 
         JOIN Subject ON RevisionBlock.subjectId = Subject.id 
         WHERE RevisionBlock.date = ? AND RevisionBlock.isCompleted = 0"
    ) {
        let rows = stmt.query_map([&date], |row| {
            Ok(serde_json::json!({
                "id": row.get::<_, String>(0)?,
                "subjectId": row.get::<_, String>(1)?,
                "subjectName": row.get::<_, String>(2)?,
                "technique": row.get::<_, String>(3)?,
                "startTime": row.get::<_, String>(4)?,
                "duration": row.get::<_, i32>(5)?,
            }))
        });
        if let Ok(iter) = rows {
            for r in iter.flatten() {
                revisions_due.push(r);
            }
        }
    }

    // Query Kanban Cards
    let mut active_tasks = Vec::new();
    if let Ok(mut stmt) = conn.prepare(
        "SELECT KanbanCard.id, KanbanCard.title, KanbanCard.description, KanbanCard.status, Project.name 
         FROM KanbanCard 
         JOIN Sprint ON KanbanCard.sprintId = Sprint.id 
         JOIN Project ON Sprint.projectId = Project.id 
         WHERE KanbanCard.status != 'DONE'"
    ) {
        let rows = stmt.query_map([], |row| {
            Ok(serde_json::json!({
                "id": row.get::<_, String>(0)?,
                "title": row.get::<_, String>(1)?,
                "description": row.get::<_, Option<String>>(2)?,
                "status": row.get::<_, String>(3)?,
                "projectName": row.get::<_, String>(4)?,
            }))
        });
        if let Ok(iter) = rows {
            for r in iter.flatten() {
                active_tasks.push(r);
            }
        }
    }

    // Query Todos
    let mut pending_todos = Vec::new();
    if let Ok(mut stmt) = conn.prepare(
        "SELECT id, title, completed, priority, due_date 
         FROM todos 
         WHERE completed = 0 AND (due_date IS NULL OR due_date <= ?) 
         ORDER BY priority DESC, due_date ASC"
    ) {
        let rows = stmt.query_map([&date], |row| {
            Ok(serde_json::json!({
                "id": row.get::<_, String>(0)?,
                "title": row.get::<_, String>(1)?,
                "completed": row.get::<_, i32>(2)? == 1,
                "priority": row.get::<_, String>(3)?,
                "dueDate": row.get::<_, Option<String>>(4)?,
            }))
        });
        if let Ok(iter) = rows {
            for r in iter.flatten() {
                pending_todos.push(r);
            }
        }
    }

    Ok(serde_json::json!({
        "timetableSlots": timetable_slots,
        "revisionsDue": revisions_due,
        "activeTasks": active_tasks,
        "pendingTodos": pending_todos,
    }))
}
