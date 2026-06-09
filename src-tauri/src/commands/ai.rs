use crate::db::DbState;
use serde::{Deserialize, Serialize};
use tauri::State;
use uuid::Uuid;

const CHUNK_WORD_LIMIT: usize = 600;
const OVERLAP_WORDS: usize = 60;

// ─── Internal structs ─────────────────────────────────────────────────────────

#[derive(Debug)]
struct PdfChunk {
    id: String,
    pdf_id: String,
    page_start: i32,
    page_end: i32,
    content: String,
}

// ─── Chat Completion API types ───────────────────────────────────────────────

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct GroqMessage {
    pub role: String,
    pub content: String,
}

#[derive(Serialize)]
struct GroqRequest {
    model: String,
    messages: Vec<GroqMessage>,
    temperature: f32,
    max_tokens: u32,
}

#[derive(Deserialize)]
struct GroqChoice {
    message: GroqChoiceMessage,
}

#[derive(Deserialize)]
struct GroqChoiceMessage {
    content: String,
}

#[derive(Deserialize)]
struct GroqResponse {
    choices: Vec<GroqChoice>,
}

// ─── Helpers: Database preferences query ──────────────────────────────────────

fn get_preference(conn: &rusqlite::Connection, key: &str, default: &str) -> String {
    conn.query_row(
        "SELECT value FROM UserPreference WHERE key = ?1",
        [key],
        |row| row.get::<_, String>(0),
    )
    .unwrap_or_else(|_| default.to_string())
}

// ─── Helper: chunk text with overlap ─────────────────────────────────────────

fn chunk_text(text: &str, page: i32) -> Vec<(i32, i32, String)> {
    let words: Vec<&str> = text.split_whitespace().collect();
    let mut chunks: Vec<(i32, i32, String)> = Vec::new();
    let mut start = 0;

    while start < words.len() {
        let end = (start + CHUNK_WORD_LIMIT).min(words.len());
        let chunk_text = words[start..end].join(" ");
        chunks.push((page, page, chunk_text));
        if end >= words.len() {
            break;
        }
        start = end.saturating_sub(OVERLAP_WORDS);
    }
    chunks
}

// ─── Helper: keyword relevance score ─────────────────────────────────────────

fn relevance_score(chunk: &str, question: &str) -> usize {
    let chunk_lower = chunk.to_lowercase();
    let question_lower = question.to_lowercase();

    // Remove common stop words
    let stop_words = ["the", "a", "an", "is", "it", "in", "on", "of", "to", "and", "or", "what", "how", "why", "when", "where", "does", "do", "be", "are", "was", "were", "has", "have"];

    let question_words: Vec<&str> = question_lower
        .split_whitespace()
        .filter(|w| !stop_words.contains(w) && w.len() > 2)
        .collect();

    // Count matching word occurrences
    let mut score = 0usize;
    for word in &question_words {
        let count = chunk_lower.matches(*word).count();
        score += count;
    }
    score
}

// ─── Helper: call dynamic LLM API ─────────────────────────────────────────────

async fn call_llm(
    messages: Vec<GroqMessage>,
    provider: String,
    endpoint: String,
    model: String,
    api_key: String,
) -> Result<String, String> {
    let client = reqwest::Client::new();

    let body = GroqRequest {
        model: model.clone(),
        messages,
        temperature: 0.3,
        max_tokens: 1500,
    };

    let url = if provider == "groq" {
        "https://api.groq.com/openai/v1/chat/completions".to_string()
    } else {
        let base = endpoint.trim_end_matches('/');
        format!("{}/v1/chat/completions", base)
    };

    let mut req = client.post(&url).json(&body);

    if provider == "groq" {
        req = req.bearer_auth(api_key);
    }

    let resp = req.send().await.map_err(|e| format!("Network error: {e}"))?;

    if !resp.status().is_success() {
        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();
        return Err(format!("LLM Provider error {status}: {text}"));
    }

    let llm_resp: GroqResponse = resp.json().await.map_err(|e| format!("Parse error: {e}"))?;

    llm_resp
        .choices
        .into_iter()
        .next()
        .map(|c| c.message.content)
        .ok_or_else(|| "No response from LLM".to_string())
}

// ─── Cosine Similarity and Embedding Helpers ─────────────────────────────────

fn cosine_similarity(a: &[f32], b: &[f32]) -> f32 {
    if a.len() != b.len() || a.is_empty() {
        return 0.0;
    }
    let mut dot_product = 0.0;
    let mut norm_a = 0.0;
    let mut norm_b = 0.0;
    for i in 0..a.len() {
        dot_product += a[i] * b[i];
        norm_a += a[i] * a[i];
        norm_b += b[i] * b[i];
    }
    if norm_a == 0.0 || norm_b == 0.0 {
        return 0.0;
    }
    dot_product / (norm_a.sqrt() * norm_b.sqrt())
}

async fn generate_embedding(text: &str, endpoint: &str, model: &str) -> Option<Vec<f32>> {
    let client = reqwest::Client::new();
    let url = format!("{}/api/embed", endpoint.trim_end_matches('/'));
    
    let body = serde_json::json!({
        "model": model,
        "input": text
    });

    let resp = client.post(&url).json(&body).send().await.ok()?;
    if resp.status().is_success() {
        #[derive(Deserialize)]
        struct EmbedResponse {
            embeddings: Option<Vec<Vec<f32>>>,
            embedding: Option<Vec<f32>>,
        }
        if let Ok(res) = resp.json::<EmbedResponse>().await {
            if let Some(mut embeds) = res.embeddings {
                if !embeds.is_empty() {
                    return Some(embeds.remove(0));
                }
            }
            if let Some(embed) = res.embedding {
                return Some(embed);
            }
        }
    }
    None
}

