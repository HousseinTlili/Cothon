use std::os::windows::process::CommandExt;
use std::process::Command;

// Windows flag to prevent spawning a visible console window that can crash the Tauri app
#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

#[tauri::command]
pub fn run_terminal_command(command: String, project_path: String) -> Result<String, String> {
    // Resolve path: use the provided path or fall back to the current directory
    let path = if project_path.trim().is_empty() {
        std::env::current_dir()
            .map(|p| p.to_string_lossy().to_string())
            .unwrap_or_else(|_| ".".to_string())
    } else {
        project_path.clone()
    };

    // Validate the directory exists before attempting to run the command
    if !std::path::Path::new(&path).exists() {
        return Err(format!("Directory does not exist: {path}"));
    }

    #[cfg(target_os = "windows")]
    let output = Command::new("cmd")
        .args(["/C", &command])
        .current_dir(&path)
        .creation_flags(CREATE_NO_WINDOW) // prevent console window popup that crashes Tauri
        .output()
        .map_err(|e| format!("Failed to execute: {e}"))?;

    #[cfg(not(target_os = "windows"))]
    let output = Command::new("sh")
        .args(["-c", &command])
        .current_dir(&path)
        .output()
        .map_err(|e| format!("Failed to execute: {e}"))?;

    let stdout = String::from_utf8_lossy(&output.stdout).to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).to_string();

    Ok(format!("{stdout}{stderr}"))
}
