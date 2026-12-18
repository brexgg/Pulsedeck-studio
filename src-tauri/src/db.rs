use std::path::Path;
use std::sync::Mutex;
use chrono::Utc;
use rusqlite::{params, Connection};
use uuid::Uuid;

use crate::models::{AppSettings, MediaItem, Playlist};

pub struct Database {
    conn: Mutex<Connection>,
}

impl Database {
    pub fn open(db_path: &Path) -> Result<Self, String> {
        let conn = Connection::open(db_path)
            .map_err(|e| format!("Falha ao abrir SQLite: {}", e))?;

        conn.execute_batch(
            "
            PRAGMA journal_mode = WAL;
            PRAGMA foreign_keys = ON;

            CREATE TABLE IF NOT EXISTS media_items (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                channel TEXT NOT NULL DEFAULT '',
                duration INTEGER NOT NULL DEFAULT 0,
                file_path TEXT NOT NULL UNIQUE,
                thumbnail_url TEXT,
                source_url TEXT,
                media_type TEXT NOT NULL DEFAULT 'audio',
                format TEXT NOT NULL DEFAULT 'mp3',
                file_size INTEGER NOT NULL DEFAULT 0,
                is_favorite INTEGER NOT NULL DEFAULT 0,
                play_count INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS playlists (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS playlist_items (
                playlist_id TEXT NOT NULL,
                media_id TEXT NOT NULL,
                added_at TEXT NOT NULL,
                PRIMARY KEY (playlist_id, media_id),
                FOREIGN KEY (playlist_id) REFERENCES playlists(id) ON DELETE CASCADE,
                FOREIGN KEY (media_id) REFERENCES media_items(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            ",
        )
        .map_err(|e| format!("Falha ao inicializar schema SQLite: {}", e))?;

        Ok(Self {
            conn: Mutex::new(conn),
        })
    }

    pub fn insert_media(&self, item: &MediaItem) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT OR REPLACE INTO media_items
             (id, title, channel, duration, file_path, thumbnail_url, source_url, media_type, format, file_size, is_favorite, play_count, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
            params![
                item.id,
                item.title,
                item.channel,
                item.duration as i64,
                item.file_path,
                item.thumbnail_url,
                item.source_url,
                item.media_type,
                item.format,
                item.file_size as i64,
                if item.is_favorite { 1 } else { 0 },
                item.play_count as i64,
                item.created_at
            ],
        )
        .map_err(|e| format!("Erro ao salvar mídia: {}", e))?;
        Ok(())
    }

    pub fn list_media(&self) -> Result<Vec<MediaItem>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, title, channel, duration, file_path, thumbnail_url, source_url,
                        media_type, format, file_size, is_favorite, play_count, created_at
                 FROM media_items
                 ORDER BY created_at DESC",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map([], |row| {
                Ok(MediaItem {
                    id: row.get(0)?,
                    title: row.get(1)?,
                    channel: row.get(2)?,
                    duration: row.get::<_, i64>(3).unwrap_or(0).max(0) as u64,
                    file_path: row.get(4)?,
                    thumbnail_url: row.get(5)?,
                    source_url: row.get(6)?,
                    media_type: row.get(7)?,
                    format: row.get(8)?,
                    file_size: row.get::<_, i64>(9).unwrap_or(0).max(0) as u64,
                    is_favorite: row.get::<_, i64>(10).unwrap_or(0) != 0,
                    play_count: row.get::<_, i64>(11).unwrap_or(0).max(0) as u64,
                    created_at: row.get(12)?,
                })
            })
            .map_err(|e| e.to_string())?;

        let mut items = Vec::new();
        for r in rows {
            if let Ok(item) = r {
                items.push(item);
            }
        }
        Ok(items)
    }