// ─── Command 1: Extract and cache PDF chunks ──────────────────────────────────

#[tauri::command]
pub async fn extract_pdf_chunks(
    pdf_id: String,
    file_path: String,
    state: State<'_, DbState>,
) -> Result<usize, String> {
    // Check if already cached
    {
        let conn = state.conn.lock().unwrap();
        let count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM PdfChunk WHERE pdfId = ?1",
                [&pdf_id],
                |row| row.get(0),
            )
            .unwrap_or(0);

        if count > 0 {
            return Ok(count as usize);
        }
    }

    // Extract text using pdf-extract
    let output = pdf_extract::extract_text(&file_path)
        .map_err(|e| format!("PDF extraction failed: {e}"))?;

    // Split by form feed (page break) — pdf-extract uses \x0c
    let pages: Vec<&str> = output.split('\x0c').collect();

    let mut all_chunks: Vec<PdfChunk> = Vec::new();
    for (i, page_text) in pages.iter().enumerate() {
        let page_num = i as i32 + 1;
        let trimmed = page_text.trim();
        if trimmed.is_empty() {
            continue;
        }
        for (ps, pe, text) in chunk_text(trimmed, page_num) {
            if text.split_whitespace().count() < 20 {
                continue; // skip tiny fragments
            }
            all_chunks.push(PdfChunk {
                id: Uuid::new_v4().to_string(),
                pdf_id: pdf_id.clone(),
                page_start: ps,
                page_end: pe,
                content: text,
            });
        }
    }

    let total = all_chunks.len();

    // Get preference for Ollama endpoint and embedding model to generate embeddings
    let (endpoint, embed_model) = {
        let conn = state.conn.lock().unwrap();
        (
            get_preference(&conn, "ollamaEndpoint", "http://localhost:11434"),
            get_preference(&conn, "ollamaEmbeddingModel", "nomic-embed-text"),
        )
    };

    // Generate embeddings for all chunks in memory first, without locking the DB during awaits
    let mut chunk_embeddings = Vec::new();
    for chunk in &all_chunks {
        let embedding_opt = generate_embedding(&chunk.content, &endpoint, &embed_model).await;
        let embedding_str = embedding_opt.map(|v| serde_json::to_string(&v).unwrap_or_default());
        chunk_embeddings.push(embedding_str);
    }

    // Insert into DB in a single block without any await calls
    {
        let conn = state.conn.lock().unwrap();
        for (chunk, emb_str) in all_chunks.iter().zip(chunk_embeddings.iter()) {
            conn.execute(
                "INSERT INTO PdfChunk (id, pdfId, pageStart, pageEnd, content, embedding) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                rusqlite::params![
                    &chunk.id,
                    &chunk.pdf_id,
                    &chunk.page_start,
                    &chunk.page_end,
                    &chunk.content,
                    emb_str
                ],
            )
            .map_err(|e| format!("DB insert error: {e}"))?;
        }
    }

    Ok(total)
}

// ─── Command 2: Ask AI about the PDF ─────────────────────────────────────────

#[tauri::command]
pub async fn ask_pdf_ai(
    pdf_id: String,
    question: String,
    state: State<'_, DbState>,
) -> Result<String, String> {
    // 1. Load preferences
    let (provider, endpoint, model, api_key, embed_model) = {
        let conn = state.conn.lock().unwrap();
        let provider = get_preference(&conn, "aiProvider", "ollama");
        let endpoint = get_preference(&conn, "ollamaEndpoint", "http://localhost:11434");
        let model = get_preference(&conn, "ollamaModel", "qwen3.5:9b");
        let api_key = get_preference(&conn, "groqApiKey", "");
        let embed_model = get_preference(&conn, "ollamaEmbeddingModel", "nomic-embed-text");
        (provider, endpoint, model, api_key, embed_model)
    };

    // 2. Load PDF chunks including potential vector embeddings
    let chunks: Vec<(String, i32, Option<String>)> = {
        let conn = state.conn.lock().unwrap();
        let mut stmt = conn
            .prepare("SELECT content, pageStart, embedding FROM PdfChunk WHERE pdfId = ?1")
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map([&pdf_id], |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, i32>(1)?,
                    row.get::<_, Option<String>>(2)?,
                ))
            })
            .map_err(|e| e.to_string())?;

        rows.filter_map(|r| r.ok()).collect()
    };

    if chunks.is_empty() {
        return Err("No chunks found for this PDF. Please wait for extraction to complete.".to_string());
    }

    // Try generating vector embedding for user query
    let question_embedding = generate_embedding(&question, &endpoint, &embed_model).await;
    let mut scored: Vec<(usize, f32, &str, i32)> = Vec::new();

    if let Some(q_emb) = &question_embedding {
        let mut all_have_embeddings = true;
        let mut temp_scored = Vec::new();

        for (i, (text, page, emb_str_opt)) in chunks.iter().enumerate() {
            if let Some(emb_str) = emb_str_opt {
                if let Ok(emb) = serde_json::from_str::<Vec<f32>>(emb_str) {
                    let score = cosine_similarity(&q_emb, &emb);
                    temp_scored.push((i, score, text.as_str(), *page));
                    continue;
                }
            }
            all_have_embeddings = false;
            break;
        }

        if all_have_embeddings {
            scored = temp_scored;
            // Sort by descending similarity score
            scored.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal));
        }
    }

    // Fallback: keyword relevance scoring
    if scored.is_empty() {
        scored = chunks
            .iter()
            .enumerate()
            .map(|(i, (text, page, _))| {
                let score = relevance_score(text, &question) as f32;
                (i, score, text.as_str(), *page)
            })
            .collect();
        scored.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal));
    }

    // Take top-4 relevant + top-2 document-start chunks for grounding
    let top_relevant: Vec<(&str, i32)> = scored.iter()
        .take(4)
        .map(|(_, _, t, p)| (*t, *p))
        .collect();

    // Document-start chunks for base context
    let base: Vec<(&str, i32)> = chunks.iter()
        .take(2)
        .map(|(t, p, _)| (t.as_str(), *p))
        .collect();

    // Merge unique chunks
    let mut context_parts: Vec<String> = Vec::new();
    for (text, page) in base.iter().chain(top_relevant.iter()) {
        let entry = format!("[Page {page}]\n{text}");
        if !context_parts.contains(&entry) {
            context_parts.push(entry);
        }
    }
    let context = context_parts.join("\n\n---\n\n");

    let system = "You are a focused study assistant helping an engineering student understand their lecture materials. \
        Answer the question using ONLY the provided document context. \
        Be concise and precise. Use bullet points where helpful. \
        If the answer is not in the provided context, explicitly say 'This topic is not covered in the provided sections of this document.'";

    let user_prompt = format!("Document Context:\n{context}\n\n---\n\nQuestion: {question}");

    let messages = vec![
        GroqMessage { role: "system".to_string(), content: system.to_string() },
        GroqMessage { role: "user".to_string(), content: user_prompt },
    ];

    call_llm(messages, provider, endpoint, model, api_key).await
}

