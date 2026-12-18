use crate::binaries::{find_binary, is_video_ext, sanitize_title};
use crate::db;
use crate::models::{DownloadProgressEvent, DownloadTask, MediaItem};
use crate::AppState;
use chrono::Utc;
use regex::Regex;
use serde_json::Value;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::Arc;
use tauri::{AppHandle, Emitter, Manager};
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Command;
use tokio::sync::{Mutex, Semaphore};
use uuid::Uuid;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

pub struct DownloadManager {
    pub tasks: Mutex<Vec<DownloadTask>>,
    pub active_pids: Mutex<HashMap<String, u32>>,
    pub semaphore: Arc<Semaphore>,
}

impl DownloadManager {
    pub fn new(max_concurrent: usize) -> Self {
        Self {
            tasks: Mutex::new(Vec::new()),
            active_pids: Mutex::new(HashMap::new()),
            semaphore: Arc::new(Semaphore::new(max_concurrent.clamp(1, 4))),
        }
    }
}

pub async fn enqueue_task(
    app: AppHandle,
    url: String,
    title_hint: Option<String>,
    format: String,
    quality: String,
    playlist_id: Option<String>,
) -> Result<DownloadTask, String> {
    let trimmed_url = url.trim().to_string();
    if trimmed_url.is_empty() {
        return Err("Informe uma URL válida.".into());
    }

    let task = DownloadTask {
        id: Uuid::new_v4().to_string(),
        url: trimmed_url.clone(),
        title: title_hint.unwrap_or_else(|| trimmed_url.clone()),
        format: format.to_lowercase(),
        quality: quality.to_lowercase(),
        playlist_id,
        status: "queued".to_string(),
        progress: 0.0,
        speed: "—".to_string(),
        eta: "—".to_string(),
        logs: vec!["Adicionado à fila...".to_string()],
        error: None,
        media_id: None,
    };

    {
        let state = app.state::<AppState>();
        let mut tasks = state.downloads.tasks.lock().await;
        tasks.insert(0, task.clone());
    }

    let task_clone = task.clone();
    let app_clone = app.clone();
    tokio::spawn(async move {
        run_download_task(app_clone, task_clone).await;
    });

    Ok(task)
}

async fn emit_update(
    app: &AppHandle,
    task_id: &str,
    status: &str,
    progress: f32,
    speed: &str,
    eta: &str,
    title: Option<String>,
    log_line: Option<String>,
    error: Option<String>,
    media_id: Option<String>,
) {
    {
        let state = app.state::<AppState>();
        let mut tasks = state.downloads.tasks.lock().await;
        if let Some(t) = tasks.iter_mut().find(|x| x.id == task_id) {
            t.status = status.to_string();
            t.progress = progress;
            t.speed = speed.to_string();
            t.eta = eta.to_string();
            if let Some(ref new_title) = title {
                t.title = new_title.clone();
            }
            if let Some(ref line) = log_line {
                t.logs.push(line.clone());
                if t.logs.len() > 200 {
                    let excess = t.logs.len() - 200;
                    t.logs.drain(0..excess);
                }
            }
            if error.is_some() {
                t.error = error.clone();
            }
            if media_id.is_some() {
                t.media_id = media_id.clone();
            }
        }
    }

    let _ = app.emit(
        "download-progress",
        DownloadProgressEvent {
            task_id: task_id.to_string(),
            status: status.to_string(),
            progress,
            speed: speed.to_string(),
            eta: eta.to_string(),
            title,
            log_line,
            error,
            media_id,
        },
    );
}

async fn fetch_metadata(ytdlp: &Path, url: &str) -> Option<(String, String, f64)> {
    let mut cmd = Command::new(ytdlp);
    cmd.args(["--dump-single-json", "--no-warnings", "--no-playlist", url]);
    #[cfg(target_os = "windows")]
    cmd.creation_flags(CREATE_NO_WINDOW);

    let out = cmd.output().await.ok()?;
    if !out.status.success() {
        return None;
    }
    let val: Value = serde_json::from_slice(&out.stdout).ok()?;
    let title = val.get("title").and_then(|v| v.as_str()).unwrap_or("").to_string();
    let artist = val
        .get("artist")
        .or_else(|| val.get("channel"))
        .or_else(|| val.get("uploader"))
        .and_then(|v| v.as_str())
        .unwrap_or("Desconhecido")
        .to_string();
    let duration = val.get("duration").and_then(|v| v.as_f64()).unwrap_or(0.0);
    Some((title, artist, duration))
}

