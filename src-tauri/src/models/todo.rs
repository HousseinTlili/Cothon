use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Subtask {
    pub id: String,
    pub title: String,
    pub completed: bool,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct TodoItem {
    pub id: String,
    pub title: String,
    pub completed: bool,
    pub completed_at: Option<String>,
    pub repeat: String,
    pub priority: String,
    pub due_date: Option<String>,
    pub linked_type: Option<String>,
    pub linked_id: Option<String>,
    pub linked_name: Option<String>,
    pub subtasks: Vec<Subtask>,
    pub notes: String,
    pub created_at: String,
    pub updated_at: String,
    pub sort_order: i64,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateTodoInput {
    pub title: String,
    pub repeat: String,
    pub priority: String,
    pub due_date: Option<String>,
    pub linked_type: Option<String>,
    pub linked_id: Option<String>,
    pub linked_name: Option<String>,
    pub subtasks: Vec<Subtask>,
    pub notes: String,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateTodoInput {
    pub title: String,
    pub repeat: String,
    pub priority: String,
    pub due_date: Option<String>,
    pub linked_type: Option<String>,
    pub linked_id: Option<String>,
    pub linked_name: Option<String>,
    pub subtasks: Vec<Subtask>,
    pub notes: String,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResetStatus {
    pub daily_reset: bool,
    pub weekly_reset: bool,
}
