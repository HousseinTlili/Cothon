use crate::db::DbState;
use chrono::Utc;
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use std::sync::MutexGuard;
use tauri::State;
use uuid::Uuid;

#[derive(Debug, Serialize, Deserialize)]
pub struct CaptureItem {
    pub id: String,
    pub text: String,
    #[serde(rename = "type")]
    pub item_type: String,
    #[serde(rename = "createdAt")]
    pub created_at: String,
    pub triaged: bool,
}

#[tauri::command]
pub fn create_capture_item(
    text: String,
    item_type: String,
    state: State<'_, DbState>,
) -> Result<CaptureItem, String> {
    let conn = state.conn.lock().unwrap();
    let id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();

    conn.execute(
        "INSERT INTO capture_items (id, text, item_type, created_at, triaged) VALUES (?1, ?2, ?3, ?4, 0)",
        rusqlite::params![&id, &text, &item_type, &now],
    )
    .map_err(|e| e.to_string())?;

    Ok(CaptureItem {
        id,
        text,
        item_type,
        created_at: now,
        triaged: false,
    })
}

#[tauri::command]
pub fn get_capture_items(state: State<'_, DbState>) -> Result<Vec<CaptureItem>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn
        .prepare("SELECT id, text, item_type, created_at, triaged FROM capture_items WHERE triaged = 0 ORDER BY created_at DESC")
        .map_err(|e| e.to_string())?;

    let iter = stmt
        .query_map([], |row| {
            Ok(CaptureItem {
                id: row.get(0)?,
                text: row.get(1)?,
                item_type: row.get(2)?,
                created_at: row.get(3)?,
                triaged: row.get::<_, i32>(4)? != 0,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    for i in iter {
        items.push(i.map_err(|e| e.to_string())?);
    }
    Ok(items)
}

#[tauri::command]
pub fn delete_capture_item(id: String, state: State<'_, DbState>) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    conn.execute("DELETE FROM capture_items WHERE id = ?1", [&id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn mark_triaged(id: String, state: State<'_, DbState>) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    conn.execute("UPDATE capture_items SET triaged = 1 WHERE id = ?1", [&id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[derive(Debug, Serialize, Deserialize)]
pub struct TriageSuggestion {
    pub category: String, // task | manga | academic | general
    pub project: Option<String>,
    pub subject: Option<String>,
    pub reason: String,
}

#[tauri::command]
pub async fn triage_capture_text(
    text: String,
    state: State<'_, DbState>,
) -> Result<TriageSuggestion, String> {
    // 1. Fetch preferences
    let (endpoint, model) = {
        let conn = state.conn.lock().unwrap();
        let endpoint = conn.query_row(
            "SELECT value FROM UserPreference WHERE key = 'ollamaEndpoint'",
            [],
            |r| r.get::<_, String>(0)
        ).unwrap_or_else(|_| "http://localhost:11434".to_string());
        
        let model = conn.query_row(
            "SELECT value FROM UserPreference WHERE key = 'ollamaModel'",
            [],
            |r| r.get::<_, String>(0)
        ).unwrap_or_else(|_| "qwen3.5:9b".to_string());
        
        (endpoint, model)
    };

    // Clean JSON quotes
    let endpoint = if endpoint.starts_with('"') && endpoint.ends_with('"') && endpoint.len() >= 2 {
        endpoint[1..endpoint.len()-1].to_string()
    } else {
        endpoint
    };
    let model = if model.starts_with('"') && model.ends_with('"') && model.len() >= 2 {
        model[1..model.len()-1].to_string()
    } else {
        model
    };

    // 2. Fetch Projects and Subjects context
    let (projects, subjects) = {
        let conn = state.conn.lock().unwrap();
        let mut p_stmt = conn.prepare("SELECT name FROM Project WHERE isActive = 1").map_err(|e| e.to_string())?;
        let p_rows = p_stmt.query_map([], |r| r.get::<_, String>(0)).map_err(|e| e.to_string())?;
        let mut p_list = Vec::new();
        for p in p_rows {
            if let Ok(name) = p { p_list.push(name); }
        }

        let mut s_stmt = conn.prepare("SELECT name FROM Subject").map_err(|e| e.to_string())?;
        let s_rows = s_stmt.query_map([], |r| r.get::<_, String>(0)).map_err(|e| e.to_string())?;
        let mut s_list = Vec::new();
        for s in s_rows {
            if let Ok(name) = s { s_list.push(name); }
        }
        (p_list, s_list)
    };

    // 3. Construct LLM prompt
    let prompt = format!(
        "You are an inbox triager for Cothon Life OS. \
         Analyze the following capture text: \"{}\"\n\n\
         Categorize it into one of: 'task' (actions/todos), 'manga' (reading titles/chapters), 'academic' (exams/studies/notes), or 'general' (ideas/uncategorized).\n\n\
         Available projects: {}\n\
         Available academic subjects: {}\n\n\
         Respond with a valid JSON object matching this schema:\n\
         {{\n\
           \"category\": \"task\" | \"manga\" | \"academic\" | \"general\",\n\
           \"project\": \"<project_name_or_null>\",\n\
           \"subject\": \"<subject_name_or_null>\",\n\
           \"reason\": \"<short_explanation_of_why>\"\n\
         }}\n\
         Do NOT include any extra conversational markdown or text, only the JSON block.",
        text,
        projects.join(", "),
        subjects.join(", ")
    );

    // Call Ollama /api/generate
    let client = reqwest::Client::new();
    let url = format!("{}/api/generate", endpoint.trim_end_matches('/'));
    
    let body = serde_json::json!({
        "model": model,
        "prompt": prompt,
        "stream": false,
        "format": "json"
    });

    let resp = client.post(&url)
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("Ollama request failed: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Ollama returned status {}", resp.status()));
    }

    #[derive(Deserialize)]
    struct OllamaResponse {
        response: String,
    }

    let val = resp.json::<OllamaResponse>().await
        .map_err(|e| format!("Failed to parse Ollama response: {e}"))?;

    // Deserialize the JSON string returned by Ollama
    let triage: TriageSuggestion = serde_json::from_str(&val.response)
        .unwrap_or_else(|_| TriageSuggestion {
            category: "general".to_string(),
            project: None,
            subject: None,
            reason: "Failed to parse local LLM suggestion.".to_string(),
        });

    Ok(triage)
}