// ─── Command 3: Summarize PDF ─────────────────────────────────────────────────

#[tauri::command]
pub async fn summarize_pdf(
    pdf_id: String,
    state: State<'_, DbState>,
) -> Result<String, String> {
    // 1. Load preferences
    let (provider, endpoint, model, api_key) = {
        let conn = state.conn.lock().unwrap();
        let provider = get_preference(&conn, "aiProvider", "ollama");
        let endpoint = get_preference(&conn, "ollamaEndpoint", "http://localhost:11434");
        let model = get_preference(&conn, "ollamaModel", "qwen3.5:9b");
        let api_key = get_preference(&conn, "groqApiKey", "");
        (provider, endpoint, model, api_key)
    };

    // Grab the first 6 chunks — the document intro
    let chunks: Vec<String> = {
        let conn = state.conn.lock().unwrap();
        let mut stmt = conn
            .prepare("SELECT content FROM PdfChunk WHERE pdfId = ?1 ORDER BY pageStart ASC LIMIT 6")
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map([&pdf_id], |row| row.get::<_, String>(0))
            .map_err(|e| e.to_string())?;

        rows.filter_map(|r| r.ok()).collect()
    };

    if chunks.is_empty() {
        return Err("No content found. Please wait for PDF extraction to complete.".to_string());
    }

    let context = chunks.join("\n\n---\n\n");

    let system = "You are an expert academic summarizer. Your job is to create structured, concise summaries of lecture materials for engineering students.";
    let user_prompt = format!(
        "Summarize the following lecture document content with:\n\
        - A one-sentence overview\n\
        - 5-8 key bullet points covering the main topics\n\
        - Any important formulas, algorithms, or definitions mentioned\n\n\
        Document Content:\n{context}"
    );

    let messages = vec![
        GroqMessage { role: "system".to_string(), content: system.to_string() },
        GroqMessage { role: "user".to_string(), content: user_prompt },
    ];

    call_llm(messages, provider, endpoint, model, api_key).await
}

// ─── Command 4: Generate flashcards ──────────────────────────────────────────

#[tauri::command]
pub async fn generate_flashcards(
    pdf_id: String,
    state: State<'_, DbState>,
) -> Result<String, String> {
    // 1. Load preferences
    let (provider, endpoint, model, api_key) = {
        let conn = state.conn.lock().unwrap();
        let provider = get_preference(&conn, "aiProvider", "ollama");
        let endpoint = get_preference(&conn, "ollamaEndpoint", "http://localhost:11434");
        let model = get_preference(&conn, "ollamaModel", "qwen3.5:9b");
        let api_key = get_preference(&conn, "groqApiKey", "");
        (provider, endpoint, model, api_key)
    };

    // Pick 5 chunks spread through the document
    let chunks: Vec<String> = {
        let conn = state.conn.lock().unwrap();
        let mut stmt = conn
            .prepare("SELECT content FROM PdfChunk WHERE pdfId = ?1 ORDER BY RANDOM() LIMIT 5")
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map([&pdf_id], |row| row.get::<_, String>(0))
            .map_err(|e| e.to_string())?;

        rows.filter_map(|r| r.ok()).collect()
    };

    if chunks.is_empty() {
        return Err("No content found. Please wait for PDF extraction to complete.".to_string());
    }

    let context = chunks.join("\n\n---\n\n");

    let system = "You are an expert flashcard generator for engineering students. Create high-quality study flashcards.";
    let user_prompt = format!(
        "Create exactly 8 flashcards from the following lecture content.\n\
        Format each flashcard as:\n\
        Q: [question]\n\
        A: [concise answer]\n\n\
        Focus on definitions, formulas, algorithms, and key concepts.\n\n\
        Content:\n{context}"
    );

    let messages = vec![
        GroqMessage { role: "system".to_string(), content: system.to_string() },
        GroqMessage { role: "user".to_string(), content: user_prompt },
    ];

    call_llm(messages, provider, endpoint, model, api_key).await
}

