mod binaries;
mod commands;
mod db;
mod downloader;
mod models;
mod search;

use binaries::{resolve_runtime_paths, RuntimePaths};
use downloader::DownloadManager;
use rusqlite::Connection;
use std::sync::Mutex;
use tauri::Manager;

pub struct AppState {
    pub db: Mutex<Connection>,
    pub paths: RuntimePaths,
    pub downloads: DownloadManager,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let paths = resolve_runtime_paths(app.handle());
            let default_dl = paths.default_downloads_dir.to_string_lossy().to_string();
            let conn = db::init_db(&paths.db_path, &default_dl)
                .expect("Falha crítica ao inicializar banco SQLite");

            let settings = db::get_settings(&conn, &default_dl);
            // Sincroniza arquivos já existentes na pasta de downloads na inicialização
            let _ = db::scan_directory_into_db(
                &conn,
                std::path::Path::new(&settings.download_dir),
                settings.clean_titles,
            );

            let state = AppState {
                db: Mutex::new(conn),
                paths,
                downloads: DownloadManager::new(settings.max_concurrent),
            };
            app.manage(state);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_env_status,
            commands::get_library,
            commands::scan_local_library,
            commands::import_local_files,
            commands::delete_media_item,
            commands::rename_media_item,
            commands::get_playlists,
            commands::create_playlist,
            commands::delete_playlist,
            commands::add_to_playlist,
            commands::remove_from_playlist,
            commands::search_online,
            commands::enqueue_download,
            commands::cancel_download,
            commands::get_download_queue,
            commands::clear_finished_downloads,
            commands::get_settings,
            commands::save_settings,
            commands::update_ytdlp_engine,
            commands::open_downloads_folder,
        ])
        .run(tauri::generate_context!())
        .expect("Erro ao executar PulseDeck Studio");
}