async fn run_download_task(app: AppHandle, task: DownloadTask) {
    let permit = {
        let state = app.state::<AppState>();
        let sem = state.downloads.semaphore.clone();
        match sem.acquire_owned().await {
            Ok(p) => p,
            Err(_) => return,
        }
    };

    // Verifica se foi cancelado enquanto estava na fila
    {
        let state = app.state::<AppState>();
        let tasks = state.downloads.tasks.lock().await;
        if let Some(t) = tasks.iter().find(|x| x.id == task.id) {
            if t.status == "cancelled" {
                drop(permit);
                return;
            }
        }
    }

    let ytdlp = match find_binary(&app, "yt-dlp") {
        Some(p) => p,
        None => {
            emit_update(
                &app,
                &task.id,
                "error",
                0.0,
                "—",
                "—",
                None,
                Some("Erro: yt-dlp não encontrado.".into()),
                Some("Binário yt-dlp não encontrado em bin/ ou no PATH.".into()),
                None,
            )
            .await;
            drop(permit);
            return;
        }
    };

    let ffmpeg = find_binary(&app, "ffmpeg");

    let (download_dir, clean_titles) = {
        let state = app.state::<AppState>();
        let conn = state.db.lock().unwrap();
        let settings = db::get_settings(&conn, &state.paths.default_downloads_dir.to_string_lossy());
        (PathBuf::from(settings.download_dir), settings.clean_titles)
    };
    let _ = std::fs::create_dir_all(&download_dir);

    emit_update(
        &app,
        &task.id,
        "downloading",
        2.0,
        "—",
        "Obtendo metadados...",
        None,
        Some("Extraindo metadados da mídia...".into()),
        None,
        None,
    )
    .await;

    let mut resolved_title = task.title.clone();
    let mut resolved_artist = "Desconhecido".to_string();
    let mut resolved_duration = 0.0f64;

    if let Some((raw_t, art, dur)) = fetch_metadata(&ytdlp, &task.url).await {
        if !raw_t.is_empty() {
            resolved_title = if clean_titles {
                sanitize_title(&raw_t)
            } else {
                raw_t
            };
        }
        resolved_artist = art;
        resolved_duration = dur;

        emit_update(
            &app,
            &task.id,
            "downloading",
            5.0,
            "—",
            "—",
            Some(resolved_title.clone()),
            Some(format!("Título identificado: {} — {}", resolved_title, resolved_artist)),
            None,
            None,
        )
        .await;
    }

    // Template seguro de arquivo + captura de caminho final via --print after_move:filepath
    let output_template = download_dir.join("%(title).120B [%(id)s].%(ext)s");
    let mut cmd = Command::new(&ytdlp);
    cmd.args([
        "--newline",
        "--no-playlist",
        "--windows-filenames",
        "--write-thumbnail",
        "--convert-thumbnails",
        "jpg",
        "--print",
        "after_move:PULSEDECK_FILEPATH:%(filepath)s",
        "-o",
        &output_template.to_string_lossy(),
    ]);

    if let Some(ref ff) = ffmpeg {
        if let Some(parent) = ff.parent() {
            cmd.args(["--ffmpeg-location", &parent.to_string_lossy()]);
        }
    }

    match task.format.as_str() {
        "mp3" => {
            let quality_arg = match task.quality.as_str() {
                "192" => "192K",
                "128" => "128K",
                _ => "320K",
            };
            cmd.args([
                "-x",
                "--audio-format",
                "mp3",
                "--audio-quality",
                quality_arg,
                "--embed-thumbnail",
                "--add-metadata",
            ]);
        }
        "flac" => {
            cmd.args([
                "-x",
                "--audio-format",
                "flac",
                "--embed-thumbnail",
                "--add-metadata",
            ]);
        }
        _ => {
            let fmt_selector = match task.quality.as_str() {
                "720" => "bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[height<=720][ext=mp4]/b[height<=720]/b",
                "1080" => "bv*[height<=1080][ext=mp4]+ba[ext=m4a]/b[height<=1080][ext=mp4]/b[height<=1080]/b",
                _ => "bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/b",
            };
            cmd.args(["-f", fmt_selector, "--merge-output-format", "mp4"]);
        }
    }

    cmd.arg(&task.url);
    cmd.stdout(Stdio::piped()).stderr(Stdio::piped());

    #[cfg(target_os = "windows")]
    cmd.creation_flags(CREATE_NO_WINDOW);

    let mut child = match cmd.spawn() {
        Ok(c) => c,
        Err(e) => {
            emit_update(
                &app,
                &task.id,
                "error",
                0.0,
                "—",
                "—",
                None,
                Some(format!("Falha ao iniciar processo: {e}")),
                Some(e.to_string()),
                None,
            )
            .await;
            drop(permit);
            return;
        }
    };

    if let Some(pid) = child.id() {
        let state = app.state::<AppState>();
        state.downloads.active_pids.lock().await.insert(task.id.clone(), pid);
    }

    let stdout = child.stdout.take();
    let stderr = child.stderr.take();

    let pct_re = Regex::new(r"\[download\]\s+(\d+(?:\.\d+)?)%").unwrap();
    let speed_re = Regex::new(r"at\s+(\S+/s)").unwrap();
    let eta_re = Regex::new(r"ETA\s+(\S+)").unwrap();

    let mut final_filepath: Option<String> = None;
    let mut last_error_line = String::new();

    if let Some(out) = stdout {
        let mut reader = BufReader::new(out).lines();
        while let Ok(Some(line)) = reader.next_line().await {
            let trimmed = line.trim();
            if trimmed.is_empty() {
                continue;
            }
            if let Some(fp) = trimmed.strip_prefix("PULSEDECK_FILEPATH:") {
                final_filepath = Some(fp.trim().to_string());
                continue;
            }

            let mut status = "downloading";
            let mut progress = 0.0f32;
            let mut speed = "—".to_string();
            let mut eta = "—".to_string();

            if let Some(cap) = pct_re.captures(trimmed) {
                progress = cap[1].parse::<f32>().unwrap_or(0.0);
                if let Some(sc) = speed_re.captures(trimmed) {
                    speed = sc[1].to_string();
                }
                if let Some(ec) = eta_re.captures(trimmed) {
                    eta = ec[1].to_string();
                }
            } else if trimmed.contains("[ExtractAudio]") || trimmed.contains("[Merger]") || trimmed.contains("[EmbedThumbnail]") {
                status = "processing";
                progress = 96.0;
                eta = "Convertendo (FFmpeg)...".to_string();
            } else {
                // Mantém progresso atual se for apenas log informativo
                let state = app.state::<AppState>();
                let tasks = state.downloads.tasks.lock().await;
                if let Some(t) = tasks.iter().find(|x| x.id == task.id) {
                    progress = t.progress;
                    speed = t.speed.clone();
                    eta = t.eta.clone();
                }
            }

            emit_update(
                &app,
                &task.id,
                status,
                progress,
                &speed,
                &eta,
                None,
                Some(trimmed.to_string()),
                None,
                None,
            )
            .await;
        }
    }

    if let Some(err) = stderr {
        let mut reader = BufReader::new(err).lines();
        while let Ok(Some(line)) = reader.next_line().await {
            let trimmed = line.trim();
            if !trimmed.is_empty() {
                last_error_line = trimmed.to_string();
                emit_update(
                    &app,
                    &task.id,
                    "downloading",
                    95.0,
                    "—",
                    "—",
                    None,
                    Some(format!("[stderr] {}", trimmed)),
                    None,
                    None,
                )
                .await;
            }
        }
    }

    let status_exit = child.wait().await;
    {
        let state = app.state::<AppState>();
        state.downloads.active_pids.lock().await.remove(&task.id);
    }

    // Checa se o usuário cancelou manualmente
    {
        let state = app.state::<AppState>();
        let tasks = state.downloads.tasks.lock().await;
        if let Some(t) = tasks.iter().find(|x| x.id == task.id) {
            if t.status == "cancelled" {
                drop(permit);
                return;
            }
        }
    }

    match status_exit {
        Ok(exit) if exit.success() => {
            let mut saved_media_id: Option<String> = None;

            if let Some(fp) = final_filepath {
                let path = PathBuf::from(&fp);
                if path.exists() {
                    // Move thumbnail gerada ao lado do arquivo para pasta de thumbnails
                    let mut thumb_saved: Option<String> = None;
                    let thumb_candidate = path.with_extension("jpg");
                    if thumb_candidate.is_file() {
                        let state = app.state::<AppState>();
                        let dest_thumb = state
                            .paths
                            .thumbnails_dir
                            .join(format!("{}.jpg", Uuid::new_v4()));
                        if std::fs::rename(&thumb_candidate, &dest_thumb).is_ok()
                            || std::fs::copy(&thumb_candidate, &dest_thumb).is_ok()
                        {
                            let _ = std::fs::remove_file(&thumb_candidate);
                            thumb_saved = Some(dest_thumb.to_string_lossy().to_string());
                        }
                    }

                    let size_bytes = std::fs::metadata(&path).map(|m| m.len()).unwrap_or(0);
                    let ext = path
                        .extension()
                        .and_then(|e| e.to_str())
                        .unwrap_or(&task.format)
                        .to_lowercase();

                    let final_title = if resolved_title == task.url {
                        let stem = path.file_stem().and_then(|s| s.to_str()).unwrap_or("Mídia");
                        if clean_titles {
                            sanitize_title(stem)
                        } else {
                            stem.to_string()
                        }
                    } else {
                        resolved_title.clone()
                    };

                    let item = MediaItem {
                        id: Uuid::new_v4().to_string(),
                        title: final_title,
                        artist: resolved_artist,
                        file_path: path.to_string_lossy().to_string(),
                        media_type: if is_video_ext(&path) { "video" } else { "audio" }.to_string(),
                        format: ext,
                        duration_secs: resolved_duration,
                        size_bytes,
                        thumbnail_path: thumb_saved,
                        source_url: Some(task.url.clone()),
                        added_at: Utc::now().to_rfc3339(),
                    };

                    let state = app.state::<AppState>();
                    let conn = state.db.lock().unwrap();
                    if let Ok(mid) = db::upsert_media_item(&conn, &item) {
                        if let Some(ref pl_id) = task.playlist_id {
                            if !pl_id.is_empty() && pl_id != "ALL" {
                                let _ = db::add_to_playlist(&conn, pl_id, &mid);
                            }
                        }
                        saved_media_id = Some(mid);
                    }
                }
            }

            emit_update(
                &app,
                &task.id,
                "completed",
                100.0,
                "—",
                "Concluído",
                None,
                Some("Download finalizado e adicionado à biblioteca.".into()),
                None,
                saved_media_id,
            )
            .await;
            let _ = app.emit("library-updated", ());
        }
        Ok(exit) => {
            let msg = if last_error_line.is_empty() {
                format!("yt-dlp encerrou com código {}", exit.code().unwrap_or(-1))
            } else {
                last_error_line
            };
            emit_update(
                &app,
                &task.id,
                "error",
                0.0,
                "—",
                "—",
                None,
                Some(format!("Falha: {msg}")),
                Some(msg),
                None,
            )
            .await;
        }
        Err(e) => {
            emit_update(
                &app,
                &task.id,
                "error",
                0.0,
                "—",
                "—",
                None,
                Some(format!("Erro ao aguardar processo: {e}")),
                Some(e.to_string()),
                None,
            )
            .await;
        }
    }

    drop(permit);
}

pub async fn cancel_task(app: &AppHandle, task_id: &str) -> Result<(), String> {
    let pid_opt = {
        let state = app.state::<AppState>();
        let pid = state.downloads.active_pids.lock().await.remove(task_id);
        pid
    };

    if let Some(pid) = pid_opt {
        #[cfg(target_os = "windows")]
        {
            let mut killer = Command::new("taskkill");
            killer.args(["/PID", &pid.to_string(), "/T", "/F"]);
            killer.creation_flags(CREATE_NO_WINDOW);
            let _ = killer.output().await;
        }
        #[cfg(not(target_os = "windows"))]
        {
            let _ = Command::new("kill").args(["-9", &pid.to_string()]).output().await;
        }
    }

    emit_update(
        app,
        task_id,
        "cancelled",
        0.0,
        "—",
        "Cancelado",
        None,
        Some("Download cancelado pelo usuário.".into()),
        None,
        None,
    )
    .await;

    Ok(())
}
