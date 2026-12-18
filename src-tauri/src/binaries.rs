use std::env;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

#[derive(Debug, Clone)]
pub struct RuntimePaths {
    pub portable_mode: bool,
    pub data_dir: PathBuf,
    pub default_downloads_dir: PathBuf,
    pub thumbnails_dir: PathBuf,
    pub db_path: PathBuf,
}

pub fn resolve_runtime_paths(app: &AppHandle) -> RuntimePaths {
    let exe_dir = env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.to_path_buf()))
        .unwrap_or_else(|| PathBuf::from("."));

    // Ativa modo portable automaticamente se existir "portable.flag" ou "data/" ao lado do executável
    let portable_mode = exe_dir.join("portable.flag").exists() || exe_dir.join("data").exists();

    let data_dir = if portable_mode {
        exe_dir.join("data")
    } else {
        app.path()
            .app_data_dir()
            .unwrap_or_else(|_| exe_dir.join("data"))
    };

    let default_downloads_dir = if portable_mode {
        data_dir.join("downloads")
    } else {
        dirs::audio_dir()
            .or_else(dirs::download_dir)
            .map(|d| d.join("PulseDeck Studio"))
            .unwrap_or_else(|| data_dir.join("downloads"))
    };

    let thumbnails_dir = data_dir.join("thumbnails");
    let db_path = data_dir.join("pulsedeck.db");

    let _ = std::fs::create_dir_all(&data_dir);
    let _ = std::fs::create_dir_all(&default_downloads_dir);
    let _ = std::fs::create_dir_all(&thumbnails_dir);

    RuntimePaths {
        portable_mode,
        data_dir,
        default_downloads_dir,
        thumbnails_dir,
        db_path,
    }
}

fn find_in_path(binary_name: &str) -> Option<PathBuf> {
    let path_var = env::var_os("PATH")?;
    for dir in env::split_paths(&path_var) {
        let candidate = dir.join(binary_name);
        if candidate.is_file() {
            return Some(candidate);
        }
    }
    None
}

fn candidate_dirs(app: &AppHandle) -> Vec<PathBuf> {
    let mut dirs_list = Vec::new();

    if let Ok(exe) = env::current_exe() {
        if let Some(exe_dir) = exe.parent() {
            dirs_list.push(exe_dir.join("bin"));
            dirs_list.push(exe_dir.to_path_buf());
            dirs_list.push(exe_dir.join("portable").join("ffmpeg").join("bin"));
        }
    }

    if let Ok(res_dir) = app.path().resource_dir() {
        dirs_list.push(res_dir.join("bin"));
        dirs_list.push(res_dir);
    }

    if let Ok(data_dir) = app.path().app_data_dir() {
        dirs_list.push(data_dir.join("bin"));
    }

    // Útil em modo de desenvolvimento (`cargo tauri dev`)
    if let Ok(cwd) = env::current_dir() {
        dirs_list.push(cwd.join("bin"));
        dirs_list.push(cwd.join("src-tauri").join("bin"));
    }

    dirs_list
}

pub fn find_binary(app: &AppHandle, base_name: &str) -> Option<PathBuf> {
    let exe_name = if cfg!(target_os = "windows") {
        format!("{}.exe", base_name)
    } else {
        base_name.to_string()
    };

    for dir in candidate_dirs(app) {
        let candidate = dir.join(&exe_name);
        if candidate.is_file() {
            return Some(candidate);
        }
    }

    find_in_path(&exe_name)
}

pub fn sanitize_title(raw: &str) -> String {
    let url_re = regex::Regex::new(r"https?://\S+").unwrap();
    let without_urls = url_re.replace_all(raw, "");
    let multi_space = regex::Regex::new(r"\s+").unwrap();
    let cleaned = multi_space.replace_all(without_urls.trim(), " ").to_string();
    if cleaned.is_empty() {
        raw.trim().to_string()
    } else {
        cleaned
    }
}

pub fn is_video_ext(path: &Path) -> bool {
    matches!(
        path.extension()
            .and_then(|e| e.to_str())
            .map(|s| s.to_lowercase())
            .as_deref(),
        Some("mp4" | "mkv" | "webm" | "mov" | "avi")
    )
}

pub fn is_supported_media_ext(path: &Path) -> bool {
    matches!(
        path.extension()
            .and_then(|e| e.to_str())
            .map(|s| s.to_lowercase())
            .as_deref(),
        Some("mp3" | "m4a" | "flac" | "wav" | "opus" | "ogg" | "mp4" | "mkv" | "webm" | "mov")
    )
}
