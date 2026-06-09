use crate::db::DbState;
use crate::models::template::{Template, TemplateInput};
use tauri::State;
use chrono::Utc;

fn map_row_to_template(row: &rusqlite::Row) -> rusqlite::Result<Template> {
    let id_int: i64 = row.get(0)?;
    Ok(Template {
        id: id_int.to_string(),
        name: row.get(1)?,
        category: row.get(2)?,
        markdown_body: row.get(3)?,
        is_default: row.get::<_, i32>(4)? == 1,
        created_at: row.get(5)?,
        updated_at: row.get(6)?,
    })
}

#[tauri::command]
pub fn get_templates(
    state: State<'_, DbState>,
    category: Option<String>,
) -> Result<Vec<Template>, String> {
    let conn = state.conn.lock().unwrap();
    let mut query = "SELECT id, name, category, markdown_body, is_default, created_at, updated_at FROM Template WHERE 1=1".to_string();
    let mut params: Vec<String> = Vec::new();

    if let Some(ref cat) = category {
        query.push_str(" AND category = ?");
        params.push(cat.clone());
    }
    query.push_str(" ORDER BY name ASC");

    let mut stmt = conn.prepare(&query).map_err(|e| e.to_string())?;
    let rusqlite_params = rusqlite::params_from_iter(params.iter());
    
    let template_iter = stmt.query_map(rusqlite_params, |row| {
        map_row_to_template(row)
    }).map_err(|e| e.to_string())?;

    let mut templates = Vec::new();
    for t in template_iter {
        templates.push(t.map_err(|e| e.to_string())?);
    }
    Ok(templates)
}

#[tauri::command]
pub fn get_template(state: State<'_, DbState>, id: String) -> Result<Template, String> {
    let conn = state.conn.lock().unwrap();
    let id_int = id.parse::<i64>().map_err(|_| "Invalid template ID".to_string())?;
    conn.query_row(
        "SELECT id, name, category, markdown_body, is_default, created_at, updated_at FROM Template WHERE id = ?",
        [id_int],
        |row| map_row_to_template(row)
    ).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_template(state: State<'_, DbState>, input: TemplateInput) -> Result<Template, String> {
    let conn = state.conn.lock().unwrap();
    let now = Utc::now().to_rfc3339();
    
    // Check if name already exists
    let exists: i64 = conn.query_row(
        "SELECT COUNT(*) FROM Template WHERE name = ?",
        [&input.name],
        |row| row.get(0)
    ).unwrap_or(0);
    
    if exists > 0 {
        return Err("A template with this name already exists".to_string());
    }

    conn.execute(
        "INSERT INTO Template (name, category, markdown_body, is_default, created_at, updated_at) VALUES (?1, ?2, ?3, 0, ?4, ?4)",
        (
            &input.name,
            &input.category,
            &input.markdown_body,
            &now,
        ),
    ).map_err(|e| e.to_string())?;

    let last_id = conn.last_insert_rowid();
    
    Ok(Template {
        id: last_id.to_string(),
        name: input.name,
        category: input.category,
        markdown_body: input.markdown_body,
        is_default: false,
        created_at: now.clone(),
        updated_at: now,
    })
}

#[tauri::command]
pub fn update_template(
    state: State<'_, DbState>,
    id: String,
    name: String,
    category: String,
    markdown_body: String,
) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    let id_int = id.parse::<i64>().map_err(|_| "Invalid template ID".to_string())?;
    let now = Utc::now().to_rfc3339();

    // Check if is_default == 1 (prevent editing default templates)
    let is_default: i32 = conn.query_row(
        "SELECT is_default FROM Template WHERE id = ?",
        [id_int],
        |row| row.get(0)
    ).map_err(|e| e.to_string())?;

    if is_default == 1 {
        return Err("Default templates cannot be edited".to_string());
    }

    conn.execute(
        "UPDATE Template SET name = ?1, category = ?2, markdown_body = ?3, updated_at = ?4 WHERE id = ?5",
        (&name, &category, &markdown_body, &now, &id_int),
    ).map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
pub fn delete_template(state: State<'_, DbState>, id: String) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    let id_int = id.parse::<i64>().map_err(|_| "Invalid template ID".to_string())?;
    
    // Check if is_default == 1
    let is_default: i32 = conn.query_row(
        "SELECT is_default FROM Template WHERE id = ?",
        [id_int],
        |row| row.get(0)
    ).map_err(|e| e.to_string())?;

    if is_default == 1 {
        return Err("Default templates cannot be deleted".to_string());
    }

    conn.execute("DELETE FROM Template WHERE id = ?1", [id_int]).map_err(|e| e.to_string())?;
    Ok(())
}
