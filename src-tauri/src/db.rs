use crate::binaries::{is_supported_media_ext, is_video_ext, sanitize_title};
use crate::models::{AppSettings, MediaItem, Playlist};
use chrono::Utc;
use rusqlite::{params, Connection};
use std::path::Path;
use uuid::Uuid;

pub fn init_db(db_path: &Path, default_download_dir: &str) -> Result<Connection, String> {
    let conn = Connection::open(db_path).map_err(|e| format!("Erro ao abrir SQLite: {e}"))?;

    conn.execute_batch(
        "
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS media_items (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            artist TEXT NOT NULL DEFAULT 'Desconhecido',
            file_path TEXT NOT NULL UNIQUE,
            media_type TEXT NOT NULL,
            format TEXT NOT NULL,
            duration_secs REAL NOT NULL DEFAULT 0,
            size_bytes INTEGER NOT NULL DEFAULT 0,
            thumbnail_path TEXT,
            source_url TEXT,
            added_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS playlists (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL UNIQUE,
            description TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS playlist_items (
            playlist_id TEXT NOT NULL,
            media_id TEXT NOT NULL,
            position INTEGER NOT NULL DEFAULT 0,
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
    .map_err(|e| format!("Erro ao migrar banco SQLite: {e}"))?;

    // Garante playlist padrão 'Favoritos' se não houver playlists
    let count: i64 = conn
        .query_row("SELECT COUNT(*) FROM playlists", [], |r| r.get(0))
        .unwrap_or(0);
    if count == 0 {
        let _ = conn.execute(
            "INSERT OR IGNORE INTO playlists (id, name, description, created_at) VALUES (?1, ?2, ?3, ?4)",
            params![Uuid::new_v4().to_string(), "Favoritos", "Suas faixas marcadas", Utc::now().to_rfc3339()],
        );
    }

    // Garante configurações padrão
    let defaults = [
        ("download_dir", default_download_dir),
        ("default_format", "mp3"),
        ("default_quality", "320"),
        ("max_concurrent", "2"),
        ("clean_titles", "true"),
    ];
    for (k, v) in defaults {
        let _ = conn.execute(
            "INSERT OR IGNORE INTO settings (key, value) VALUES (?1, ?2)",
            params![k, v],
        );
    }

    Ok(conn)
}

pub fn get_settings(conn: &Connection, fallback_dir: &str) -> AppSettings {
    let get = |key: &str, def: &str| -> String {
        conn.query_row("SELECT value FROM settings WHERE key = ?1", params![key], |r| {
            r.get::<_, String>(0)
        })
        .unwrap_or_else(|_| def.to_string())
    };

    AppSettings {
        download_dir: get("download_dir", fallback_dir),
        default_format: get("default_format", "mp3"),
        default_quality: get("default_quality", "320"),
        max_concurrent: get("max_concurrent", "2").parse::<usize>().unwrap_or(2).clamp(1, 4),
        clean_titles: get("clean_titles", "true") == "true",
    }
}

pub fn save_settings(conn: &Connection, settings: &AppSettings) -> Result<(), String> {
    let pairs = [
        ("download_dir", settings.download_dir.clone()),
        ("default_format", settings.default_format.clone()),
        ("default_quality", settings.default_quality.clone()),
        ("max_concurrent", settings.max_concurrent.clamp(1, 4).to_string()),
        ("clean_titles", settings.clean_titles.to_string()),
    ];
    for (k, v) in pairs {
        conn.execute(
            "INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            params![k, v],
        )
        .map_err(|e| e.to_string())?;
    }
    Ok(())
}

pub fn upsert_media_item(conn: &Connection, item: &MediaItem) -> Result<String, String> {
    if let Ok(existing_id) = conn.query_row(
        "SELECT id FROM media_items WHERE file_path = ?1",
        params![item.file_path],
        |r| r.get::<_, String>(0),
    ) {
        conn.execute(
            "UPDATE media_items
             SET title = ?1, artist = ?2, duration_secs = ?3, size_bytes = ?4,
                 thumbnail_path = COALESCE(?5, thumbnail_path), source_url = COALESCE(?6, source_url)
             WHERE id = ?7",
            params![
                item.title,
                item.artist,
                item.duration_secs,
                item.size_bytes as i64,
                item.thumbnail_path,
                item.source_url,
                existing_id
            ],
        )
        .map_err(|e| e.to_string())?;
        return Ok(existing_id);
    }

    conn.execute(
        "INSERT INTO media_items (id, title, artist, file_path, media_type, format, duration_secs, size_bytes, thumbnail_path, source_url, added_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
        params![
            item.id,
            item.title,
            item.artist,
            item.file_path,
            item.media_type,
            item.format,
            item.duration_secs,
            item.size_bytes as i64,
            item.thumbnail_path,
            item.source_url,
            item.added_at
        ],
    )
    .map_err(|e| e.to_string())?;

    Ok(item.id.clone())
}

pub fn list_media(
    conn: &Connection,
    playlist_id: Option<&str>,
    media_filter: Option<&str>,
    query: Option<&str>,
) -> Result<Vec<MediaItem>, String> {
    let mut sql = String::from(
        "SELECT m.id, m.title, m.artist, m.file_path, m.media_type, m.format,
                m.duration_secs, m.size_bytes, m.thumbnail_path, m.source_url, m.added_at
         FROM media_items m ",
    );

    let mut conditions: Vec<String> = Vec::new();
    let mut values: Vec<String> = Vec::new();

    if let Some(pl_id) = playlist_id {
        if !pl_id.is_empty() && pl_id != "ALL" {
            sql.push_str("INNER JOIN playlist_items pi ON pi.media_id = m.id ");
            values.push(pl_id.to_string());
            conditions.push(format!("pi.playlist_id = ?{}", values.len()));
        }
    }

    if let Some(mf) = media_filter {
        if mf == "audio" || mf == "video" {
            values.push(mf.to_string());
            conditions.push(format!("m.media_type = ?{}", values.len()));
        }
    }

    if let Some(q) = query {
        let trimmed = q.trim();
        if !trimmed.is_empty() {
            let like = format!("%{}%", trimmed.to_lowercase());
            values.push(like);
            let idx = values.len();
            conditions.push(format!(
                "(LOWER(m.title) LIKE ?{idx} OR LOWER(m.artist) LIKE ?{idx})"
            ));
        }
    }

    if !conditions.is_empty() {
        sql.push_str("WHERE ");
        sql.push_str(&conditions.join(" AND "));
        sql.push(' ');
    }

    sql.push_str("ORDER BY m.added_at DESC");

    let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(rusqlite::params_from_iter(values.iter()), |r| {
            Ok(MediaItem {
                id: r.get(0)?,
                title: r.get(1)?,
                artist: r.get(2)?,
                file_path: r.get(3)?,
                media_type: r.get(4)?,
                format: r.get(5)?,
                duration_secs: r.get(6)?,
                size_bytes: r.get::<_, i64>(7)? as u64,
                thumbnail_path: r.get(8)?,
                source_url: r.get(9)?,
                added_at: r.get(10)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    for row in rows {
        if let Ok(item) = row {
            // Filtra apenas itens cujo arquivo ainda existe no disco
            if Path::new(&item.file_path).exists() {
                items.push(item);
            }
        }
    }
    Ok(items)
}

pub fn scan_directory_into_db(conn: &Connection, dir: &Path, clean_titles: bool) -> Result<usize, String> {
    if !dir.exists() {
        return Ok(0);
    }
    let mut imported = 0usize;
    let entries = std::fs::read_dir(dir).map_err(|e| e.to_string())?;

    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_file() || !is_supported_media_ext(&path) {
            continue;
        }
        let path_str = path.to_string_lossy().to_string();
        let exists: bool = conn
            .query_row(
                "SELECT EXISTS(SELECT 1 FROM media_items WHERE file_path = ?1)",
                params![path_str],
                |r| r.get(0),
            )
            .unwrap_or(false);
        if exists {
            continue;
        }

        let stem = path
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("Mídia sem título");
        let title = if clean_titles {
            sanitize_title(stem)
        } else {
            stem.to_string()
        };
        let ext = path
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("mp3")
            .to_lowercase();
        let size_bytes = entry.metadata().map(|m| m.len()).unwrap_or(0);

        // Procura thumbnail com mesmo stem (webp/jpg/png) se existir na pasta
        let thumb = ["jpg", "jpeg", "png", "webp"]
            .iter()
            .map(|e| path.with_extension(e))
            .find(|p| p.is_file())
            .map(|p| p.to_string_lossy().to_string());

        let item = MediaItem {
            id: Uuid::new_v4().to_string(),
            title,
            artist: "Biblioteca Local".to_string(),
            file_path: path_str,
            media_type: if is_video_ext(&path) { "video" } else { "audio" }.to_string(),
            format: ext,
            duration_secs: 0.0,
            size_bytes,
            thumbnail_path: thumb,
            source_url: None,
            added_at: Utc::now().to_rfc3339(),
        };
        let _ = upsert_media_item(conn, &item);
        imported += 1;
    }

    Ok(imported)
}

pub fn list_playlists(conn: &Connection) -> Result<Vec<Playlist>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT p.id, p.name, p.description, p.created_at, COUNT(pi.media_id)
             FROM playlists p
             LEFT JOIN playlist_items pi ON pi.playlist_id = p.id
             GROUP BY p.id
             ORDER BY p.created_at ASC",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |r| {
            Ok(Playlist {
                id: r.get(0)?,
                name: r.get(1)?,
                description: r.get(2)?,
                created_at: r.get(3)?,
                item_count: r.get::<_, i64>(4)? as usize,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    for row in rows {
        if let Ok(pl) = row {
            out.push(pl);
        }
    }
    Ok(out)
}

pub fn create_playlist(conn: &Connection, name: &str, description: &str) -> Result<Playlist, String> {
    let clean = name.trim();
    if clean.is_empty() {
        return Err("Informe um nome válido para a playlist.".into());
    }
    let id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();
    conn.execute(
        "INSERT INTO playlists (id, name, description, created_at) VALUES (?1, ?2, ?3, ?4)",
        params![id, clean, description.trim(), now],
    )
    .map_err(|e| format!("Não foi possível criar a playlist: {e}"))?;

    Ok(Playlist {
        id,
        name: clean.to_string(),
        description: description.trim().to_string(),
        item_count: 0,
        created_at: now,
    })
}

pub fn delete_playlist(conn: &Connection, playlist_id: &str) -> Result<(), String> {
    conn.execute("DELETE FROM playlists WHERE id = ?1", params![playlist_id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn add_to_playlist(conn: &Connection, playlist_id: &str, media_id: &str) -> Result<(), String> {
    conn.execute(
        "INSERT OR IGNORE INTO playlist_items (playlist_id, media_id, position, added_at)
         VALUES (?1, ?2, (SELECT COALESCE(MAX(position), 0) + 1 FROM playlist_items WHERE playlist_id = ?1), ?3)",
        params![playlist_id, media_id, Utc::now().to_rfc3339()],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn remove_from_playlist(conn: &Connection, playlist_id: &str, media_id: &str) -> Result<(), String> {
    conn.execute(
        "DELETE FROM playlist_items WHERE playlist_id = ?1 AND media_id = ?2",
        params![playlist_id, media_id],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn delete_media_item(conn: &Connection, media_id: &str, delete_file: bool) -> Result<(), String> {
    let file_path: Option<String> = conn
        .query_row(
            "SELECT file_path FROM media_items WHERE id = ?1",
            params![media_id],
            |r| r.get(0),
        )
        .ok();

    conn.execute("DELETE FROM media_items WHERE id = ?1", params![media_id])
        .map_err(|e| e.to_string())?;

    if delete_file {
        if let Some(p) = file_path {
            let _ = std::fs::remove_file(p);
        }
    }
    Ok(())
}

pub fn rename_media_item(conn: &Connection, media_id: &str, new_title: &str) -> Result<(), String> {
    let clean = new_title.trim();
    if clean.is_empty() {
        return Err("Título inválido.".into());
    }
    conn.execute(
        "UPDATE media_items SET title = ?1 WHERE id = ?2",
        params![clean, media_id],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}
