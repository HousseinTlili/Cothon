use crate::db::DbState;
use crate::models::canvas::{Canvas, CanvasInput};
use tauri::State;
use chrono::Utc;

fn map_row_to_canvas(row: &rusqlite::Row) -> rusqlite::Result<Canvas> {
    let id_int: i64 = row.get(0)?;
    Ok(Canvas {
        id: id_int.to_string(),
        name: row.get(1)?,
        canvas_data: row.get(2)?,
        parent_type: row.get(3)?,
        parent_id: row.get(4)?,
        created_at: row.get(5)?,
        updated_at: row.get(6)?,
    })
}

#[tauri::command]
pub fn get_canvases(
    state: State<'_, DbState>,
    parent_type: Option<String>,
    parent_id: Option<String>,
) -> Result<Vec<Canvas>, String> {
    let conn = state.conn.lock().unwrap();
    let mut query = "SELECT id, name, canvas_data, parent_type, parent_id, created_at, updated_at FROM Canvas WHERE 1=1".to_string();
    let mut params: Vec<String> = Vec::new();

    if let Some(ref pt) = parent_type {
        query.push_str(" AND parent_type = ?");
        params.push(pt.clone());
    }
    if let Some(ref pid) = parent_id {
        query.push_str(" AND parent_id = ?");
        params.push(pid.clone());
    }
    query.push_str(" ORDER BY updated_at DESC");

    let mut stmt = conn.prepare(&query).map_err(|e| e.to_string())?;
    let rusqlite_params = rusqlite::params_from_iter(params.iter());
    
    let canvas_iter = stmt.query_map(rusqlite_params, |row| {
        map_row_to_canvas(row)
    }).map_err(|e| e.to_string())?;

    let mut canvases = Vec::new();
    for c in canvas_iter {
        canvases.push(c.map_err(|e| e.to_string())?);
    }
    Ok(canvases)
}

#[tauri::command]
pub fn get_canvas(state: State<'_, DbState>, id: String) -> Result<Canvas, String> {
    let conn = state.conn.lock().unwrap();
    let id_int = id.parse::<i64>().map_err(|_| "Invalid canvas ID".to_string())?;
    conn.query_row(
        "SELECT id, name, canvas_data, parent_type, parent_id, created_at, updated_at FROM Canvas WHERE id = ?",
        [id_int],
        |row| map_row_to_canvas(row)
    ).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_canvas(state: State<'_, DbState>, input: CanvasInput) -> Result<Canvas, String> {
    let conn = state.conn.lock().unwrap();
    let now = Utc::now().to_rfc3339();
    let default_data = "{}".to_string();
    
    conn.execute(
        "INSERT INTO Canvas (name, canvas_data, parent_type, parent_id, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        (
            &input.name,
            &default_data,
            &input.parent_type,
            &input.parent_id,
            &now,
            &now,
        ),
    ).map_err(|e| e.to_string())?;

    let last_id = conn.last_insert_rowid();
    
    Ok(Canvas {
        id: last_id.to_string(),
        name: input.name,
        canvas_data: default_data,
        parent_type: input.parent_type,
        parent_id: input.parent_id,
        created_at: now.clone(),
        updated_at: now,
    })
}

#[tauri::command]
pub fn update_canvas(
    state: State<'_, DbState>,
    id: String,
    name: String,
    canvas_data: String,
) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    let id_int = id.parse::<i64>().map_err(|_| "Invalid canvas ID".to_string())?;
    let now = Utc::now().to_rfc3339();

    conn.execute(
        "UPDATE Canvas SET name = ?1, canvas_data = ?2, updated_at = ?3 WHERE id = ?4",
        (&name, &canvas_data, &now, &id_int),
    ).map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
pub fn delete_canvas(state: State<'_, DbState>, id: String) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    let id_int = id.parse::<i64>().map_err(|_| "Invalid canvas ID".to_string())?;
    
    conn.execute("DELETE FROM Canvas WHERE id = ?1", [id_int]).map_err(|e| e.to_string())?;
    Ok(())
}
