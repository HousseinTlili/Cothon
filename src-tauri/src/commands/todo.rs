use crate::db::DbState;
use crate::models::todo::{CreateTodoInput, ResetStatus, TodoItem, UpdateTodoInput};
use chrono::{Datelike, Utc};
use tauri::State;
use uuid::Uuid;

#[tauri::command]
pub fn get_todos(state: State<'_, DbState>) -> Result<Vec<TodoItem>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn.prepare("SELECT id, title, completed, completed_at, repeat, priority, due_date, linked_type, linked_id, linked_name, subtasks, notes, created_at, updated_at, sort_order FROM todos ORDER BY sort_order ASC").map_err(|e| e.to_string())?;
    
    let todos_iter = stmt.query_map([], |row| {
        let subtasks_str: String = row.get(10)?;
        let subtasks = serde_json::from_str(&subtasks_str).unwrap_or_else(|_| vec![]);
        
        Ok(TodoItem {
            id: row.get(0)?,
            title: row.get(1)?,
            completed: row.get::<_, i32>(2)? == 1,
            completed_at: row.get(3)?,
            repeat: row.get(4)?,
            priority: row.get(5)?,
            due_date: row.get(6)?,
            linked_type: row.get(7)?,
            linked_id: row.get(8)?,
            linked_name: row.get(9)?,
            subtasks,
            notes: row.get(11)?,
            created_at: row.get(12)?,
            updated_at: row.get(13)?,
            sort_order: row.get(14)?
        })
    }).map_err(|e| e.to_string())?;

    let mut todos = Vec::new();
    for t in todos_iter {
        todos.push(t.map_err(|e| e.to_string())?);
    }
    Ok(todos)
}

#[tauri::command]
pub fn create_todo(state: State<'_, DbState>, input: CreateTodoInput) -> Result<TodoItem, String> {
    let conn = state.conn.lock().unwrap();
    let id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();
    let subtasks_str = serde_json::to_string(&input.subtasks).unwrap_or_else(|_| "[]".to_string());
    
    let max_sort: i64 = conn.query_row("SELECT COALESCE(MAX(sort_order), 0) FROM todos", [], |row| row.get(0)).unwrap_or(0);
    let next_sort = max_sort + 1;

    conn.execute(
        "INSERT INTO todos (id, title, completed, repeat, priority, due_date, linked_type, linked_id, linked_name, subtasks, notes, created_at, updated_at, sort_order) VALUES (?1, ?2, 0, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
        (
            &id, &input.title, &input.repeat, &input.priority, &input.due_date,
            &input.linked_type, &input.linked_id, &input.linked_name, &subtasks_str,
            &input.notes, &now, &now, &next_sort
        )
    ).map_err(|e| e.to_string())?;

    Ok(TodoItem {
        id,
        title: input.title,
        completed: false,
        completed_at: None,
        repeat: input.repeat,
        priority: input.priority,
        due_date: input.due_date,
        linked_type: input.linked_type,
        linked_id: input.linked_id,
        linked_name: input.linked_name,
        subtasks: input.subtasks,
        notes: input.notes,
        created_at: now.clone(),
        updated_at: now,
        sort_order: next_sort,
    })
}

#[tauri::command]
pub fn update_todo(state: State<'_, DbState>, id: String, input: UpdateTodoInput) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    let now = Utc::now().to_rfc3339();
    let subtasks_str = serde_json::to_string(&input.subtasks).unwrap_or_else(|_| "[]".to_string());

    conn.execute(
        "UPDATE todos SET title = ?1, repeat = ?2, priority = ?3, due_date = ?4, linked_type = ?5, linked_id = ?6, linked_name = ?7, subtasks = ?8, notes = ?9, updated_at = ?10 WHERE id = ?11",
        (
            &input.title, &input.repeat, &input.priority, &input.due_date, 
            &input.linked_type, &input.linked_id, &input.linked_name, 
            &subtasks_str, &input.notes, &now, &id
        )
    ).map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
pub fn delete_todo(state: State<'_, DbState>, id: String) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    conn.execute("DELETE FROM todos WHERE id = ?1", [&id]).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn toggle_todo(state: State<'_, DbState>, id: String) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    
    let current_completed: i32 = conn.query_row("SELECT completed FROM todos WHERE id = ?1", [&id], |row| row.get(0)).map_err(|e| e.to_string())?;
    
    let now = Utc::now().to_rfc3339();
    if current_completed == 0 {
        conn.execute("UPDATE todos SET completed = 1, completed_at = ?1, updated_at = ?1 WHERE id = ?2", [&now, &id]).map_err(|e| e.to_string())?;
    } else {
        conn.execute("UPDATE todos SET completed = 0, completed_at = NULL, updated_at = ?1 WHERE id = ?2", [&now, &id]).map_err(|e| e.to_string())?;
    }
    
    Ok(())
}

#[tauri::command]
pub fn reorder_todos(state: State<'_, DbState>, ids: Vec<String>) -> Result<(), String> {
    let mut conn = state.conn.lock().unwrap();
    let tx = conn.transaction().map_err(|e| e.to_string())?;
    
    for (i, id) in ids.iter().enumerate() {
        tx.execute("UPDATE todos SET sort_order = ?1 WHERE id = ?2", (i as i64, id)).map_err(|e| e.to_string())?;
    }
    
    tx.commit().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn reset_daily_todos(state: State<'_, DbState>) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    conn.execute("UPDATE todos SET completed = 0, completed_at = NULL WHERE repeat = 'daily'", []).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn reset_weekly_todos(state: State<'_, DbState>) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    conn.execute("UPDATE todos SET completed = 0, completed_at = NULL WHERE repeat = 'weekly'", []).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn check_and_reset_todos(state: State<'_, DbState>) -> Result<ResetStatus, String> {
    let conn = state.conn.lock().unwrap();
    
    let today = Utc::now().date_naive();
    let today_str = today.format("%Y-%m-%d").to_string();
    
    let days_from_monday = today.weekday().num_days_from_monday();
    let last_monday = today - chrono::Duration::days(days_from_monday as i64);
    let last_monday_str = last_monday.format("%Y-%m-%d").to_string();
    
    let last_reset_daily: String = conn.query_row("SELECT value FROM settings WHERE key = 'last_reset_daily'", [], |row| row.get(0)).unwrap_or_else(|_| "".to_string());
    let last_reset_weekly: String = conn.query_row("SELECT value FROM settings WHERE key = 'last_reset_weekly'", [], |row| row.get(0)).unwrap_or_else(|_| "".to_string());
    
    let mut status = ResetStatus { daily_reset: false, weekly_reset: false };
    
    if last_reset_daily < today_str {
        conn.execute("UPDATE todos SET completed = 0, completed_at = NULL WHERE repeat = 'daily'", []).map_err(|e| e.to_string())?;
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('last_reset_daily', ?1)", [&today_str]).map_err(|e| e.to_string())?;
        status.daily_reset = true;
    }
    
    if last_reset_weekly < last_monday_str {
        conn.execute("UPDATE todos SET completed = 0, completed_at = NULL WHERE repeat = 'weekly'", []).map_err(|e| e.to_string())?;
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('last_reset_weekly', ?1)", [&last_monday_str]).map_err(|e| e.to_string())?;
        status.weekly_reset = true;
    }
    
    Ok(status)
}