    pub fn search_local_media(&self, query: &str, limit: usize) -> Result<Vec<MediaItem>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let pattern = format!("%{}%", query.trim().to_lowercase());
        let mut stmt = conn
            .prepare(
                "SELECT id, title, channel, duration, file_path, thumbnail_url, source_url,
                        media_type, format, file_size, is_favorite, play_count, created_at
                 FROM media_items
                 WHERE LOWER(title) LIKE ?1
                    OR LOWER(channel) LIKE ?1
                    OR LOWER(format) LIKE ?1
                    OR LOWER(COALESCE(source_url, '')) LIKE ?1
                 ORDER BY is_favorite DESC, play_count DESC, created_at DESC
                 LIMIT ?2",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![pattern, limit as i64], |row| {
                Ok(MediaItem {
                    id: row.get(0)?,
                    title: row.get(1)?,
                    channel: row.get(2)?,
                    duration: row.get::<_, i64>(3).unwrap_or(0).max(0) as u64,
                    file_path: row.get(4)?,
                    thumbnail_url: row.get(5)?,
                    source_url: row.get(6)?,
                    media_type: row.get(7)?,
                    format: row.get(8)?,
                    file_size: row.get::<_, i64>(9).unwrap_or(0).max(0) as u64,
                    is_favorite: row.get::<_, i64>(10).unwrap_or(0) != 0,
                    play_count: row.get::<_, i64>(11).unwrap_or(0).max(0) as u64,
                    created_at: row.get(12)?,
                })
            })
            .map_err(|e| e.to_string())?;

        let mut items = Vec::new();
        for r in rows {
            if let Ok(item) = r {
                items.push(item);
            }
        }
        Ok(items)
    }

    pub fn find_media_id_by_url_or_video_id(&self, url: &str, video_id: &str) -> Option<String> {
        let conn = self.conn.lock().ok()?;
        let id_pattern = format!("%{}%", video_id);
        let mut stmt = conn
            .prepare(
                "SELECT id FROM media_items
                 WHERE source_url = ?1 OR (?2 != '' AND COALESCE(source_url, '') LIKE ?3)
                 LIMIT 1",
            )
            .ok()?;
        stmt.query_row(params![url, video_id, id_pattern], |row| row.get::<_, String>(0))
            .ok()
    }

    pub fn toggle_favorite(&self, id: &str) -> Result<bool, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let current: i64 = conn
            .query_row(
                "SELECT is_favorite FROM media_items WHERE id = ?1",
                params![id],
                |row| row.get(0),
            )
            .map_err(|e| format!("Mídia não encontrada: {}", e))?;
        let next = if current == 0 { 1 } else { 0 };
        conn.execute(
            "UPDATE media_items SET is_favorite = ?1 WHERE id = ?2",
            params![next, id],
        )
        .map_err(|e| e.to_string())?;
        Ok(next == 1)
    }

    pub fn increment_play_count(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "UPDATE media_items SET play_count = play_count + 1 WHERE id = ?1",
            params![id],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn delete_media(&self, id: &str, delete_file: bool) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let file_path: Option<String> = conn
            .query_row(
                "SELECT file_path FROM media_items WHERE id = ?1",
                params![id],
                |row| row.get(0),
            )
            .ok();

        conn.execute("DELETE FROM media_items WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;

        if delete_file {
            if let Some(fp) = file_path {
                let p = Path::new(&fp);
                if p.exists() {
                    let _ = std::fs::remove_file(p);
                }
            }
        }
        Ok(())
    }

    pub fn list_playlists(&self) -> Result<Vec<Playlist>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT p.id, p.name, p.created_at, COUNT(pi.media_id) as cnt
                 FROM playlists p
                 LEFT JOIN playlist_items pi ON p.id = pi.playlist_id
                 GROUP BY p.id
                 ORDER BY p.created_at DESC",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map([], |row| {
                Ok(Playlist {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    created_at: row.get(2)?,
                    item_count: row.get::<_, i64>(3).unwrap_or(0).max(0) as u64,
                })
            })
            .map_err(|e| e.to_string())?;

        let mut list = Vec::new();
        for r in rows {
            if let Ok(pl) = r {
                list.push(pl);
            }
        }
        Ok(list)
    }

    pub fn create_playlist(&self, name: &str) -> Result<Playlist, String> {
        let clean = name.trim();
        if clean.is_empty() {
            return Err("O nome da playlist não pode ser vazio.".to_string());
        }
        let pl = Playlist {
            id: Uuid::new_v4().to_string(),
            name: clean.to_string(),
            item_count: 0,
            created_at: Utc::now().to_rfc3339(),
        };
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO playlists (id, name, created_at) VALUES (?1, ?2, ?3)",
            params![pl.id, pl.name, pl.created_at],
        )
        .map_err(|e| e.to_string())?;
        Ok(pl)
    }

    pub fn delete_playlist(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM playlists WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn add_to_playlist(&self, playlist_id: &str, media_id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT OR IGNORE INTO playlist_items (playlist_id, media_id, added_at) VALUES (?1, ?2, ?3)",
            params![playlist_id, media_id, Utc::now().to_rfc3339()],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn remove_from_playlist(&self, playlist_id: &str, media_id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "DELETE FROM playlist_items WHERE playlist_id = ?1 AND media_id = ?2",
            params![playlist_id, media_id],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn get_playlist_items(&self, playlist_id: &str) -> Result<Vec<MediaItem>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT m.id, m.title, m.channel, m.duration, m.file_path, m.thumbnail_url,
                        m.source_url, m.media_type, m.format, m.file_size, m.is_favorite,
                        m.play_count, m.created_at
                 FROM media_items m
                 INNER JOIN playlist_items pi ON m.id = pi.media_id
                 WHERE pi.playlist_id = ?1
                 ORDER BY pi.added_at DESC",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![playlist_id], |row| {
                Ok(MediaItem {
                    id: row.get(0)?,
                    title: row.get(1)?,
                    channel: row.get(2)?,
                    duration: row.get::<_, i64>(3).unwrap_or(0).max(0) as u64,
                    file_path: row.get(4)?,
                    thumbnail_url: row.get(5)?,
                    source_url: row.get(6)?,
                    media_type: row.get(7)?,
                    format: row.get(8)?,
                    file_size: row.get::<_, i64>(9).unwrap_or(0).max(0) as u64,
                    is_favorite: row.get::<_, i64>(10).unwrap_or(0) != 0,
                    play_count: row.get::<_, i64>(11).unwrap_or(0).max(0) as u64,
                    created_at: row.get(12)?,
                })
            })
            .map_err(|e| e.to_string())?;

        let mut items = Vec::new();
        for r in rows {
            if let Ok(item) = r {
                items.push(item);
            }
        }
        Ok(items)
    }

    fn get_setting_raw(&self, conn: &Connection, key: &str) -> Option<String> {
        conn.query_row(
            "SELECT value FROM settings WHERE key = ?1",
            params![key],
            |row| row.get(0),
        )
        .ok()
    }

    pub fn get_settings(&self, fallback_download_dir: &str) -> Result<AppSettings, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        Ok(AppSettings {
            download_dir: self
                .get_setting_raw(&conn, "download_dir")
                .filter(|s| !s.trim().is_empty())
                .unwrap_or_else(|| fallback_download_dir.to_string()),
            default_format: self
                .get_setting_raw(&conn, "default_format")
                .unwrap_or_else(|| "mp3".to_string()),
            max_concurrent: self
                .get_setting_raw(&conn, "max_concurrent")
                .and_then(|v| v.parse::<usize>().ok())
                .unwrap_or(3)
                .clamp(1, 6),
            theme: self
                .get_setting_raw(&conn, "theme")
                .unwrap_or_else(|| "light".to_string()),
            glass_intensity: self
                .get_setting_raw(&conn, "glass_intensity")
                .unwrap_or_else(|| "balanced".to_string()),
            reduce_motion: self
                .get_setting_raw(&conn, "reduce_motion")
                .map(|v| v == "true")
                .unwrap_or(false),
            embed_thumbnail: self
                .get_setting_raw(&conn, "embed_thumbnail")
                .map(|v| v != "false")
                .unwrap_or(true),
        })
    }

    pub fn save_settings(&self, settings: &AppSettings) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let pairs = [
            ("download_dir", settings.download_dir.clone()),
            ("default_format", settings.default_format.clone()),
            ("max_concurrent", settings.max_concurrent.clamp(1, 6).to_string()),
            ("theme", settings.theme.clone()),
            ("glass_intensity", settings.glass_intensity.clone()),
            ("reduce_motion", settings.reduce_motion.to_string()),
            ("embed_thumbnail", settings.embed_thumbnail.to_string()),
        ];
        for (k, v) in pairs {
            conn.execute(
                "INSERT OR REPLACE INTO settings (key, value) VALUES (?1, ?2)",
                params![k, v],
            )
            .map_err(|e| e.to_string())?;
        }
        Ok(())
    }
}
