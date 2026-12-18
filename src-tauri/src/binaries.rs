use std::path::PathBuf;
use std::process::Stdio;
use tauri::{AppHandle, Manager};
use tokio::process::Command;

use crate::models::EngineStatus;

#[cfg(target_os = "windows")]
pub fn apply_no_window(cmd: &mut Command) {
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    cmd.creation_flags(CREATE_NO_WINDOW);
}

#[cfg(not(target_os = "windows"))]
pub fn apply_no_window(_cmd: &mut Command) {}

#[cfg(target_os = "windows")]
pub fn apply_no_window_std(cmd: &mut std::process::Command) {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    cmd.creation_flags(CREATE_NO_WINDOW);
}

#[cfg(not(target_os = "windows"))]
pub fn apply_no_window_std(_cmd: &mut std::process::Command) {}

pub fn exe_dir() -> Option<PathBuf> {
    std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.to_path_buf()))
}

pub fn is_portable_mode() -> bool {
    exe_dir()
        .map(|d| d.join("portable.flag").exists())
        .unwrap_or(false)
}

pub fn resolve_data_dir(app: &AppHandle) -> PathBuf {
    if is_portable_mode() {
        if let Some(dir) = exe_dir() {
            let p = dir.join("data");
            let _ = std::fs::create_dir_all(&p);
            return p;
        }
    }
    let dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| dirs::data_local_dir().unwrap_or_else(|| PathBuf::from(".")).join("PulseDeckStudio"));
    let _ = std::fs::create_dir_all(&dir);
    dir
}

pub fn default_download_dir(app: &AppHandle) -> PathBuf {
    if is_portable_mode() {
        let p = resolve_data_dir(app).join("Downloads");
        let _ = std::fs::create_dir_all(&p);
        return p;
    }
    let base = dirs::download_dir()
        .or_else(dirs::audio_dir)
        .unwrap_or_else(|| resolve_data_dir(app));
    let p = base.join("PulseDeck");
    let _ = std::fs::create_dir_all(&p);
    p
}

fn bin_filename(name: &str) -> String {
    #[cfg(target_os = "windows")]
    {
        format!("{}.exe", name)
    }
    #[cfg(not(target_os = "windows"))]
    {
        name.to_string()
    }
}

pub fn resolve_binary(app: &AppHandle, name: &str) -> Option<PathBuf> {
    let fname = bin_filename(name);
    let mut candidates: Vec<PathBuf> = Vec::new();

    // 1. Portable / next-to-exe bin/
    if let Some(ed) = exe_dir() {
        candidates.push(ed.join("bin").join(&fname));
        candidates.push(ed.join(&fname));
    }

    // 2. Tauri resource dir bin/
    if let Ok(res_dir) = app.path().resource_dir() {
        candidates.push(res_dir.join("bin").join(&fname));
        candidates.push(res_dir.join(&fname));
    }

    // 3. App data dir bin/
    let data_dir = resolve_data_dir(app);
    candidates.push(data_dir.join("bin").join(&fname));

    // 4. Dev fallback: src-tauri/bin/
    if let Ok(cwd) = std::env::current_dir() {
        candidates.push(cwd.join("bin").join(&fname));
        candidates.push(cwd.join("src-tauri").join("bin").join(&fname));
    }

    for cand in candidates {
        if cand.is_file() {
            return Some(cand);
        }
    }

    // 5. Fallback to system PATH
    let lookup_cmd = if cfg!(target_os = "windows") { "where" } else { "which" };
    let mut cmd = std::process::Command::new(lookup_cmd);
    cmd.arg(&fname)
        .stdout(Stdio::piped())
        .stderr(Stdio::null());
    apply_no_window_std(&mut cmd);

    if let Ok(out) = cmd.output() {
        if out.status.success() {
            let stdout = String::from_utf8_lossy(&out.stdout);
            if let Some(first_line) = stdout.lines().next() {
                let p = PathBuf::from(first_line.trim());
                if p.is_file() {
                    return Some(p);
                }
            }
        }
    }

    None
}

pub async fn get_engine_status(app: &AppHandle) -> EngineStatus {
    let yt_path = resolve_binary(app, "yt-dlp");
    let ff_path = resolve_binary(app, "ffmpeg");
    let data_dir = resolve_data_dir(app);

    let mut yt_version = None;
    if let Some(ref p) = yt_path {
        let mut cmd = Command::new(p);
        cmd.arg("--version")
            .env("PYTHONIOENCODING", "utf-8")
            .stdout(Stdio::piped())
            .stderr(Stdio::null());
        apply_no_window(&mut cmd);
        if let Ok(out) = cmd.output().await {
            if out.status.success() {
                let v = String::from_utf8_lossy(&out.stdout).trim().to_string();
                if !v.is_empty() {
                    yt_version = Some(v);
                }
            }
        }
    }

    EngineStatus {
        yt_dlp_ready: yt_path.is_some(),
        ffmpeg_ready: ff_path.is_some(),
        yt_dlp_version: yt_version,
        yt_dlp_path: yt_path.map(|p| p.to_string_lossy().to_string()),
        ffmpeg_path: ff_path.map(|p| p.to_string_lossy().to_string()),
        is_portable: is_portable_mode(),
        data_dir: data_dir.to_string_lossy().to_string(),
    }
}

pub async fn update_yt_dlp(app: &AppHandle) -> Result<String, String> {
    let yt_path = resolve_binary(app, "yt-dlp")
        .ok_or_else(|| "Binário yt-dlp não encontrado para atualização.".to_string())?;

    let mut cmd = Command::new(&yt_path);
    cmd.arg("-U")
        .env("PYTHONIOENCODING", "utf-8")
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    apply_no_window(&mut cmd);

    let out = cmd
        .output()
        .await
        .map_err(|e| format!("Falha ao executar yt-dlp -U: {}", e))?;

    let stdout = String::from_utf8_lossy(&out.stdout).trim().to_string();
    let stderr = String::from_utf8_lossy(&out.stderr).trim().to_string();

    if out.status.success() {
        Ok(if stdout.is_empty() {
            "yt-dlp atualizado com sucesso!".to_string()
        } else {
            stdout
        })
    } else {
        Err(if stderr.is_empty() { stdout } else { stderr })
    }
}
