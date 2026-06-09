use crate::db::DbState;
use crate::models::project::{
    KanbanCard, KanbanCardInput, Project, ProjectInput, Sprint, SprintInput, ProjectSession,
};
use chrono::Utc;
use tauri::State;
use uuid::Uuid;
use serde::{Serialize, Deserialize};

// ==========================================
// PROJECTS
// ==========================================

#[tauri::command]
pub fn get_projects(state: State<'_, DbState>) -> Result<Vec<Project>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn
        .prepare("SELECT id, name, description, path, editorCmd, icon, color, techStack, isActive, status, startDate, hardDeadline, githubUrl, developerNotes, lastOpenedAt, createdAt, updatedAt, scratchpad FROM Project ORDER BY updatedAt DESC")
        .map_err(|e| e.to_string())?;

    let iter = stmt
        .query_map([], |row| {
            Ok(Project {
                id: row.get(0)?,
                name: row.get(1)?,
                description: row.get(2)?,
                path: row.get(3)?,
                editor_cmd: row.get(4)?,
                icon: row.get(5)?,
                color: row.get(6)?,
                tech_stack: row.get(7)?,
                is_active: row.get(8)?,
                status: row.get(9)?,
                start_date: row.get(10)?,
                hard_deadline: row.get(11)?,
                github_url: row.get(12)?,
                developer_notes: row.get(13)?,
                last_opened_at: row.get(14)?,
                created_at: row.get(15)?,
                updated_at: row.get(16)?,
                scratchpad: row.get(17)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut res = Vec::new();
    for r in iter {
        res.push(r.map_err(|e| e.to_string())?);
    }
    Ok(res)
}

#[tauri::command]
pub fn add_project(input: ProjectInput, state: State<'_, DbState>) -> Result<Project, String> {
    let conn = state.conn.lock().unwrap();
    let id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();

    let editor_cmd = input.editor_cmd.unwrap_or_else(|| "code".to_string());
    let color = input.color.unwrap_or_else(|| "#6366f1".to_string());
    let status = input.status.unwrap_or_else(|| "IDEATION".to_string());

    conn.execute(
        "INSERT INTO Project (id, name, description, path, editorCmd, icon, color, techStack, isActive, status, startDate, hardDeadline, githubUrl, developerNotes, scratchpad, lastOpenedAt, createdAt, updatedAt) 
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18)",
        rusqlite::params![
            &id,
            &input.name,
            &input.description,
            &input.path,
            &editor_cmd,
            &input.icon,
            &color,
            &input.tech_stack,
            true, // isActive
            &status,
            &input.start_date,
            &input.hard_deadline,
            &input.github_url,
            &input.developer_notes,
            &input.scratchpad,
            None::<String>, // lastOpenedAt
            &now,
            &now,
        ],
    )
    .map_err(|e| e.to_string())?;

    Ok(Project {
        id,
        name: input.name,
        description: input.description,
        path: input.path,
        editor_cmd,
        icon: input.icon,
        color,
        tech_stack: input.tech_stack,
        is_active: true,
        status,
        start_date: input.start_date,
        hard_deadline: input.hard_deadline,
        github_url: input.github_url,
        developer_notes: input.developer_notes,
        scratchpad: input.scratchpad,
        last_opened_at: None,
        created_at: now.clone(),
        updated_at: now,
    })
}

#[tauri::command]
pub fn delete_project(id: String, state: State<'_, DbState>) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    conn.execute("DELETE FROM Project WHERE id = ?1", [&id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

// ==========================================
// SPRINTS
// ==========================================

#[tauri::command]
pub fn get_sprints(project_id: String, state: State<'_, DbState>) -> Result<Vec<Sprint>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn
        .prepare("SELECT id, projectId, title, goal, startDate, endDate, createdAt, updatedAt FROM Sprint WHERE projectId = ?1 ORDER BY startDate ASC")
        .map_err(|e| e.to_string())?;

    let iter = stmt
        .query_map([&project_id], |row| {
            Ok(Sprint {
                id: row.get(0)?,
                project_id: row.get(1)?,
                title: row.get(2)?,
                goal: row.get(3)?,
                start_date: row.get(4)?,
                end_date: row.get(5)?,
                created_at: row.get(6)?,
                updated_at: row.get(7)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut res = Vec::new();
    for r in iter {
        res.push(r.map_err(|e| e.to_string())?);
    }
    Ok(res)
}

#[tauri::command]
pub fn add_sprint(input: SprintInput, state: State<'_, DbState>) -> Result<Sprint, String> {
    let conn = state.conn.lock().unwrap();
    let id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();

    conn.execute(
        "INSERT INTO Sprint (id, projectId, title, goal, startDate, endDate, createdAt, updatedAt) 
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        (
            &id,
            &input.project_id,
            &input.title,
            &input.goal,
            &input.start_date,
            &input.end_date,
            &now,
            &now,
        ),
    )
    .map_err(|e| e.to_string())?;

    Ok(Sprint {
        id,
        project_id: input.project_id,
        title: input.title,
        goal: input.goal,
        start_date: input.start_date,
        end_date: input.end_date,
        created_at: now.clone(),
        updated_at: now,
    })
}

// ==========================================
// KANBAN CARDS
// ==========================================

#[tauri::command]
pub fn get_kanban_cards(
    sprint_id: String,
    state: State<'_, DbState>,
) -> Result<Vec<KanbanCard>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn
        .prepare("SELECT id, sprintId, title, description, status, `order`, createdAt, updatedAt FROM KanbanCard WHERE sprintId = ?1 ORDER BY `order` ASC")
        .map_err(|e| e.to_string())?;

    let iter = stmt
        .query_map([&sprint_id], |row| {
            Ok(KanbanCard {
                id: row.get(0)?,
                sprint_id: row.get(1)?,
                title: row.get(2)?,
                description: row.get(3)?,
                status: row.get(4)?,
                order: row.get(5)?,
                created_at: row.get(6)?,
                updated_at: row.get(7)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut res = Vec::new();
    for r in iter {
        res.push(r.map_err(|e| e.to_string())?);
    }
    Ok(res)
}

#[tauri::command]
pub fn add_kanban_card(
    input: KanbanCardInput,
    state: State<'_, DbState>,
) -> Result<KanbanCard, String> {
    let conn = state.conn.lock().unwrap();
    let id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();

    let status = input.status.unwrap_or_else(|| "BACKLOG".to_string());
    let order = input.order.unwrap_or(0);

    conn.execute(
        "INSERT INTO KanbanCard (id, sprintId, title, description, status, `order`, createdAt, updatedAt) 
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        (
            &id,
            &input.sprint_id,
            &input.title,
            &input.description,
            &status,
            &order,
            &now,
            &now,
        ),
    )
    .map_err(|e| e.to_string())?;

    Ok(KanbanCard {
        id,
        sprint_id: input.sprint_id,
        title: input.title,
        description: input.description,
        status,
        order,
        created_at: now.clone(),
        updated_at: now,
    })
}

#[tauri::command]
pub fn update_kanban_card_status(
    id: String,
    status: String,
    state: State<'_, DbState>,
) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    let now = Utc::now().to_rfc3339();

    conn.execute(
        "UPDATE KanbanCard SET status = ?1, updatedAt = ?2 WHERE id = ?3",
        (&status, &now, &id),
    )
    .map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
pub fn delete_kanban_card(id: String, state: State<'_, DbState>) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    conn.execute("DELETE FROM KanbanCard WHERE id = ?1", [&id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn delete_sprint(id: String, state: State<'_, DbState>) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    conn.execute("DELETE FROM Sprint WHERE id = ?1", [&id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

// ==========================================
// QUICK ACTIONS
// ==========================================

#[tauri::command]
pub fn open_in_editor(path: String, editor_cmd: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("cmd")
            .args(["/C", &editor_cmd, &path])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(not(target_os = "windows"))]
    {
        std::process::Command::new(&editor_cmd)
            .arg(&path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub fn open_in_terminal(path: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("cmd")
            .args(["/C", "start", "cmd", "/K", &format!("cd /D {}", path)])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .args(["-a", "Terminal", &path])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "linux")]
    {
        // Fallback for linux, highly dependent on dist
        std::process::Command::new("x-terminal-emulator")
            .arg("--working-directory")
            .arg(&path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub fn run_project_agent(path: String, state: State<'_, DbState>) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    let agent_cmd: String = conn.query_row(
        "SELECT value FROM UserPreference WHERE key = 'agentCommand'",
        [],
        |row| row.get(0),
    ).unwrap_or_else(|_| "npx antigravity".to_string());

    // Clean up quotes if stored as JSON string (e.g. from frontend state)
    let agent_cmd = if agent_cmd.starts_with('"') && agent_cmd.ends_with('"') && agent_cmd.len() >= 2 {
        agent_cmd[1..agent_cmd.len()-1].to_string()
    } else {
        agent_cmd
    };

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("cmd")
            .args(["/C", "start", "cmd", "/K", &format!("cd /D {} && {}", path, agent_cmd)])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "macos")]
    {
        let script = format!("tell application \"Terminal\" to do script \"cd '{}' && {}\"", path, agent_cmd);
        std::process::Command::new("osascript")
            .args(["-e", &script])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("x-terminal-emulator")
            .args(["-e", "bash", "-c", &format!("cd '{}' && {}; exec bash", path, agent_cmd)])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

// ==========================================
// DEVELOPER COCKPIT COMMANDS
// ==========================================

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct GitStatus {
    pub is_repo: bool,
    pub branch: String,
    pub commits: Vec<String>,
    pub modified_count: usize,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct DependencyHealth {
    pub manager: String, // "npm" | "cargo" | "none"
    pub outdated_count: usize,
    pub status_text: String,
    pub is_clean: bool,
}

#[tauri::command]
pub fn update_project(id: String, input: ProjectInput, state: State<'_, DbState>) -> Result<Project, String> {
    let conn = state.conn.lock().unwrap();
    let now = Utc::now().to_rfc3339();

    let editor_cmd = input.editor_cmd.unwrap_or_else(|| "code".to_string());
    let color = input.color.unwrap_or_else(|| "#6366f1".to_string());
    let status = input.status.unwrap_or_else(|| "IDEATION".to_string());

    conn.execute(
        "UPDATE Project SET 
            name = ?1, 
            description = ?2, 
            path = ?3, 
            editorCmd = ?4, 
            icon = ?5, 
            color = ?6, 
            techStack = ?7, 
            status = ?8, 
            startDate = ?9, 
            hardDeadline = ?10, 
            githubUrl = ?11, 
            developerNotes = ?12, 
            scratchpad = ?13,
            updatedAt = ?14
         WHERE id = ?15",
        rusqlite::params![
            &input.name,
            &input.description,
            &input.path,
            &editor_cmd,
            &input.icon,
            &color,
            &input.tech_stack,
            &status,
            &input.start_date,
            &input.hard_deadline,
            &input.github_url,
            &input.developer_notes,
            &input.scratchpad,
            &now,
            &id
        ],
    )
    .map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare("SELECT id, name, description, path, editorCmd, icon, color, techStack, isActive, status, startDate, hardDeadline, githubUrl, developerNotes, lastOpenedAt, createdAt, updatedAt, scratchpad FROM Project WHERE id = ?1")
        .map_err(|e| e.to_string())?;

    let project = stmt
        .query_row([&id], |row| {
            Ok(Project {
                id: row.get(0)?,
                name: row.get(1)?,
                description: row.get(2)?,
                path: row.get(3)?,
                editor_cmd: row.get(4)?,
                icon: row.get(5)?,
                color: row.get(6)?,
                tech_stack: row.get(7)?,
                is_active: row.get(8)?,
                status: row.get(9)?,
                start_date: row.get(10)?,
                hard_deadline: row.get(11)?,
                github_url: row.get(12)?,
                developer_notes: row.get(13)?,
                last_opened_at: row.get(14)?,
                created_at: row.get(15)?,
                updated_at: row.get(16)?,
                scratchpad: row.get(17)?,
            })
        })
        .map_err(|e| e.to_string())?;

    Ok(project)
}

#[tauri::command]
pub fn save_project_scratchpad(id: String, scratchpad: String, state: State<'_, DbState>) -> Result<(), String> {
    let conn = state.conn.lock().unwrap();
    let now = Utc::now().to_rfc3339();
    conn.execute(
        "UPDATE Project SET scratchpad = ?1, updatedAt = ?2 WHERE id = ?3",
        rusqlite::params![&scratchpad, &now, &id],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn get_git_status(path: String) -> Result<GitStatus, String> {
    let path_buf = std::path::Path::new(&path);
    if !path_buf.exists() {
        return Ok(GitStatus {
            is_repo: false,
            branch: String::new(),
            commits: Vec::new(),
            modified_count: 0,
        });
    }

    let is_repo_check = std::process::Command::new("git")
        .args(["rev-parse", "--is-inside-work-tree"])
        .current_dir(&path)
        .output();

    let is_repo = match is_repo_check {
        Ok(out) => out.status.success() && String::from_utf8_lossy(&out.stdout).trim() == "true",
        Err(_) => false,
    };

    if !is_repo {
        return Ok(GitStatus {
            is_repo: false,
            branch: String::new(),
            commits: Vec::new(),
            modified_count: 0,
        });
    }

    let branch = std::process::Command::new("git")
        .args(["rev-parse", "--abbrev-ref", "HEAD"])
        .current_dir(&path)
        .output()
        .map(|out| String::from_utf8_lossy(&out.stdout).trim().to_string())
        .unwrap_or_else(|_| "unknown".to_string());

    let commits_out = std::process::Command::new("git")
        .args(["log", "--oneline", "-n", "10"])
        .current_dir(&path)
        .output()
        .map(|out| String::from_utf8_lossy(&out.stdout).trim().to_string())
        .unwrap_or_default();

    let commits = if commits_out.is_empty() {
        Vec::new()
    } else {
        commits_out.lines().map(|s| s.to_string()).collect()
    };

    let status_out = std::process::Command::new("git")
        .args(["status", "--porcelain"])
        .current_dir(&path)
        .output()
        .map(|out| String::from_utf8_lossy(&out.stdout).trim().to_string())
        .unwrap_or_default();

    let modified_count = if status_out.is_empty() {
        0
    } else {
        status_out.lines().count()
    };

    Ok(GitStatus {
        is_repo: true,
        branch,
        commits,
        modified_count,
    })
}

#[tauri::command]
pub fn read_project_readme(path: String) -> Result<Option<String>, String> {
    let dir = std::path::Path::new(&path);
    if !dir.exists() {
        return Ok(None);
    }
    
    if let Ok(entries) = std::fs::read_dir(dir) {
        for entry in entries.flatten() {
            let file_name = entry.file_name().to_string_lossy().to_lowercase();
            if file_name == "readme.md" {
                if let Ok(content) = std::fs::read_to_string(entry.path()) {
                    return Ok(Some(content));
                }
            }
        }
    }
    
    Ok(None)
}

#[tauri::command]
pub fn check_dependencies_health(path: String) -> Result<DependencyHealth, String> {
    let dir = std::path::Path::new(&path);
    if !dir.exists() {
        return Ok(DependencyHealth {
            manager: "none".to_string(),
            outdated_count: 0,
            status_text: "no path".to_string(),
            is_clean: true,
        });
    }

    let has_package_json = dir.join("package.json").exists();
    let has_cargo_toml = dir.join("Cargo.toml").exists();

    if has_package_json {
        let output = if cfg!(target_os = "windows") {
            std::process::Command::new("cmd")
                .args(["/C", "npm outdated --json"])
                .current_dir(&path)
                .output()
        } else {
            std::process::Command::new("npm")
                .args(["outdated", "--json"])
                .current_dir(&path)
                .output()
        };

        match output {
            Ok(out) => {
                let stdout_str = String::from_utf8_lossy(&out.stdout).trim().to_string();
                if stdout_str.is_empty() || stdout_str == "{}" {
                    return Ok(DependencyHealth {
                        manager: "npm".to_string(),
                        outdated_count: 0,
                        status_text: "up to date".to_string(),
                        is_clean: true,
                    });
                }
                if let Ok(v) = serde_json::from_str::<serde_json::Value>(&stdout_str) {
                    if let Some(obj) = v.as_object() {
                        let count = obj.len();
                        return Ok(DependencyHealth {
                            manager: "npm".to_string(),
                            outdated_count: count,
                            status_text: format!("{} packages outdated", count),
                            is_clean: count == 0,
                        });
                    }
                }
                Ok(DependencyHealth {
                    manager: "npm".to_string(),
                    outdated_count: 0,
                    status_text: "up to date".to_string(),
                    is_clean: true,
                })
            }
            Err(_) => {
                Ok(DependencyHealth {
                    manager: "npm".to_string(),
                    outdated_count: 0,
                    status_text: "npm check failed".to_string(),
                    is_clean: true,
                })
            }
        }
    } else if has_cargo_toml {
        let output = if cfg!(target_os = "windows") {
            std::process::Command::new("cmd")
                .args(["/C", "cargo outdated"])
                .current_dir(&path)
                .output()
        } else {
            std::process::Command::new("cargo")
                .arg("outdated")
                .current_dir(&path)
                .output()
        };

        match output {
            Ok(out) => {
                let stdout_str = String::from_utf8_lossy(&out.stdout).trim().to_string();
                if stdout_str.is_empty() {
                    return Ok(DependencyHealth {
                        manager: "cargo".to_string(),
                        outdated_count: 0,
                        status_text: "up to date".to_string(),
                        is_clean: true,
                    });
                }
                let outdated_lines = stdout_str
                    .lines()
                    .filter(|line| {
                        let l = line.trim();
                        !l.is_empty() && 
                        !l.starts_with("Name") && 
                        !l.starts_with("---") &&
                        !l.starts_with("Checking") &&
                        !l.starts_with("Finished")
                    })
                    .count();

                Ok(DependencyHealth {
                    manager: "cargo".to_string(),
                    outdated_count: outdated_lines,
                    status_text: if outdated_lines == 0 {
                        "up to date".to_string()
                    } else {
                        format!("{} packages outdated", outdated_lines)
                    },
                    is_clean: outdated_lines == 0,
                })
            }
            Err(_) => {
                Ok(DependencyHealth {
                    manager: "cargo".to_string(),
                    outdated_count: 0,
                    status_text: "cargo check failed".to_string(),
                    is_clean: true,
                })
            }
        }
    } else {
        Ok(DependencyHealth {
            manager: "none".to_string(),
            outdated_count: 0,
            status_text: "no packages detected".to_string(),
            is_clean: true,
        })
    }
}

#[tauri::command]
pub fn detect_project_tech_stack(path: String) -> Result<Vec<String>, String> {
    let dir = std::path::Path::new(&path);
    if !dir.exists() {
        return Ok(Vec::new());
    }

    let mut stack = Vec::new();

    if dir.join("package.json").exists() {
        stack.push("Node.js".to_string());
        if let Ok(content) = std::fs::read_to_string(dir.join("package.json")) {
            let lower = content.to_lowercase();
            if lower.contains("\"react\"") || lower.contains("\"react-dom\"") {
                stack.push("React".to_string());
            }
            if lower.contains("\"vue\"") {
                stack.push("Vue".to_string());
            }
            if lower.contains("\"next\"") {
                stack.push("Next.js".to_string());
            }
            if lower.contains("\"svelte\"") {
                stack.push("Svelte".to_string());
            }
            if lower.contains("\"typescript\"") {
                stack.push("TypeScript".to_string());
            }
            if lower.contains("\"vite\"") {
                stack.push("Vite".to_string());
            }
            if lower.contains("\"tailwindcss\"") {
                stack.push("TailwindCSS".to_string());
            }
        }
    }

    if dir.join("Cargo.toml").exists() {
        stack.push("Rust".to_string());
        if let Ok(content) = std::fs::read_to_string(dir.join("Cargo.toml")) {
            if content.contains("tauri") {
                stack.push("Tauri".to_string());
            }
            if content.contains("tokio") {
                stack.push("Tokio".to_string());
            }
            if content.contains("axum") {
                stack.push("Axum".to_string());
            }
        }
    }

    if dir.join("pom.xml").exists() || dir.join("build.gradle").exists() {
        stack.push("Java".to_string());
        if dir.join("build.gradle.kts").exists() || dir.join("build.gradle").exists() {
            stack.push("Gradle".to_string());
            if let Ok(content) = std::fs::read_to_string(dir.join(if dir.join("build.gradle.kts").exists() { "build.gradle.kts" } else { "build.gradle" })) {
                if content.contains("kotlin") {
                    stack.push("Kotlin".to_string());
                }
                if content.contains("spring-boot") || content.contains("springboot") {
                    stack.push("Spring Boot".to_string());
                }
            }
        } else if dir.join("pom.xml").exists() {
            stack.push("Maven".to_string());
            if let Ok(content) = std::fs::read_to_string(dir.join("pom.xml")) {
                if content.contains("spring-boot") || content.contains("springboot") {
                    stack.push("Spring Boot".to_string());
                }
            }
        }
    }

    if dir.join("requirements.txt").exists() || dir.join("pyproject.toml").exists() || dir.join("Pipfile").exists() {
        stack.push("Python".to_string());
        if let Ok(content) = std::fs::read_to_string(dir.join(if dir.join("requirements.txt").exists() { "requirements.txt" } else { "pyproject.toml" })) {
            let lower = content.to_lowercase();
            if lower.contains("django") {
                stack.push("Django".to_string());
            }
            if lower.contains("flask") {
                stack.push("Flask".to_string());
            }
            if lower.contains("fastapi") {
                stack.push("FastAPI".to_string());
            }
        }
    }

    Ok(stack)
}

#[tauri::command]
pub fn start_project_session(project_id: String, state: State<'_, DbState>) -> Result<ProjectSession, String> {
    let conn = state.conn.lock().unwrap();
    let id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();

    conn.execute(
        "INSERT INTO ProjectSession (id, projectId, startTime, endTime) VALUES (?1, ?2, ?3, NULL)",
        rusqlite::params![&id, &project_id, &now],
    )
    .map_err(|e| e.to_string())?;

    Ok(ProjectSession {
        id,
        project_id,
        start_time: now,
        end_time: None,
    })
}

#[tauri::command]
pub fn stop_project_session(session_id: String, state: State<'_, DbState>) -> Result<ProjectSession, String> {
    let conn = state.conn.lock().unwrap();
    let now_dt = Utc::now();
    let now = now_dt.to_rfc3339();

    let (project_id, start_time): (String, String) = conn
        .query_row(
            "SELECT projectId, startTime FROM ProjectSession WHERE id = ?1",
            [&session_id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .map_err(|e| e.to_string())?;

    conn.execute(
        "UPDATE ProjectSession SET endTime = ?1 WHERE id = ?2",
        rusqlite::params![&now, &session_id],
    )
    .map_err(|e| e.to_string())?;

    let start_time_parsed = chrono::DateTime::parse_from_rfc3339(&start_time)
        .map_err(|e| e.to_string())?;
    let duration_seconds = now_dt.signed_duration_since(start_time_parsed).num_seconds();
    let points = ((duration_seconds as f64) / 3600.0).round().max(1.0) as i32;

    let activity_id = Uuid::new_v4().to_string();
    let activity_date = now_dt.format("%Y-%m-%d").to_string();
    let activity_created_at = now_dt.to_rfc3339();
    let activity_type = "CODING".to_string();

    conn.execute(
        "INSERT INTO StudyActivity (id, date, subjectId, activityType, points, createdAt)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        rusqlite::params![
            activity_id,
            activity_date,
            None::<String>,
            activity_type,
            points,
            activity_created_at
        ],
    )
    .map_err(|e| e.to_string())?;

    Ok(ProjectSession {
        id: session_id,
        project_id,
        start_time,
        end_time: Some(now),
    })
}

#[tauri::command]
pub fn get_project_sessions(project_id: String, state: State<'_, DbState>) -> Result<Vec<ProjectSession>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn
        .prepare("SELECT id, projectId, startTime, endTime FROM ProjectSession WHERE projectId = ?1 ORDER BY startTime DESC")
        .map_err(|e| e.to_string())?;

    let iter = stmt
        .query_map([&project_id], |row| {
            Ok(ProjectSession {
                id: row.get(0)?,
                project_id: row.get(1)?,
                start_time: row.get(2)?,
                end_time: row.get(3)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut res = Vec::new();
    for r in iter {
        res.push(r.map_err(|e| e.to_string())?);
    }
    Ok(res)
}

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct CodingWeeklyStats {
    pub total_hours: f64,
    pub daily_hours: Vec<f64>,
}

#[tauri::command]
pub fn get_coding_weekly_stats(state: State<'_, DbState>) -> Result<CodingWeeklyStats, String> {
    let conn = state.conn.lock().unwrap();
    
    let total_seconds: i64 = conn.query_row(
        "SELECT COALESCE(SUM(strftime('%s', endTime) - strftime('%s', startTime)), 0) FROM ProjectSession WHERE endTime IS NOT NULL",
        [],
        |row| row.get(0),
    ).unwrap_or(0);
    let total_hours = total_seconds as f64 / 3600.0;

    let mut daily_hours = vec![0.0; 7];
    let today = chrono::Local::now().date_naive();
    
    for i in 0..7 {
        let date_target = today - chrono::Duration::days(6 - i as i64);
        let date_str = date_target.format("%Y-%m-%d").to_string();
        
        let seconds: i64 = conn.query_row(
            "SELECT COALESCE(SUM(strftime('%s', endTime) - strftime('%s', startTime)), 0) 
             FROM ProjectSession 
             WHERE endTime IS NOT NULL AND date(startTime) = ?1",
            [&date_str],
            |row| row.get(0)
        ).unwrap_or(0);
        
        daily_hours[i] = seconds as f64 / 3600.0;
    }

    Ok(CodingWeeklyStats {
        total_hours,
        daily_hours,
    })
}

