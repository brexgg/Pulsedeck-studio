mod binaries;
mod commands;
mod db;
mod downloader;
mod models;
mod search;

use tauri::Manager;

use binaries::{default_download_dir, resolve_data_dir};
use db::Database;
use downloader::DownloadManager;

pub struct AppState {
    pub db: Database,
    pub downloads: DownloadManager,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let handle = app.handle();
            let data_dir = resolve_data_dir(handle);
            let db_path = data_dir.join("pulsedeck.db");
            let db = Database::open(&db_path)?;

            let fallback_dl = default_download_dir(handle).to_string_lossy().to_string();
            let max_concurrent = db
                .get_settings(&fallback_dl)
                .map(|s| s.max_concurrent)
                .unwrap_or(3);

            app.manage(AppState {
                db,
                downloads: DownloadManager::new(max_concurrent),
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::cmd_engine_status,
            commands::cmd_update_yt_dlp,
            commands::cmd_hybrid_search,
            commands::cmd_probe_url,
            commands::cmd_start_download,
            commands::cmd_cancel_download,
            commands::cmd_list_downloads,
            commands::cmd_clear_finished_downloads,
            commands::cmd_list_media,
            commands::cmd_toggle_favorite,
            commands::cmd_increment_play_count,
            commands::cmd_delete_media,
            commands::cmd_list_playlists,
            commands::cmd_create_playlist,
            commands::cmd_delete_playlist,
            commands::cmd_add_to_playlist,
            commands::cmd_remove_from_playlist,
            commands::cmd_get_playlist_items,
            commands::cmd_get_settings,
            commands::cmd_save_settings,
            commands::cmd_reveal_in_folder
        ])
        .run(tauri::generate_context!())
        .expect("error while running PulseDeck Studio");
}
