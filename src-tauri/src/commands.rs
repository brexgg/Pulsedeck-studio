use crate::binaries::{find_binary, is_supported_media_ext, is_video_ext, sanitize_title};
use crate::db;
use crate::downloader;
use crate::models::{AppSettings, DownloadTask, EnvStatus, MediaItem, OnlineSearchResult, Playlist};
use crate::search;
use crate::AppState;
use chrono::Utc;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Emitter, State};
use tokio::process::Command;
use uuid::Uuid;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

#[tauri::command]
pub fn get_env_status(app: AppHandle, state: State<'_, AppState>) -> EnvStatus {
    let ytdlp = find_binary(&app, "yt-dlp");
    let ffmpeg = find_binary(&app, "ffmpeg");
    let conn = state.db.lock().unwrap();
    let settings = db::get_settings(&conn, &state.paths.default_downloads_dir.to_string_lossy());

    EnvStatus {
        ytdlp_found: ytdlp.is_some(),
        ytdlp_path: ytdlp.map(|p| p.to_string_lossy().to_string()),
        ffmpeg_found: ffmpeg.is_some(),
        ffmpeg_path: ffmpeg.map(|p| p.to_string_lossy().to_string()),
        portable_mode: state.paths.portable_mode,
        data_dir: state.paths.data_dir.to_string_lossy().to_string(),
        download_dir: settings.download_dir,
    }
}

#[tauri::command]
pub fn get_library(
    state: State<'_, AppState>,
    playlist_id: Option<String>,
    media_filter: Option<String>,
    query: Option<String>,
) -> Result<Vec<MediaItem>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::list_media(
        &conn,
        playlist_id.as_deref(),
        media_filter.as_deref(),
        query.as_deref(),
    )
}

#[tauri::command]
pub fn scan_local_library(app: AppHandle, state: State<'_, AppState>) -> Result<usize, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let settings = db::get_settings(&conn, &state.paths.default_downloads_dir.to_string_lossy());
    let count = db::scan_directory_into_db(&conn, Path::new(&settings.download_dir), settings.clean_titles)?;
    let _ = app.emit("library-updated", ());
    Ok(count)
}

#[tauri::command]
pub fn import_local_files(
    app: AppHandle,
    state: State<'_, AppState>,
    paths: Vec<String>,
) -> Result<usize, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let settings = db::get_settings(&conn, &state.paths.default_downloads_dir.to_string_lossy());
    let mut count = 0usize;

    for raw_path in paths {
        let p = PathBuf::from(&raw_path);
        if !p.is_file() || !is_supported_media_ext(&p) {
            continue;
        }
        let stem = p.file_stem().and_then(|s| s.to_str()).unwrap_or("Mídia Local");
        let title = if settings.clean_titles {
            sanitize_title(stem)
        } else {
            stem.to_string()
        };
        let ext = p
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("mp3")
            .to_lowercase();
        let size_bytes = std::fs::metadata(&p).map(|m| m.len()).unwrap_or(0);

        let item = MediaItem {
            id: Uuid::new_v4().to_string(),
            title,
            artist: "Arquivo Local".to_string(),
            file_path: p.to_string_lossy().to_string(),
            media_type: if is_video_ext(&p) { "video" } else { "audio" }.to_string(),
            format: ext,
            duration_secs: 0.0,
            size_bytes,
            thumbnail_path: None,
            source_url: None,
            added_at: Utc::now().to_rfc3339(),
        };
        if db::upsert_media_item(&conn, &item).is_ok() {
            count += 1;
        }
    }

    let _ = app.emit("library-updated", ());
    Ok(count)
}

#[tauri::command]
pub fn delete_media_item(
    app: AppHandle,
    state: State<'_, AppState>,
    media_id: String,
    delete_file: bool,
) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::delete_media_item(&conn, &media_id, delete_file)?;
    let _ = app.emit("library-updated", ());
    Ok(())
}

#[tauri::command]
pub fn rename_media_item(
    app: AppHandle,
    state: State<'_, AppState>,
    media_id: String,
    new_title: String,
) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::rename_media_item(&conn, &media_id, &new_title)?;
    let _ = app.emit("library-updated", ());
    Ok(())
}