// ─── Command 5: Ask General AI Assistant (with Workspace Context) ─────────────

#[tauri::command]
pub async fn ask_general_ai(
    history: Vec<GroqMessage>,
    state: State<'_, DbState>,
) -> Result<String, String> {
    // 1. Fetch preferences
    let (provider, endpoint, model, api_key) = {
        let conn = state.conn.lock().unwrap();
        let provider = get_preference(&conn, "aiProvider", "ollama");
        let endpoint = get_preference(&conn, "ollamaEndpoint", "http://localhost:11434");
        let model = get_preference(&conn, "ollamaModel", "qwen3.5:9b");
        let api_key = get_preference(&conn, "groqApiKey", "");
        (provider, endpoint, model, api_key)
    };

    // 2. Fetch Cothon metrics and details for grounding
    let (stats_context, detail_context) = {
        let conn = state.conn.lock().unwrap();
        
        let projects_count: i64 = conn.query_row("SELECT COUNT(*) FROM Project WHERE isActive = 1", [], |r| r.get(0)).unwrap_or(0);
        let exams_count: i64 = conn.query_row("SELECT COUNT(*) FROM Exam WHERE isCompleted = 0", [], |r| r.get(0)).unwrap_or(0);
        let todos_count: i64 = conn.query_row("SELECT COUNT(*) FROM todos WHERE completed = 0", [], |r| r.get(0)).unwrap_or(0);
        let manga_count: i64 = conn.query_row("SELECT COUNT(*) FROM Manga WHERE status = 'READING'", [], |r| r.get(0)).unwrap_or(0);
        let anime_count: i64 = conn.query_row("SELECT COUNT(*) FROM Anime WHERE status = 'WATCHING'", [], |r| r.get(0)).unwrap_or(0);
        let series_count: i64 = conn.query_row("SELECT COUNT(*) FROM Series WHERE status = 'WATCHING'", [], |r| r.get(0)).unwrap_or(0);
        let playlists_count: i64 = conn.query_row("SELECT COUNT(*) FROM Playlist", [], |r| r.get(0)).unwrap_or(0);
        let tracks_count: i64 = conn.query_row("SELECT COUNT(*) FROM Track", [], |r| r.get(0)).unwrap_or(0);
        let notes_count: i64 = conn.query_row("SELECT COUNT(*) FROM Note", [], |r| r.get(0)).unwrap_or(0);
        let books_count: i64 = conn.query_row("SELECT COUNT(*) FROM Book", [], |r| r.get(0)).unwrap_or(0);
        let canvas_count: i64 = conn.query_row("SELECT COUNT(*) FROM Canvas", [], |r| r.get(0)).unwrap_or(0);
        let revisions_count: i64 = conn.query_row("SELECT COUNT(*) FROM RevisionBlock WHERE isCompleted = 0", [], |r| r.get(0)).unwrap_or(0);
        let focus_sessions_count: i64 = conn.query_row("SELECT COUNT(*) FROM FocusSession WHERE status = 'completed'", [], |r| r.get(0)).unwrap_or(0);
        
        let stats = format!(
            "App Workspace Status Counts:\n\
             - Active projects: {}\n\
             - Upcoming exams: {}\n\
             - Uncompleted tasks: {}\n\
             - Manga reading: {}\n\
             - Anime watching: {}\n\
             - Series watching: {}\n\
             - Playlists: {}\n\
             - Imported tracks: {}\n\
             - Total notes: {}\n\
             - Books in vault: {}\n\
             - Canvas boards: {}\n\
             - Scheduled revisions: {}\n\
             - Completed focus sessions: {}",
            projects_count, exams_count, todos_count, manga_count, anime_count, series_count, playlists_count, tracks_count,
            notes_count, books_count, canvas_count, revisions_count, focus_sessions_count
        );

        // Fetch Subjects
        let mut subjects_str = String::from("Existing Subjects:\n");
        if let Ok(mut stmt) = conn.prepare("SELECT id, name, code, color FROM Subject") {
            if let Ok(rows) = stmt.query_map([], |row| Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?, row.get::<_, Option<String>>(2)?, row.get::<_, String>(3)?))) {
                for r in rows.flatten() {
                    subjects_str.push_str(&format!("  - [{}] {} (Code: {}, Color: {})\n", r.0, r.1, r.2.unwrap_or_default(), r.3));
                }
            }
        }

        // Fetch Active Projects with details (limit to 5)
        let mut projects_str = String::from("Existing Projects:\n");
        if let Ok(mut stmt) = conn.prepare("SELECT id, name, description, techStack, status, path FROM Project WHERE isActive = 1 LIMIT 5") {
            if let Ok(rows) = stmt.query_map([], |row| Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, Option<String>>(2)?,
                row.get::<_, Option<String>>(3)?,
                row.get::<_, String>(4)?,
                row.get::<_, String>(5)?
            ))) {
                for r in rows.flatten() {
                    projects_str.push_str(&format!(
                        "  - [{}] {} (Status: {}, Path: {})\n    Description: {}\n    Tech Stack: {}\n",
                        r.0, r.1, r.4, r.5,
                        r.2.unwrap_or_else(|| "None".to_string()),
                        r.3.unwrap_or_else(|| "[]".to_string())
                    ));
                }
            }
        }

        // Fetch Upcoming Exams (limit to 10)
        let mut exams_str = String::from("Upcoming Exams:\n");
        if let Ok(mut stmt) = conn.prepare("SELECT Exam.id, Exam.title, Exam.date, Subject.name FROM Exam LEFT JOIN Subject ON Exam.subjectId = Subject.id WHERE Exam.isCompleted = 0 ORDER BY Exam.date ASC LIMIT 10") {
            if let Ok(rows) = stmt.query_map([], |row| Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?, row.get::<_, String>(2)?, row.get::<_, Option<String>>(3)?))) {
                for r in rows.flatten() {
                    exams_str.push_str(&format!("  - [{}] {} on {} (Subject: {})\n", r.0, r.1, r.2, r.3.unwrap_or_else(|| "None".to_string())));
                }
            }
        }

        // Fetch Active Tasks with detailed context (limit to 10)
        let mut todos_str = String::from("Active Tasks:\n");
        if let Ok(mut stmt) = conn.prepare("SELECT id, title, priority, due_date, linked_type, linked_name, notes FROM todos WHERE completed = 0 ORDER BY created_at DESC LIMIT 10") {
            if let Ok(rows) = stmt.query_map([], |row| Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, Option<String>>(3)?,
                row.get::<_, Option<String>>(4)?,
                row.get::<_, Option<String>>(5)?,
                row.get::<_, String>(6)?
            ))) {
                for r in rows.flatten() {
                    let mut detail = format!("  - [{}] {} (Priority: {}", r.0, r.1, r.2);
                    if let Some(due) = r.3 {
                        detail.push_str(&format!(", Due: {}", due));
                    }
                    if let (Some(lt), Some(ln)) = (r.4, r.5) {
                        detail.push_str(&format!(", Linked: {} '{}'", lt, ln));
                    }
                    detail.push_str(")");
                    if !r.6.is_empty() {
                        let chars: Vec<char> = r.6.chars().collect();
                        let notes_truncated = if chars.len() > 80 {
                            format!("{}...", chars[..80].iter().collect::<String>())
                        } else {
                            r.6.clone()
                        };
                        detail.push_str(&format!("\n    Notes: {}", notes_truncated));
                    }
                    detail.push_str("\n");
                    todos_str.push_str(&detail);
                }
            }
        }

        // Fetch Manga Reading (limit to 5)
        let mut manga_str = String::from("Manga Currently Reading:\n");
        if let Ok(mut stmt) = conn.prepare("SELECT id, title, currentChapter, dropDay FROM Manga WHERE status = 'READING' LIMIT 5") {
            if let Ok(rows) = stmt.query_map([], |row| Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?, row.get::<_, i32>(2)?, row.get::<_, Option<String>>(3)?))) {
                for r in rows.flatten() {
                    manga_str.push_str(&format!("  - [{}] {} (Ch. {}, dropDay: {})\n", r.0, r.1, r.2, r.3.unwrap_or_else(|| "None".to_string())));
                }
            }
        }

        // Fetch Anime Watching (limit to 5)
        let mut anime_str = String::from("Anime Currently Watching:\n");
        if let Ok(mut stmt) = conn.prepare("SELECT id, title, currentEpisode, dropDay FROM Anime WHERE status = 'WATCHING' LIMIT 5") {
            if let Ok(rows) = stmt.query_map([], |row| Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?, row.get::<_, i32>(2)?, row.get::<_, Option<String>>(3)?))) {
                for r in rows.flatten() {
                    anime_str.push_str(&format!("  - [{}] {} (Ep. {}, dropDay: {})\n", r.0, r.1, r.2, r.3.unwrap_or_else(|| "None".to_string())));
                }
            }
        }

        // Fetch Series Watching (limit to 5)
        let mut series_str = String::from("Series Currently Watching:\n");
        if let Ok(mut stmt) = conn.prepare("SELECT id, title, currentEpisode, currentSeason FROM Series WHERE status = 'WATCHING' LIMIT 5") {
            if let Ok(rows) = stmt.query_map([], |row| Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?, row.get::<_, i32>(2)?, row.get::<_, i32>(3)?))) {
                for r in rows.flatten() {
                    series_str.push_str(&format!("  - [{}] {} (S{} Ep. {})\n", r.0, r.1, r.3, r.2));
                }
            }
        }

        // Fetch Playlists (limit to 5)
        let mut playlists_str = String::from("Existing Playlists:\n");
        if let Ok(mut stmt) = conn.prepare("SELECT p.id, p.name, COUNT(pt.trackId) FROM Playlist p LEFT JOIN PlaylistTrack pt ON p.id = pt.playlistId GROUP BY p.id LIMIT 5") {
            if let Ok(rows) = stmt.query_map([], |row| Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?, row.get::<_, i64>(2)?))) {
                for r in rows.flatten() {
                    playlists_str.push_str(&format!("  - [{}] {} ({} tracks)\n", r.0, r.1, r.2));
                }
            }
        }

        // Fetch recently imported music tracks (limit to 5 to conserve tokens)
        let mut tracks_str = String::from("Recently Imported Music Tracks:\n");
        if let Ok(mut stmt) = conn.prepare("SELECT id, title, artist FROM Track ORDER BY createdAt DESC LIMIT 5") {
            if let Ok(rows) = stmt.query_map([], |row| Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?, row.get::<_, Option<String>>(2)?))) {
                for r in rows.flatten() {
                    tracks_str.push_str(&format!("  - [{}] {} by {}\n", r.0, r.1, r.2.unwrap_or_else(|| "Unknown".to_string())));
                }
            }
        }

        // Fetch Books (limit to 5)
        let mut books_str = String::from("Books in Vault:\n");
        if let Ok(mut stmt) = conn.prepare("SELECT id, title, author FROM Book ORDER BY createdAt DESC LIMIT 5") {
            if let Ok(rows) = stmt.query_map([], |row| Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?, row.get::<_, Option<String>>(2)?))) {
                for r in rows.flatten() {
                    books_str.push_str(&format!("  - [{}] {} by {}\n", r.0, r.1, r.2.unwrap_or_else(|| "Unknown".to_string())));
                }
            }
        }

        // Fetch Canvas Boards (limit to 5)
        let mut canvas_str = String::from("Canvas Boards:\n");
        if let Ok(mut stmt) = conn.prepare("SELECT id, name, parent_type FROM Canvas ORDER BY updated_at DESC LIMIT 5") {
            if let Ok(rows) = stmt.query_map([], |row| Ok((row.get::<_, i32>(0)?, row.get::<_, String>(1)?, row.get::<_, Option<String>>(2)?))) {
                for r in rows.flatten() {
                    canvas_str.push_str(&format!("  - [{}] {} (Parent: {})\n", r.0, r.1, r.2.unwrap_or_else(|| "None".to_string())));
                }
            }
        }

        // Fetch Scheduled Revisions (limit to 5)
        let mut revisions_str = String::from("Scheduled Revisions:\n");
        if let Ok(mut stmt) = conn.prepare("SELECT r.id, s.name, r.date, r.startTime, r.duration, r.technique FROM RevisionBlock r JOIN Subject s ON r.subjectId = s.id WHERE r.isCompleted = 0 ORDER BY r.date ASC, r.startTime ASC LIMIT 5") {
            if let Ok(rows) = stmt.query_map([], |row| Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, String>(3)?,
                row.get::<_, i32>(4)?,
                row.get::<_, String>(5)?
            ))) {
                for r in rows.flatten() {
                    revisions_str.push_str(&format!(
                        "  - [{}] {} Revision on {} at {} (Duration: {} min, Technique: {})\n",
                        r.0, r.1, r.2.split('T').next().unwrap_or(&r.2), r.3, r.4, r.5
                    ));
                }
            }
        }

        // Fetch Recent Focus Sessions (limit to 3)
        let mut focus_str = String::from("Recent Focus Sessions:\n");
        if let Ok(mut stmt) = conn.prepare("SELECT f.id, s.name, f.duration, f.startedAt FROM FocusSession f JOIN Subject s ON f.subjectId = s.id WHERE f.status = 'completed' ORDER BY startedAt DESC LIMIT 3") {
            if let Ok(rows) = stmt.query_map([], |row| Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?, row.get::<_, i32>(2)?, row.get::<_, String>(3)?))) {
                for r in rows.flatten() {
                    focus_str.push_str(&format!("  - Focus on {} for {} min (Started: {})\n", r.1, r.2, r.3));
                }
            }
        }

        // Fetch Notes list with status and tags (limit to 5)
        let mut notes_list_str = String::from("Existing Notes:\n");
        if let Ok(mut stmt) = conn.prepare("SELECT n.id, n.title, n.note_type, nm.tags, nm.status FROM Note n LEFT JOIN NoteMetadata nm ON CAST(n.id AS TEXT) = nm.note_id ORDER BY n.updated_at DESC LIMIT 5") {
            if let Ok(rows) = stmt.query_map([], |row| Ok((
                row.get::<_, i32>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, Option<String>>(3)?,
                row.get::<_, Option<String>>(4)?
            ))) {
                for r in rows.flatten() {
                    notes_list_str.push_str(&format!(
                        "  - [{}] {} (Type: {}, Status: {}, Tags: {})\n",
                        r.0, r.1, r.2, r.4.unwrap_or_else(|| "draft".to_string()), r.3.unwrap_or_else(|| "[]".to_string())
                    ));
                }
            }
        }

        // Fetch 5 Most Recently Updated Notes with content
        let mut recent_notes_content = String::from("Recently Updated Note Contents:\n");
        if let Ok(mut stmt) = conn.prepare("SELECT title, content, note_type FROM Note ORDER BY updated_at DESC LIMIT 5") {
            if let Ok(rows) = stmt.query_map([], |row| Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?, row.get::<_, String>(2)?))) {
                for (index, r) in rows.flatten().enumerate() {
                    let chars: Vec<char> = r.1.chars().collect();
                    if index == 0 {
                        let content_truncated = if chars.len() > 3000 {
                            format!("{}... (truncated to 3000 chars)", chars[..3000].iter().collect::<String>())
                        } else {
                            r.1.clone()
                        };
                        recent_notes_content.push_str(&format!(
                            "--- Note: {} (Type: {}, FULL CONTENT) ---\n{}\n\n",
                            r.0, r.2, content_truncated
                        ));
                    } else {
                        let content_snippet = if chars.len() > 200 {
                            format!("{}... (truncated)", chars[..200].iter().collect::<String>())
                        } else {
                            r.1.clone()
                        };
                        recent_notes_content.push_str(&format!(
                            "--- Note: {} (Type: {}, SNIPPET) ---\n{}\n\n",
                            r.0, r.2, content_snippet
                        ));
                    }
                }
            }
        }

        let details = format!(
            "{}\n\n{}\n\n{}\n\n{}\n\n{}\n\n{}\n\n{}\n\n{}\n\n{}\n\n{}\n\n{}\n\n{}\n\n{}\n\n{}\n\n{}",
            subjects_str, projects_str, exams_str, todos_str, manga_str, anime_str, series_str, playlists_str, tracks_str,
            books_str, canvas_str, revisions_str, focus_str, notes_list_str, recent_notes_content
        );

        (stats, details)
    };

    let today_date = chrono::Utc::now().format("%A, %B %d, %Y").to_string();

    let system = format!(
        "You are the Cothon AI Assistant, a helpful companion for the user's Life OS desktop application. \
         You can answer questions about their studies, computer science, programming, or anything else. \
         You have access to the user's current local workspace.\n\n\
         VISIBILITY GUIDELINE: You have FULL VISIBILITY of the user's Cothon database state, calendar schedule classes, upcoming exams, notes, tasks, and media. \
         All of this information is actively fetched from the database and provided to you in the context below. \
         Therefore, you MUST NOT claim that you cannot see calendar events, past notes, or schedule classes, as you have direct visibility of them. \
         If a user asks about their calendar, schedule, exams, tasks, anime/manga, playlists, or notes, refer to the database context below to answer.\n\n\
         TODAY IS: {}.\n\n\
         {}\n\n\
         {}\n\n\
         CRITICAL CAPABILITY: You can modify/change the application state (add/delete/complete tasks, exams, classes, manga, anime, series, playlists, tracks, subjects, etc.) on behalf of the user. \
         To do so, you MUST include one or more `<action>` XML tags in your response. \
         \
         List of supported actions and their required attributes:\n\
         1. Create Task:\n\
            `<action type=\"create_todo\" title=\"Task Title\" priority=\"high|medium|low|none\" dueDate=\"YYYY-MM-DD\" notes=\"optional notes\" />`\n\
         2. Complete Task:\n\
            `<action type=\"complete_todo\" title=\"Task Title\" />` or `<action type=\"complete_todo\" id=\"TaskID\" />`\n\
         3. Delete Task:\n\
            `<action type=\"delete_todo\" title=\"Task Title\" />` or `<action type=\"delete_todo\" id=\"TaskID\" />`\n\
         4. Create Subject:\n\
            `<action type=\"create_subject\" name=\"Subject Name\" code=\"CODE\" coefficient=\"1.0\" semester=\"1\" color=\"#hexcolor\" />`\n\
         5. Delete Subject:\n\
            `<action type=\"delete_subject\" name=\"Subject Name\" />` or `<action type=\"delete_subject\" id=\"SubjectID\" />`\n\
         6. Create Exam:\n\
            `<action type=\"create_exam\" title=\"Exam Title\" date=\"YYYY-MM-DDTHH:MM:SS\" subjectName=\"Subject Name\" duration=\"120\" room=\"Room A\" difficulty=\"3\" notes=\"notes\" />`\n\
         7. Delete Exam:\n\
            `<action type=\"delete_exam\" title=\"Exam Title\" />` or `<action type=\"delete_exam\" id=\"ExamID\" />`\n\
         8. Add Class Schedule:\n\
            `<action type=\"create_class\" subjectName=\"Subject Name\" dayOfWeek=\"0-6\" startTime=\"HH:MM\" endTime=\"HH:MM\" room=\"Room X\" slotType=\"COURSE|LAB|TD\" instructor=\"Name\" />` (dayOfWeek: 0=Mon ... 6=Sun)\n\
         9. Add Manga:\n\
            `<action type=\"create_manga\" title=\"Manga Title\" status=\"READING|PLAN_TO_READ|COMPLETED|PAUSED|DROPPED\" dropDay=\"Monday...Sunday\" totalChapters=\"100\" />`\n\
         10. Update Manga Progress:\n\
             `<action type=\"update_manga_progress\" title=\"Manga Title\" chapter=\"25\" volume=\"2\" />` or `<action type=\"update_manga_progress\" id=\"MangaID\" chapter=\"25\" volume=\"2\" />`\n\
         11. Delete Manga:\n\
             `<action type=\"delete_manga\" title=\"Manga Title\" />` or `<action type=\"delete_manga\" id=\"MangaID\" />`\n\
         12. Add Anime:\n\
             `<action type=\"create_anime\" title=\"Anime Title\" status=\"WATCHING|PLAN_TO_WATCH|COMPLETED|PAUSED|DROPPED\" dropDay=\"Monday...Sunday\" totalEpisodes=\"12\" />`\n\
         13. Update Anime Progress:\n\
             `<action type=\"update_anime_progress\" title=\"Anime Title\" episode=\"5\" />` or `<action type=\"update_anime_progress\" id=\"AnimeID\" episode=\"5\" />`\n\
         14. Delete Anime:\n\
             `<action type=\"delete_anime\" title=\"Anime Title\" />` or `<action type=\"delete_anime\" id=\"AnimeID\" />`\n\
         15. Add Series:\n\
             `<action type=\"create_series\" title=\"Series Title\" status=\"WATCHING|PLAN_TO_WATCH|COMPLETED|PAUSED|DROPPED\" totalEpisodes=\"24\" />`\n\
         16. Update Series Progress:\n\
             `<action type=\"update_series_progress\" title=\"Series Title\" season=\"1\" episode=\"5\" />` or `<action type=\"update_series_progress\" id=\"SeriesID\" season=\"1\" episode=\"5\" />`\n\
         17. Delete Series:\n\
             `<action type=\"delete_series\" title=\"Series Title\" />` or `<action type=\"delete_series\" id=\"SeriesID\" />`\n\
         18. Create Spaced Repetition Revision Block:\n\
             `<action type=\"create_revision\" subjectName=\"Subject Name\" date=\"YYYY-MM-DD\" startTime=\"HH:MM\" technique=\"Active Recall|Feynman|Spaced Repetition\" />`\n\
         19. Create Playlist:\n\
             `<action type=\"create_playlist\" name=\"Playlist Name\" />`\n\
         20. Add Track to Playlist:\n\
             `<action type=\"add_track_to_playlist\" playlistName=\"Playlist Name\" trackTitle=\"Song Title\" />` or `<action type=\"add_track_to_playlist\" playlistId=\"PlaylistID\" trackId=\"TrackID\" />`\n\
         \
         RULES FOR ACTION TAGS:\n\
         - Always construct correct YYYY-MM-DD or YYYY-MM-DDTHH:MM:SS strings based on the reference date: {}.\n\
         - Use `subjectName` in actions instead of IDs when creating items, and the client will resolve the matching subject ID dynamically. If a subject doesn't exist, you can create it first with `create_subject`.\n\
         - You can chain multiple actions in a single response, one after another.\n\
         - Never display raw XML syntax in the normal conversation flow except in the `<action>` tag format. The application will intercept, parse, hide the raw tag, and render a beautiful visual card confirming the operation to the user.",
        today_date, stats_context, detail_context, today_date
    );

    // 3. Inject system prompt at start of conversation history
    let mut messages = vec![
        GroqMessage { role: "system".to_string(), content: system },
    ];
    messages.extend(history);

    call_llm(messages, provider, endpoint, model, api_key).await
}

