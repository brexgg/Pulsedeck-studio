use std::path::Path;
use tauri::{AppHandle, Manager};

use crate::binaries::{default_download_dir, get_engine_status, update_yt_dlp};
use crate::downloader::{cancel_task, clear_finished_tasks, enqueue_download, list_tasks};
use crate::models::{
    AppSettings, DownloadRequest, DownloadTask, EngineStatus, HybridSearchResponse, MediaItem,
    Playlist, UrlProbeResult,
};
use crate::search::{hybrid_search, probe_url};
use crate::AppState;

#[tauri::command]
pub async fn cmd_engine_status(app: AppHandle) -> Result<EngineStatus, String> {
    Ok(get_engine_status(&app).await)
}

#[tauri::command]
pub async fn cmd_update_yt_dlp(app: AppHandle) -> Result<String, String> {
    update_yt_dlp(&app).await
}

#[tauri::command]
pub async fn cmd_hybrid_search(
    app: AppHandle,
    query: String,
    source: Option<String>,
    limit: Option<usize>,
) -> Result<HybridSearchResponse, String> {
    let src = source.unwrap_or_else(|| "all".to_string());
    let lim = limit.unwrap_or(14);
    hybrid_search(&app, &query, &src, lim).await
}

#[tauri::command]
pub async fn cmd_probe_url(app: AppHandle, url: String) -> Result<UrlProbeResult, String> {
    probe_url(&app, &url).await
}

#[tauri::command]
pub async fn cmd_start_download(
    app: AppHandle,
    req: DownloadRequest,
) -> Result<DownloadTask, String> {
    enqueue_download(app, req).await
}

#[tauri::command]
pub async fn cmd_cancel_download(app: AppHandle, task_id: String) -> Result<(), String> {
    cancel_task(&app, &task_id).await
}

#[tauri::command]
pub async fn cmd_list_downloads(app: AppHandle) -> Result<Vec<DownloadTask>, String> {
    Ok(list_tasks(&app).await)
}

#[tauri::command]
pub async fn cmd_clear_finished_downloads(app: AppHandle) -> Result<Vec<DownloadTask>, String> {
    Ok(clear_finished_tasks(&app).await)
}

#[tauri::command]
pub fn cmd_list_media(app: AppHandle) -> Result<Vec<MediaItem>, String> {
    let state = app.state::<AppState>();
    state.db.list_media()
}

#[tauri::command]
pub fn cmd_toggle_favorite(app: AppHandle, id: String) -> Result<bool, String> {
    let state = app.state::<AppState>();
    state.db.toggle_favorite(&id)
}

#[tauri::command]
pub fn cmd_increment_play_count(app: AppHandle, id: String) -> Result<(), String> {
    let state = app.state::<AppState>();
    state.db.increment_play_count(&id)
}

#[tauri::command]
pub fn cmd_delete_media(app: AppHandle, id: String, delete_file: bool) -> Result<(), String> {
    let state = app.state::<AppState>();
    state.db.delete_media(&id, delete_file)
}

#[tauri::command]
pub fn cmd_list_playlists(app: AppHandle) -> Result<Vec<Playlist>, String> {
    let state = app.state::<AppState>();
    state.db.list_playlists()
}

#[tauri::command]
pub fn cmd_create_playlist(app: AppHandle, name: String) -> Result<Playlist, String> {
    let state = app.state::<AppState>();
    state.db.create_playlist(&name)
}

#[tauri::command]
pub fn cmd_delete_playlist(app: AppHandle, id: String) -> Result<(), String> {
    let state = app.state::<AppState>();
    state.db.delete_playlist(&id)
}

#[tauri::command]
pub fn cmd_add_to_playlist(
    app: AppHandle,
    playlist_id: String,
    media_id: String,
) -> Result<(), String> {
    let state = app.state::<AppState>();
    state.db.add_to_playlist(&playlist_id, &media_id)
}

#[tauri::command]
pub fn cmd_remove_from_playlist(
    app: AppHandle,
    playlist_id: String,
    media_id: String,
) -> Result<(), String> {
    let state = app.state::<AppState>();
    state.db.remove_from_playlist(&playlist_id, &media_id)
}

#[tauri::command]
pub fn cmd_get_playlist_items(app: AppHandle, playlist_id: String) -> Result<Vec<MediaItem>, String> {
    let state = app.state::<AppState>();
    state.db.get_playlist_items(&playlist_id)
}

#[tauri::command]
pub fn cmd_get_settings(app: AppHandle) -> Result<AppSettings, String> {
    let fallback = default_download_dir(&app).to_string_lossy().to_string();
    let state = app.state::<AppState>();
    state.db.get_settings(&fallback)
}

#[tauri::command]
pub fn cmd_save_settings(app: AppHandle, settings: AppSettings) -> Result<(), String> {
    let state = app.state::<AppState>();
    state.db.save_settings(&settings)
}

#[tauri::command]
pub fn cmd_reveal_in_folder(path: String) -> Result<(), String> {
    let target = Path::new(&path);
    if !target.exists() {
        return Err("Arquivo ou pasta não encontrado no disco.".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        if target.is_file() {
            std::process::Command::new("explorer")
                .args(["/select,", &path])
                .spawn()
                .map_err(|e| e.to_string())?;
        } else {
            std::process::Command::new("explorer")
                .arg(&path)
                .spawn()
                .map_err(|e| e.to_string())?;
        }
    }

    #[cfg(target_os = "macos")]
    {
        if target.is_file() {
            std::process::Command::new("open")
                .args(["-R", &path])
                .spawn()
                .map_err(|e| e.to_string())?;
        } else {
            std::process::Command::new("open")
                .arg(&path)
                .spawn()
                .map_err(|e| e.to_string())?;
        }
    }

    #[cfg(target_os = "linux")]
    {
        let dir = if target.is_file() {
            target.parent().unwrap_or(target)
        } else {
            target
        };
        std::process::Command::new("xdg-open")
            .arg(dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    Ok(())
}
