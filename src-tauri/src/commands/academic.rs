use crate::db::DbState;
use crate::models::academic::{
    Exam, ExamInput, Subject, SubjectInput, TimetableSlot, TimetableSlotInput,
};
use chrono::Utc;
use tauri::State;
use uuid::Uuid;

// ==========================================
// SUBJECTS
// ==========================================

#[tauri::command]
pub fn get_subjects(state: State<'_, DbState>) -> Result<Vec<Subject>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn
        .prepare("SELECT id, name, code, coefficient, semester, color, createdAt, updatedAt FROM Subject")
        .map_err(|e| {
            eprintln!("get_subjects prepare error: {:?}", e);
            e.to_string()
        })?;

    let subjects_iter = stmt
        .query_map([], |row| {
            Ok(Subject {
                id: row.get(0)?,
                name: row.get(1)?,
                code: row.get(2)?,
                coefficient: row.get(3)?,
                semester: row.get(4)?,
                color: row.get(5)?,
                created_at: row.get(6)?,
                updated_at: row.get(7)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut subjects = Vec::new();
    for s in subjects_iter {
        subjects.push(s.map_err(|e| e.to_string())?);
    }
    Ok(subjects)
}

#[tauri::command]
pub fn add_subject(state: State<'_, DbState>, input: SubjectInput) -> Result<Subject, String> {
    let conn = state.conn.lock().unwrap();
    let id = Uuid::new_v4().to_string();
    // Use ISO-8601 for Prisma compatibility
    let now = Utc::now().to_rfc3339();

    conn.execute(
        "INSERT INTO Subject (id, name, code, coefficient, semester, color, createdAt, updatedAt) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        (
            &id,
            &input.name,
            &input.code,
            &input.coefficient,
            &input.semester,
            &input.color,
            &now,
            &now,
        ),
    )
    .map_err(|e| {
        eprintln!("Add subject error: {:?}", e);
        e.to_string()
    })?;

    println!("Subject added successfully: {}", id);
    Ok(Subject {
        id,
        name: input.name,
        code: input.code,
        coefficient: input.coefficient,
        semester: input.semester,
        color: input.color,
        created_at: now.clone(),
        updated_at: now,
    })
}

#[tauri::command]
pub fn update_subject(
    state: State<'_, DbState>,
    id: String,
    input: SubjectInput,
) -> Result<Subject, String> {
    let conn = state.conn.lock().unwrap();
    let now = Utc::now().to_rfc3339();

    conn.execute(
        "UPDATE Subject SET name = ?1, code = ?2, coefficient = ?3, semester = ?4, color = ?5, updatedAt = ?6 WHERE id = ?7",
        (
            &input.name,
            &input.code,
            &input.coefficient,
            &input.semester,
            &input.color,
            &now,
            &id,
        ),
    )
    .map_err(|e| e.to_string())?;

    // Return the updated row (cheating a bit by returning what we passed + now, ideally we'd re-fetch)
    let mut stmt = conn
        .prepare("SELECT createdAt FROM Subject WHERE id = ?1")
        .map_err(|e| e.to_string())?;
    let created_at: String = stmt
        .query_row([&id], |row| row.get(0))
        .map_err(|e| e.to_string())?;

    Ok(Subject {
        id,
        name: input.name,
        code: input.code,
        coefficient: input.coefficient,
        semester: input.semester,
        color: input.color,
        created_at,
        updated_at: now,
    })
}

#[tauri::command]
pub fn delete_subject(state: State<'_, DbState>, id: String) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    conn.execute("DELETE FROM Subject WHERE id = ?1", [&id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

// ==========================================
// EXAMS
// ==========================================

#[tauri::command]
pub fn get_exams(state: State<'_, DbState>) -> Result<Vec<Exam>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn
        .prepare("SELECT id, subjectId, type, title, date, duration, room, difficulty, notes, isCompleted, score, createdAt, updatedAt FROM Exam")
        .map_err(|e| e.to_string())?;

    let exams_iter = stmt
        .query_map([], |row| {
            Ok(Exam {
                id: row.get(0)?,
                subject_id: row.get(1)?,
                exam_type: row.get(2)?,
                title: row.get(3)?,
                date: row.get(4)?,
                duration: row.get(5)?,
                room: row.get(6)?,
                difficulty: row.get(7)?,
                notes: row.get(8)?,
                is_completed: row.get(9)?,
                score: row.get(10)?,
                created_at: row.get(11)?,
                updated_at: row.get(12)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut exams = Vec::new();
    for e in exams_iter {
        exams.push(e.map_err(|err| err.to_string())?);
    }
    Ok(exams)
}

#[tauri::command]
pub fn add_exam(state: State<'_, DbState>, input: ExamInput) -> Result<Exam, String> {
    let conn = state.conn.lock().unwrap();
    let id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();

    conn.execute(
        "INSERT INTO Exam (id, subjectId, type, title, date, duration, room, difficulty, notes, isCompleted, createdAt, updatedAt) 
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 0, ?10, ?11)",
        (
            &id,
            &input.subject_id,
            &input.exam_type,
            &input.title,
            &input.date,
            &input.duration,
            &input.room,
            &input.difficulty,
            &input.notes,
            &now,
            &now,
        ),
    )
    .map_err(|e| {
        eprintln!("add_exam error: {:?}", e);
        e.to_string()
    })?;

    Ok(Exam {
        id,
        subject_id: input.subject_id,
        exam_type: input.exam_type,
        title: input.title,
        date: input.date,
        duration: input.duration,
        room: input.room,
        difficulty: input.difficulty,
        notes: input.notes,
        is_completed: false,
        score: None,
        created_at: now.clone(),
        updated_at: now,
    })
}

#[tauri::command]
pub fn delete_exam(state: State<'_, DbState>, id: String) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    conn.execute("DELETE FROM Exam WHERE id = ?1", [&id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

// ==========================================
// TIMETABLE SLOTS
// ==========================================

#[tauri::command]
pub fn get_timetable_slots(state: State<'_, DbState>) -> Result<Vec<TimetableSlot>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn
        .prepare("SELECT id, subjectId, dayOfWeek, startTime, endTime, room, type, instructor, createdAt, updatedAt FROM TimetableSlot")
        .map_err(|e| e.to_string())?;

    let iter = stmt
        .query_map([], |row| {
            Ok(TimetableSlot {
                id: row.get(0)?,
                subject_id: row.get(1)?,
                day_of_week: row.get(2)?,
                start_time: row.get(3)?,
                end_time: row.get(4)?,
                room: row.get(5)?,
                slot_type: row.get(6)?,
                instructor: row.get(7)?,
                created_at: row.get(8)?,
                updated_at: row.get(9)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut slots = Vec::new();
    for s in iter {
        slots.push(s.map_err(|e| e.to_string())?);
    }
    Ok(slots)
}

#[tauri::command]
pub fn add_timetable_slot(
    state: State<'_, DbState>,
    input: TimetableSlotInput,
) -> Result<TimetableSlot, String> {
    let conn = state.conn.lock().unwrap();
    let id = Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();

    conn.execute(
        "INSERT INTO TimetableSlot (id, subjectId, dayOfWeek, startTime, endTime, room, type, instructor, createdAt, updatedAt) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)",
        (&id, &input.subject_id, &input.day_of_week, &input.start_time, &input.end_time, &input.room, &input.slot_type, &input.instructor, &now, &now),
    )
    .map_err(|e| { eprintln!("add_timetable_slot error: {:?}", e); e.to_string() })?;

    Ok(TimetableSlot {
        id,
        subject_id: input.subject_id,
        day_of_week: input.day_of_week,
        start_time: input.start_time,
        end_time: input.end_time,
        room: input.room,
        slot_type: input.slot_type,
        instructor: input.instructor,
        created_at: now.clone(),
        updated_at: now,
    })
}

#[tauri::command]
pub fn delete_timetable_slot(state: State<'_, DbState>, id: String) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    conn.execute("DELETE FROM TimetableSlot WHERE id = ?1", [&id])
        .map_err(|e| e.to_string())?;
    Ok(())
}