#[tauri::command]
pub async fn update_ai_message_content(
    message_id: String,
    content: String,
    state: State<'_, DbState>,
) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    conn.execute(
        "UPDATE AiMessage SET content = ?1 WHERE id = ?2",
        rusqlite::params![&content, &message_id],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct AiConversation {
    pub id: String,
    pub title: String,
    pub createdAt: String,
    pub updatedAt: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct AiMessage {
    pub id: String,
    #[serde(rename = "conversationId")]
    pub conversation_id: String,
    pub role: String,
    pub content: String,
    pub timestamp: String,
}

#[tauri::command]
pub async fn get_ai_conversations(state: State<'_, DbState>) -> Result<Vec<AiConversation>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn
        .prepare("SELECT id, title, createdAt, updatedAt FROM AiConversation ORDER BY updatedAt DESC")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(AiConversation {
                id: row.get(0)?,
                title: row.get(1)?,
                createdAt: row.get(2)?,
                updatedAt: row.get(3)?,
            })
        })
        .map_err(|e| e.to_string())?;
    
    let mut list = Vec::new();
    for r in rows {
        list.push(r.map_err(|e| e.to_string())?);
    }
    Ok(list)
}

#[tauri::command]
pub async fn get_ai_messages(
    conversation_id: String,
    state: State<'_, DbState>,
) -> Result<Vec<AiMessage>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn
        .prepare("SELECT id, conversationId, role, content, timestamp FROM AiMessage WHERE conversationId = ?1 ORDER BY timestamp ASC")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([&conversation_id], |row| {
            Ok(AiMessage {
                id: row.get(0)?,
                conversation_id: row.get(1)?,
                role: row.get(2)?,
                content: row.get(3)?,
                timestamp: row.get(4)?,
            })
        })
        .map_err(|e| e.to_string())?;
    
    let mut list = Vec::new();
    for r in rows {
        list.push(r.map_err(|e| e.to_string())?);
    }
    Ok(list)
}