#[tauri::command]
pub fn get_playlists(state: State<'_, AppState>) -> Result<Vec<Playlist>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::list_playlists(&conn)
}

#[tauri::command]
pub fn create_playlist(
    state: State<'_, AppState>,
    name: String,
    description: Option<String>,
) -> Result<Playlist, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::create_playlist(&conn, &name, description.as_deref().unwrap_or(""))
}

#[tauri::command]
pub fn delete_playlist(state: State<'_, AppState>, playlist_id: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::delete_playlist(&conn, &playlist_id)
}

#[tauri::command]
pub fn add_to_playlist(
    state: State<'_, AppState>,
    playlist_id: String,
    media_id: String,
) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::add_to_playlist(&conn, &playlist_id, &media_id)
}

#[tauri::command]
pub fn remove_from_playlist(
    state: State<'_, AppState>,
    playlist_id: String,
    media_id: String,
) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::remove_from_playlist(&conn, &playlist_id, &media_id)
}

#[tauri::command]
pub async fn search_online(
    app: AppHandle,
    query: String,
    limit: Option<usize>,
) -> Result<Vec<OnlineSearchResult>, String> {
    search::search_youtube(&app, &query, limit.unwrap_or(10)).await
}

#[tauri::command]
pub async fn enqueue_download(
    app: AppHandle,
    url: String,
    title_hint: Option<String>,
    format: String,
    quality: String,
    playlist_id: Option<String>,
) -> Result<DownloadTask, String> {
    downloader::enqueue_task(app, url, title_hint, format, quality, playlist_id).await
}

#[tauri::command]
pub async fn cancel_download(app: AppHandle, task_id: String) -> Result<(), String> {
    downloader::cancel_task(&app, &task_id).await
}

#[tauri::command]
pub async fn get_download_queue(state: State<'_, AppState>) -> Result<Vec<DownloadTask>, String> {
    let tasks = state.downloads.tasks.lock().await;
    Ok(tasks.clone())
}

#[tauri::command]
pub async fn clear_finished_downloads(state: State<'_, AppState>) -> Result<(), String> {
    let mut tasks = state.downloads.tasks.lock().await;
    tasks.retain(|t| t.status == "queued" || t.status == "downloading" || t.status == "processing");
    Ok(())
}

#[tauri::command]
pub fn get_settings(state: State<'_, AppState>) -> Result<AppSettings, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    Ok(db::get_settings(
        &conn,
        &state.paths.default_downloads_dir.to_string_lossy(),
    ))
}

#[tauri::command]
pub fn save_settings(state: State<'_, AppState>, settings: AppSettings) -> Result<(), String> {
    let _ = std::fs::create_dir_all(&settings.download_dir);
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::save_settings(&conn, &settings)
}

#[tauri::command]
pub async fn update_ytdlp_engine(app: AppHandle) -> Result<String, String> {
    let ytdlp = find_binary(&app, "yt-dlp")
        .ok_or_else(|| "Binário yt-dlp não encontrado.".to_string())?;

    let mut cmd = Command::new(ytdlp);
    cmd.arg("-U");
    #[cfg(target_os = "windows")]
    cmd.creation_flags(CREATE_NO_WINDOW);

    let out = cmd.output().await.map_err(|e| format!("Falha ao atualizar yt-dlp: {e}"))?;
    let stdout = String::from_utf8_lossy(&out.stdout).to_string();
    let stderr = String::from_utf8_lossy(&out.stderr).to_string();
    let combined = format!("{}\n{}", stdout.trim(), stderr.trim()).trim().to_string();

    if out.status.success() {
        Ok(if combined.is_empty() {
            "yt-dlp já está na versão mais recente.".into()
        } else {
            combined
        })
    } else {
        Err(if combined.is_empty() {
            "Não foi possível atualizar o yt-dlp.".into()
        } else {
            combined
        })
    }
}

#[tauri::command]
pub fn open_downloads_folder(state: State<'_, AppState>) -> Result<(), String> {
    let dir = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        db::get_settings(&conn, &state.paths.default_downloads_dir.to_string_lossy()).download_dir
    };
    let _ = std::fs::create_dir_all(&dir);

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(&dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(&dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}
