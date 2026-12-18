use std::collections::HashMap;
use std::path::Path;
use std::process::Stdio;
use std::sync::Arc;
use chrono::Utc;
use regex::Regex;
use tauri::{AppHandle, Emitter, Manager};
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Command;
use tokio::sync::{Mutex, Semaphore};
use uuid::Uuid;

use crate::binaries::{apply_no_window, default_download_dir, resolve_binary};
use crate::models::{DownloadRequest, DownloadTask, MediaItem};
use crate::AppState;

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
            semaphore: Arc::new(Semaphore::new(max_concurrent.clamp(1, 6))),
        }
    }
}

async fn update_and_emit(app: &AppHandle, task_id: &str, mutator: impl FnOnce(&mut DownloadTask)) {
    let snapshot = {
        let state = app.state::<AppState>();
        let mut guard = state.downloads.tasks.lock().await;
        let updated = if let Some(t) = guard.iter_mut().find(|t| t.id == task_id) {
            mutator(t);
            Some(t.clone())
        } else {
            None
        };
        updated
    };
    if let Some(task) = snapshot {
        let _ = app.emit("download-progress", &task);
    }
}

pub async fn enqueue_download(app: AppHandle, req: DownloadRequest) -> Result<DownloadTask, String> {
    let url = req.url.trim().to_string();
    if url.is_empty() {
        return Err("URL inválida para download.".to_string());
    }

    let task = DownloadTask {
        id: Uuid::new_v4().to_string(),
        url: url.clone(),
        title: req
            .title
            .clone()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "Preparando download...".to_string()),
        channel: req
            .channel
            .clone()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "PulseDeck".to_string()),
        thumbnail_url: req.thumbnail_url.clone(),
        format: req.format.clone(),
        status: "queued".to_string(),
        progress: 0.0,
        speed: String::new(),
        eta: String::new(),
        total_size: String::new(),
        file_path: None,
        error: None,
        created_at: Utc::now().to_rfc3339(),
    };

    {
        let state = app.state::<AppState>();
        let mut guard = state.downloads.tasks.lock().await;
        guard.insert(0, task.clone());
    }
    let _ = app.emit("download-progress", &task);

    let app_clone = app.clone();
    let task_id = task.id.clone();
    let req_duration = req.duration.unwrap_or(0);

    tokio::spawn(async move {
        run_download_worker(app_clone, task_id, req, req_duration).await;
    });

    Ok(task)
}

