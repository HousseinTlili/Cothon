use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct Subject {
    pub id: String,
    pub name: String,
    pub code: Option<String>,
    pub coefficient: f64,
    pub semester: Option<i32>,
    pub color: String,
    #[serde(rename = "createdAt")]
    pub created_at: String,
    #[serde(rename = "updatedAt")]
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SubjectInput {
    pub name: String,
    pub code: Option<String>,
    pub coefficient: f64,
    pub semester: Option<i32>,
    pub color: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Exam {
    pub id: String,
    #[serde(rename = "subjectId")]
    pub subject_id: String,
    #[serde(rename = "type")]
    pub exam_type: String, // `type` is reserved
    pub title: String,
    pub date: String,
    pub duration: Option<i32>,
    pub room: Option<String>,
    pub difficulty: i32,
    pub notes: Option<String>,
    #[serde(rename = "isCompleted")]
    pub is_completed: bool,
    pub score: Option<f64>,
    #[serde(rename = "createdAt")]
    pub created_at: String,
    #[serde(rename = "updatedAt")]
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ExamInput {
    #[serde(rename = "subjectId")]
    pub subject_id: String,
    #[serde(rename = "type")]
    pub exam_type: String,
    pub title: String,
    pub date: String,
    pub duration: Option<i32>,
    pub room: Option<String>,
    pub difficulty: i32,
    pub notes: Option<String>,
}

// ─── Timetable ───────────────────────────────────────────────────────────────

#[derive(Debug, Serialize, Deserialize)]
pub struct TimetableSlot {
    pub id: String,
    #[serde(rename = "subjectId")]
    pub subject_id: String,
    #[serde(rename = "dayOfWeek")]
    pub day_of_week: i32, // 0=Sun … 6=Sat  (but ESPRIT: 1=Mon … 5=Fri)
    #[serde(rename = "startTime")]
    pub start_time: String, // "08:30"
    #[serde(rename = "endTime")]
    pub end_time: String, // "10:00"
    pub room: Option<String>,
    #[serde(rename = "type")]
    pub slot_type: String, // COURSE | LAB | TD
    pub instructor: Option<String>,
    #[serde(rename = "createdAt")]
    pub created_at: String,
    #[serde(rename = "updatedAt")]
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct TimetableSlotInput {
    #[serde(rename = "subjectId")]
    pub subject_id: String,
    #[serde(rename = "dayOfWeek")]
    pub day_of_week: i32,
    #[serde(rename = "startTime")]
    pub start_time: String,
    #[serde(rename = "endTime")]
    pub end_time: String,
    pub room: Option<String>,
    #[serde(rename = "type")]
    pub slot_type: String,
    pub instructor: Option<String>,
}

// ─── Revision Block ───────────────────────────────────────────────────────────

#[derive(Debug, Serialize, Deserialize)]
pub struct RevisionBlock {
    pub id: String,
    #[serde(rename = "subjectId")]
    pub subject_id: String,
    #[serde(rename = "examId")]
    pub exam_id: Option<String>,
    pub date: String,
    #[serde(rename = "startTime")]
    pub start_time: String,
    pub duration: i32,
    pub technique: String,
    #[serde(rename = "easeFactor")]
    pub ease_factor: f64,
    pub interval: i32,
    pub repetition: i32,
    pub quality: Option<i32>,
    #[serde(rename = "isCompleted")]
    pub is_completed: bool,
    #[serde(rename = "createdAt")]
    pub created_at: String,
    #[serde(rename = "updatedAt")]
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct RevisionBlockInput {
    #[serde(rename = "subjectId")]
    pub subject_id: String,
    #[serde(rename = "examId")]
    pub exam_id: Option<String>,
    pub date: String,
    #[serde(rename = "startTime")]
    pub start_time: String,
    pub duration: i32,
    pub technique: String,
}
