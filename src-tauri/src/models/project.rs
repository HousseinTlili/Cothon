use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub path: String,
    pub editor_cmd: String,
    pub icon: Option<String>,
    pub color: String,
    pub tech_stack: Option<String>,
    pub is_active: bool,
    pub status: String,
    pub start_date: Option<String>,
    pub hard_deadline: Option<String>,
    pub github_url: Option<String>,
    pub developer_notes: Option<String>,
    pub scratchpad: Option<String>,
    pub last_opened_at: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ProjectInput {
    pub name: String,
    pub description: Option<String>,
    pub path: String,
    pub editor_cmd: Option<String>,
    pub icon: Option<String>,
    pub color: Option<String>,
    pub tech_stack: Option<String>,
    pub status: Option<String>,
    pub start_date: Option<String>,
    pub hard_deadline: Option<String>,
    pub github_url: Option<String>,
    pub developer_notes: Option<String>,
    pub scratchpad: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Sprint {
    pub id: String,
    pub project_id: String,
    pub title: String,
    pub goal: Option<String>,
    pub start_date: String,
    pub end_date: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct SprintInput {
    pub project_id: String,
    pub title: String,
    pub goal: Option<String>,
    pub start_date: String,
    pub end_date: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct KanbanCard {
    pub id: String,
    pub sprint_id: String,
    pub title: String,
    pub description: Option<String>,
    pub status: String,
    pub order: i32,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct KanbanCardInput {
    pub sprint_id: String,
    pub title: String,
    pub description: Option<String>,
    pub status: Option<String>,
    pub order: Option<i32>,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ProjectSession {
    pub id: String,
    pub project_id: String,
    pub start_time: String,
    pub end_time: Option<String>,
}