async fn run_download_worker(
    app: AppHandle,
    task_id: String,
    req: DownloadRequest,
    hint_duration: u64,
) {
    let semaphore = {
        let state = app.state::<AppState>();
        let sem = Arc::clone(&state.downloads.semaphore);
        sem
    };

    let _permit = match semaphore.acquire_owned().await {
        Ok(p) => p,
        Err(_) => return,
    };

    // Check if cancelled while queued
    let is_cancelled = {
        let state = app.state::<AppState>();
        let guard = state.downloads.tasks.lock().await;
        let cancelled = guard
            .iter()
            .find(|t| t.id == task_id)
            .map(|t| t.status == "cancelled")
            .unwrap_or(true);
        cancelled
    };
    if is_cancelled {
        return;
    }

    let yt_path = match resolve_binary(&app, "yt-dlp") {
        Some(p) => p,
        None => {
            update_and_emit(&app, &task_id, |t| {
                t.status = "error".to_string();
                t.error = Some("Binário yt-dlp não encontrado.".to_string());
            })
            .await;
            return;
        }
    };

    let ff_path = resolve_binary(&app, "ffmpeg");
    let fallback_dir = default_download_dir(&app).to_string_lossy().to_string();
    let settings = {
        let state = app.state::<AppState>();
        let s = state.db.get_settings(&fallback_dir).unwrap_or_else(|_| {
            crate::models::AppSettings {
                download_dir: fallback_dir.clone(),
                default_format: "mp3".to_string(),
                max_concurrent: 3,
                theme: "light".to_string(),
                glass_intensity: "balanced".to_string(),
                reduce_motion: false,
                embed_thumbnail: true,
            }
        });
        s
    };

    let out_dir = Path::new(&settings.download_dir);
    let _ = std::fs::create_dir_all(out_dir);
    let output_template = out_dir
        .join("%(title).140B [%(id)s].%(ext)s")
        .to_string_lossy()
        .to_string();

    update_and_emit(&app, &task_id, |t| {
        t.status = "downloading".to_string();
        t.progress = 1.0;
    })
    .await;

    let mut args: Vec<String> = vec![
        "--newline".to_string(),
        "--progress".to_string(),
        "--no-playlist".to_string(),
        "--concurrent-fragments".to_string(),
        "6".to_string(),
        "--encoding".to_string(),
        "utf-8".to_string(),
        "--windows-filenames".to_string(),
        "--print".to_string(),
        "before_dl:PULSEDECK_META:%(title)s|||%(channel,uploader)s|||%(duration)s|||%(thumbnail)s".to_string(),
        "--print".to_string(),
        "after_move:PULSEDECK_FILE:%(filepath)s".to_string(),
        "-o".to_string(),
        output_template,
    ];

    if let Some(ref ffp) = ff_path {
        if let Some(parent) = ffp.parent() {
            args.push("--ffmpeg-location".to_string());
            args.push(parent.to_string_lossy().to_string());
        }
    }

    let is_audio = matches!(req.format.as_str(), "mp3" | "m4a");
    match req.format.as_str() {
        "mp3" => {
            args.extend([
                "-x".to_string(),
                "--audio-format".to_string(),
                "mp3".to_string(),
                "--audio-quality".to_string(),
                "0".to_string(),
                "--embed-metadata".to_string(),
            ]);
            if settings.embed_thumbnail && ff_path.is_some() {
                args.push("--embed-thumbnail".to_string());
            }
        }
        "m4a" => {
            args.extend([
                "-x".to_string(),
                "--audio-format".to_string(),
                "m4a".to_string(),
                "--audio-quality".to_string(),
                "0".to_string(),
                "--embed-metadata".to_string(),
            ]);
            if settings.embed_thumbnail && ff_path.is_some() {
                args.push("--embed-thumbnail".to_string());
            }
        }
        "mp4_720" => {
            args.extend([
                "-f".to_string(),
                "bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/best[height<=720][ext=mp4]/best[height<=720]".to_string(),
                "--merge-output-format".to_string(),
                "mp4".to_string(),
            ]);
        }
        "mp4_best" => {
            args.extend([
                "-f".to_string(),
                "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best".to_string(),
                "--merge-output-format".to_string(),
                "mp4".to_string(),
            ]);
        }
        _ => {
            // mp4_1080 default
            args.extend([
                "-f".to_string(),
                "bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/best[height<=1080][ext=mp4]/best[height<=1080]".to_string(),
                "--merge-output-format".to_string(),
                "mp4".to_string(),
            ]);
        }
    }

    args.push(req.url.trim().to_string());

    let mut cmd = Command::new(&yt_path);
    cmd.args(&args)
        .env("PYTHONIOENCODING", "utf-8")
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    apply_no_window(&mut cmd);

    let mut child = match cmd.spawn() {
        Ok(c) => c,
        Err(e) => {
            update_and_emit(&app, &task_id, |t| {
                t.status = "error".to_string();
                t.error = Some(format!("Erro ao iniciar download: {}", e));
            })
            .await;
            return;
        }
    };

    if let Some(pid) = child.id() {
        let state = app.state::<AppState>();
        state.downloads.active_pids.lock().await.insert(task_id.clone(), pid);
    }

    let stdout = child.stdout.take();
    let stderr = child.stderr.take();

    let stderr_handle = tokio::spawn(async move {
        let mut lines = Vec::new();
        if let Some(se) = stderr {
            let mut reader = BufReader::new(se).lines();
            while let Ok(Some(line)) = reader.next_line().await {
                if !line.trim().is_empty() {
                    lines.push(line);
                }
            }
        }
        lines.join("
")
    });

    let progress_re = Regex::new(
        r"\[download\]\s+(\d+(?:\.\d+)?)%\s+of\s+~?(\S+)(?:\s+at\s+(\S+))?(?:\s+ETA\s+(\S+))?",
    )
    .ok();

    let mut final_file_path: Option<String> = None;
    let mut meta_title = req.title.clone().unwrap_or_default();
    let mut meta_channel = req.channel.clone().unwrap_or_default();
    let mut meta_duration = hint_duration;
    let mut meta_thumb = req.thumbnail_url.clone();

    if let Some(so) = stdout {
        let mut reader = BufReader::new(so).lines();
        while let Ok(Some(line)) = reader.next_line().await {
            let trimmed = line.trim();
            if let Some(rest) = trimmed.strip_prefix("PULSEDECK_META:") {
                let parts: Vec<&str> = rest.split("|||").collect();
                if parts.len() >= 4 {
                    if !parts[0].is_empty() && parts[0] != "NA" {
                        meta_title = parts[0].to_string();
                    }
                    if !parts[1].is_empty() && parts[1] != "NA" {
                        meta_channel = parts[1].to_string();
                    }
                    if let Ok(d) = parts[2].parse::<f64>() {
                        meta_duration = d.max(0.0).round() as u64;
                    }
                    if parts[3].starts_with("http") {
                        meta_thumb = Some(parts[3].to_string());
                    }
                    let t_c = meta_title.clone();
                    let ch_c = meta_channel.clone();
                    let th_c = meta_thumb.clone();
                    update_and_emit(&app, &task_id, |t| {
                        if !t_c.is_empty() {
                            t.title = t_c;
                        }
                        if !ch_c.is_empty() {
                            t.channel = ch_c;
                        }
                        if th_c.is_some() {
                            t.thumbnail_url = th_c;
                        }
                    })
                    .await;
                }
                continue;
            }

            if let Some(rest) = trimmed.strip_prefix("PULSEDECK_FILE:") {
                let p = rest.trim();
                if !p.is_empty() {
                    final_file_path = Some(p.to_string());
                }
                continue;
            }

            if trimmed.starts_with("[ExtractAudio]")
                || trimmed.starts_with("[Merger]")
                || trimmed.starts_with("[Metadata]")
                || trimmed.starts_with("[EmbedThumbnail]")
            {
                update_and_emit(&app, &task_id, |t| {
                    t.status = "processing".to_string();
                    t.progress = 99.0;
                    t.speed = "Convertendo".to_string();
                    t.eta = "quase lá".to_string();
                })
                .await;
                continue;
            }

            if let Some(ref re) = progress_re {
                if let Some(caps) = re.captures(trimmed) {
                    let pct = caps
                        .get(1)
                        .and_then(|m| m.as_str().parse::<f64>().ok())
                        .unwrap_or(0.0)
                        .clamp(0.0, 99.5);
                    let size = caps.get(2).map(|m| m.as_str().to_string()).unwrap_or_default();
                    let speed = caps.get(3).map(|m| m.as_str().to_string()).unwrap_or_default();
                    let eta = caps.get(4).map(|m| m.as_str().to_string()).unwrap_or_default();
                    update_and_emit(&app, &task_id, |t| {
                        t.status = "downloading".to_string();
                        t.progress = pct;
                        t.total_size = size;
                        t.speed = speed;
                        t.eta = eta;
                    })
                    .await;
                }
            }
        }
    }

    let exit_status = child.wait().await;
    let stderr_text = stderr_handle.await.unwrap_or_default();

    {
        let state = app.state::<AppState>();
        let _removed = state.downloads.active_pids.lock().await.remove(&task_id);
    }

    // Check if cancelled by user
    let was_cancelled = {
        let state = app.state::<AppState>();
        let guard = state.downloads.tasks.lock().await;
        let c = guard
            .iter()
            .find(|t| t.id == task_id)
            .map(|t| t.status == "cancelled")
            .unwrap_or(false);
        c
    };
    if was_cancelled {
        return;
    }

    match exit_status {
        Ok(st) if st.success() => {
            if let Some(fp) = final_file_path {
                let path = Path::new(&fp);
                let file_size = std::fs::metadata(path).map(|m| m.len()).unwrap_or(0);
                let ext = path
                    .extension()
                    .and_then(|e| e.to_str())
                    .unwrap_or(if is_audio { "mp3" } else { "mp4" })
                    .to_lowercase();
                let media_type = if matches!(ext.as_str(), "mp3" | "m4a" | "opus" | "wav" | "flac" | "ogg") {
                    "audio"
                } else {
                    "video"
                };
                let title_final = if !meta_title.is_empty() {
                    meta_title
                } else {
                    path.file_stem()
                        .and_then(|s| s.to_str())
                        .unwrap_or("Mídia Baixada")
                        .to_string()
                };

                let media_item = MediaItem {
                    id: Uuid::new_v4().to_string(),
                    title: title_final.clone(),
                    channel: if meta_channel.is_empty() {
                        "PulseDeck".to_string()
                    } else {
                        meta_channel
                    },
                    duration: meta_duration,
                    file_path: fp.clone(),
                    thumbnail_url: meta_thumb,
                    source_url: Some(req.url.trim().to_string()),
                    media_type: media_type.to_string(),
                    format: ext,
                    file_size,
                    is_favorite: false,
                    play_count: 0,
                    created_at: Utc::now().to_rfc3339(),
                };

                {
                    let state = app.state::<AppState>();
                    let _ = state.db.insert_media(&media_item);
                }

                update_and_emit(&app, &task_id, |t| {
                    t.status = "completed".to_string();
                    t.progress = 100.0;
                    t.speed = String::new();
                    t.eta = "Concluído".to_string();
                    t.file_path = Some(fp);
                    t.title = title_final;
                })
                .await;

                let _ = app.emit("download-completed", &media_item);
            } else {
                update_and_emit(&app, &task_id, |t| {
                    t.status = "completed".to_string();
                    t.progress = 100.0;
                    t.eta = "Concluído".to_string();
                })
                .await;
            }
        }
        _ => {
            let short_err = stderr_text
                .lines()
                .rev()
                .find(|l| !l.trim().is_empty())
                .unwrap_or("Falha ao concluir o download.")
                .to_string();
            update_and_emit(&app, &task_id, |t| {
                t.status = "error".to_string();
                t.error = Some(short_err);
                t.speed = String::new();
                t.eta = String::new();
            })
            .await;
        }
    }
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
            let mut cmd = Command::new("taskkill");
            cmd.args(["/PID", &pid.to_string(), "/T", "/F"]);
            apply_no_window(&mut cmd);
            let _ = cmd.status().await;
        }
        #[cfg(not(target_os = "windows"))]
        {
            let mut cmd = Command::new("kill");
            cmd.args(["-9", &pid.to_string()]);
            let _ = cmd.status().await;
        }
    }

    update_and_emit(app, task_id, |t| {
        t.status = "cancelled".to_string();
        t.speed = String::new();
        t.eta = "Cancelado".to_string();
    })
    .await;

    Ok(())
}

pub async fn list_tasks(app: &AppHandle) -> Vec<DownloadTask> {
    let state = app.state::<AppState>();
    let guard = state.downloads.tasks.lock().await;
    let list = guard.clone();
    list
}

pub async fn clear_finished_tasks(app: &AppHandle) -> Vec<DownloadTask> {
    let state = app.state::<AppState>();
    let mut guard = state.downloads.tasks.lock().await;
    guard.retain(|t| matches!(t.status.as_str(), "queued" | "downloading" | "processing"));
    let list = guard.clone();
    list
}
