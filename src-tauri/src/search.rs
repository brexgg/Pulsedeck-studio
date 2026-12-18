use crate::binaries::{find_binary, sanitize_title};
use crate::models::OnlineSearchResult;
use serde_json::Value;
use tauri::AppHandle;
use tokio::process::Command;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

pub async fn search_youtube(app: &AppHandle, query: &str, limit: usize) -> Result<Vec<OnlineSearchResult>, String> {
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return Ok(vec![]);
    }

    let ytdlp = find_binary(app, "yt-dlp")
        .ok_or_else(|| "Binário yt-dlp não encontrado. Rode scripts/fetch-sidecars.ps1 ou coloque yt-dlp.exe em bin/.".to_string())?;

    let search_expr = format!("ytsearch{}:{}", limit.clamp(1, 20), trimmed);

    let mut cmd = Command::new(ytdlp);
    cmd.args([
        "--dump-json",
        "--flat-playlist",
        "--no-warnings",
        "--skip-download",
        &search_expr,
    ]);

    #[cfg(target_os = "windows")]
    cmd.creation_flags(CREATE_NO_WINDOW);

    let output = cmd
        .output()
        .await
        .map_err(|e| format!("Falha ao executar busca no yt-dlp: {e}"))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("yt-dlp retornou erro na busca: {}", stderr.trim()));
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    let mut results = Vec::new();

    for line in stdout.lines() {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        if let Ok(v) = serde_json::from_str::<Value>(line) {
            let id = v.get("id").and_then(|x| x.as_str()).unwrap_or("").to_string();
            if id.is_empty() {
                continue;
            }
            let raw_title = v.get("title").and_then(|x| x.as_str()).unwrap_or("Sem título");
            let channel = v
                .get("channel")
                .or_else(|| v.get("uploader"))
                .and_then(|x| x.as_str())
                .unwrap_or("YouTube")
                .to_string();
            let duration_secs = v.get("duration").and_then(|x| x.as_f64()).unwrap_or(0.0);
            let view_count = v.get("view_count").and_then(|x| x.as_u64());

            let webpage_url = v
                .get("url")
                .or_else(|| v.get("webpage_url"))
                .and_then(|x| x.as_str())
                .map(|u| {
                    if u.starts_with("http") {
                        u.to_string()
                    } else {
                        format!("https://www.youtube.com/watch?v={id}")
                    }
                })
                .unwrap_or_else(|| format!("https://www.youtube.com/watch?v={id}"));

            let thumbnail_url = v
                .get("thumbnails")
                .and_then(|t| t.as_array())
                .and_then(|arr| arr.last())
                .and_then(|t| t.get("url"))
                .and_then(|u| u.as_str())
                .map(|s| s.to_string())
                .or_else(|| Some(format!("https://i.ytimg.com/vi/{id}/hqdefault.jpg")));

            results.push(OnlineSearchResult {
                id,
                title: sanitize_title(raw_title),
                channel,
                duration_secs,
                thumbnail_url,
                webpage_url,
                view_count,
            });
        }
    }

    Ok(results)
}
