use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct SubjectFile {
    pub id: String,
    #[serde(rename = "subjectId")]
    pub subject_id: String,
    #[serde(rename = "fileName")]
    pub file_name: String,
    #[serde(rename = "filePath")]
    pub file_path: String,
    #[serde(rename = "fileType")]
    pub file_type: String,
    pub category: String,
    #[serde(rename = "createdAt")]
    pub created_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SubjectNote {
    pub id: String,
    #[serde(rename = "subjectId")]
    pub subject_id: String,
    pub title: String,
    pub content: String,
    #[serde(rename = "createdAt")]
    pub created_at: String,
    #[serde(rename = "updatedAt")]
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SubjectRevision {
    pub id: String,
    #[serde(rename = "subjectId")]
    pub subject_id: String,
    pub date: String,
    #[serde(rename = "type")]
    pub revision_type: String, // "type" in DB SQLite
    pub status: String,
}
