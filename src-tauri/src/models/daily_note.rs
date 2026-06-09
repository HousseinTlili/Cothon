use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct DailyNoteHeader {
    pub timetable_slots: Vec<serde_json::Value>,
    pub revisions_due: Vec<serde_json::Value>,
    pub active_tasks: Vec<serde_json::Value>,
    pub pending_todos: Vec<serde_json::Value>,
}