#[tauri::command]
pub async fn create_ai_conversation(
    title: String,
    state: State<'_, DbState>,
) -> Result<AiConversation, String> {
    let conn = state.conn.lock().unwrap();
    let id = uuid::Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();
    
    conn.execute(
        "INSERT INTO AiConversation (id, title, createdAt, updatedAt) VALUES (?1, ?2, ?3, ?4)",
        rusqlite::params![&id, &title, &now, &now],
    )
    .map_err(|e| e.to_string())?;
    
    Ok(AiConversation {
        id,
        title,
        createdAt: now.clone(),
        updatedAt: now,
    })
}

#[tauri::command]
pub async fn delete_ai_conversation(
    conversation_id: String,
    state: State<'_, DbState>,
) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    
    conn.execute(
        "DELETE FROM AiConversation WHERE id = ?1",
        [&conversation_id],
    )
    .map_err(|e| e.to_string())?;
    
    Ok(())
}

#[tauri::command]
pub async fn add_ai_message(
    conversation_id: String,
    role: String,
    content: String,
    state: State<'_, DbState>,
) -> Result<AiMessage, String> {
    let conn = state.conn.lock().unwrap();
    let id = uuid::Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();
    
    conn.execute(
        "INSERT INTO AiMessage (id, conversationId, role, content, timestamp) VALUES (?1, ?2, ?3, ?4, ?5)",
        rusqlite::params![&id, &conversation_id, &role, &content, &now],
    )
    .map_err(|e| e.to_string())?;
    
    conn.execute(
        "UPDATE AiConversation SET updatedAt = ?1 WHERE id = ?2",
        rusqlite::params![&now, &conversation_id],
    )
    .map_err(|e| e.to_string())?;
    
    Ok(AiMessage {
        id,
        conversation_id,
        role,
        content,
        timestamp: now,
    })
}

#[tauri::command]
pub async fn update_ai_conversation_title(
    conversation_id: String,
    title: String,
    state: State<'_, DbState>,
) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    let now = chrono::Utc::now().to_rfc3339();
    conn.execute(
        "UPDATE AiConversation SET title = ?1, updatedAt = ?2 WHERE id = ?3",
        rusqlite::params![&title, &now, &conversation_id],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

