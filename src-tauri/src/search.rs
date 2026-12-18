use std::process::Stdio;
use std::time::{Duration, Instant};
use serde_json::Value;
use tauri::{AppHandle, Manager};
use tokio::process::Command;

use crate::binaries::{apply_no_window, resolve_binary};
use crate::models::{HybridSearchResponse, SearchResult, UrlProbeResult};
use crate::AppState;

fn is_url(input: &str) -> bool {
    let lower = input.trim().to_lowercase();
    lower.starts_with("http://") || lower.starts_with("https://")
}

fn parse_duration_str(s: &str) -> u64 {
    let parts: Vec<u64> = s
        .trim()
        .split(':')
        .filter_map(|p| p.parse::<u64>().ok())
        .collect();
    match parts.len() {
        3 => parts[0] * 3600 + parts[1] * 60 + parts[2],
        2 => parts[0] * 60 + parts[1],
        1 => parts[0],
        _ => 0,
    }
}

fn extract_duration(v: &Value) -> u64 {
    if let Some(d) = v.get("duration").and_then(|x| x.as_f64()) {
        return d.max(0.0).round() as u64;
    }
    if let Some(d) = v.get("duration").and_then(|x| x.as_u64()) {
        return d;
    }
    if let Some(ds) = v.get("duration_string").and_then(|x| x.as_str()) {
        return parse_duration_str(ds);
    }
    0
}

fn extract_thumbnail(v: &Value, video_id: &str, source: &str) -> Option<String> {
    if let Some(t) = v.get("thumbnail").and_then(|x| x.as_str()) {
        if t.starts_with("http") {
            return Some(t.to_string());
        }
    }
    if let Some(arr) = v.get("thumbnails").and_then(|x| x.as_array()) {
        // Pick the last valid http thumbnail (usually highest quality)
        for item in arr.iter().rev() {
            if let Some(u) = item.get("url").and_then(|x| x.as_str()) {
                if u.starts_with("http") {
                    return Some(u.to_string());
                }
            }
        }
    }
    if source == "youtube" && !video_id.is_empty() && video_id.len() >= 8 {
        return Some(format!("https://i.ytimg.com/vi/{}/hqdefault.jpg", video_id));
    }
    None
}

fn extract_url(v: &Value, video_id: &str, source: &str) -> Option<String> {
    for key in ["webpage_url", "original_url", "url"] {
        if let Some(u) = v.get(key).and_then(|x| x.as_str()) {
            if u.starts_with("http://") || u.starts_with("https://") {
                return Some(u.to_string());
            }
        }
    }
    if source == "youtube" && !video_id.is_empty() {
        return Some(format!("https://www.youtube.com/watch?v={}", video_id));
    }
    None
}

fn detect_source(v: &Value, fallback: &str) -> String {
    let ie = v
        .get("ie_key")
        .or_else(|| v.get("extractor_key"))
        .or_else(|| v.get("extractor"))
        .and_then(|x| x.as_str())
        .unwrap_or("")
        .to_lowercase();
    if ie.contains("youtube") {
        "youtube".to_string()
    } else if ie.contains("soundcloud") {
        "soundcloud".to_string()
    } else if !ie.is_empty() {
        ie
    } else {
        fallback.to_string()
    }
}

fn parse_ndjson_entry(v: &Value, default_source: &str) -> Option<SearchResult> {
    let title = v
        .get("title")
        .and_then(|x| x.as_str())
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())?
        .to_string();

    let id = v
        .get("id")
        .and_then(|x| x.as_str())
        .unwrap_or("")
        .to_string();

    let source = detect_source(v, default_source);
    let url = extract_url(v, &id, &source)?;
    let channel = v
        .get("channel")
        .or_else(|| v.get("uploader"))
        .or_else(|| v.get("artist"))
        .or_else(|| v.get("creator"))
        .and_then(|x| x.as_str())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| {
            if source == "soundcloud" {
                "SoundCloud".to_string()
            } else {
                "YouTube".to_string()
            }
        });

    let duration = extract_duration(v);
    let view_count = v.get("view_count").and_then(|x| x.as_u64());
    let thumbnail_url = extract_thumbnail(v, &id, &source);

    Some(SearchResult {
        id: if id.is_empty() { url.clone() } else { id },
        title,
        channel,
        duration,
        view_count,
        thumbnail_url,
        url,
        source,
        in_library_id: None,
    })
}

pub async fn hybrid_search(
    app: &AppHandle,
    query: &str,
    source: &str,
    limit: usize,
) -> Result<HybridSearchResponse, String> {
    let started = Instant::now();
    let trimmed = query.trim();

    if trimmed.is_empty() {
        return Ok(HybridSearchResponse {
            query: String::new(),
            local_results: Vec::new(),
            online_results: Vec::new(),
            online_error: None,
            elapsed_ms: 0,
        });
    }

    // 1. Instant local SQLite search
    let local_results = {
        let state = app.state::<AppState>();
        let res = state.db.search_local_media(trimmed, 24).unwrap_or_default();
        res
    };

    if source == "local" {
        return Ok(HybridSearchResponse {
            query: trimmed.to_string(),
            local_results,
            online_results: Vec::new(),
            online_error: None,
            elapsed_ms: started.elapsed().as_millis() as u64,
        });
    }

    // 2. Online search via yt-dlp (NDJSON line-by-line for maximum resilience)
    let yt_path = match resolve_binary(app, "yt-dlp") {
        Some(p) => p,
        None => {
            return Ok(HybridSearchResponse {
                query: trimmed.to_string(),
                local_results,
                online_results: Vec::new(),
                online_error: Some(
                    "Motor yt-dlp não encontrado. Verifique a pasta bin/ ou reinstale os binários."
                        .to_string(),
                ),
                elapsed_ms: started.elapsed().as_millis() as u64,
            });
        }
    };

    let clamped_limit = limit.clamp(4, 24);
    let direct_url = is_url(trimmed);
    let default_src = if direct_url {
        "web"
    } else if source == "soundcloud" {
        "soundcloud"
    } else {
        "youtube"
    };

    let target_arg = if direct_url {
        trimmed.to_string()
    } else if source == "soundcloud" {
        format!("scsearch{}:{}", clamped_limit, trimmed)
    } else {
        format!("ytsearch{}:{}", clamped_limit, trimmed)
    };

    let mut cmd = Command::new(&yt_path);
    if direct_url {
        cmd.args([
            "--dump-json",
            "--no-playlist",
            "--no-warnings",
            "--ignore-errors",
            "--skip-download",
            "--encoding",
            "utf-8",
            "--socket-timeout",
            "15",
            &target_arg,
        ]);
    } else {
        cmd.args([
            "--flat-playlist",
            "--dump-json",
            "--no-playlist",
            "--no-warnings",
            "--ignore-errors",
            "--skip-download",
            "--encoding",
            "utf-8",
            "--socket-timeout",
            "15",
            &target_arg,
        ]);
    }

    cmd.env("PYTHONIOENCODING", "utf-8")
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    apply_no_window(&mut cmd);

    let output_res = tokio::time::timeout(Duration::from_secs(28), cmd.output()).await;

    let mut online_results: Vec<SearchResult> = Vec::new();
    let mut online_error: Option<String> = None;

    match output_res {
        Err(_) => {
            online_error = Some(
                "A busca online demorou demais (timeout de 28s). Verifique sua conexão ou tente atualizar o yt-dlp."
                    .to_string(),
            );
        }
        Ok(Err(e)) => {
            online_error = Some(format!("Erro ao executar yt-dlp: {}", e));
        }
        Ok(Ok(out)) => {
            let stdout = String::from_utf8_lossy(&out.stdout);
            let stderr = String::from_utf8_lossy(&out.stderr);

            for line in stdout.lines() {
                let clean = line.trim();
                if !clean.starts_with('{') {
                    continue;
                }
                if let Ok(val) = serde_json::from_str::<Value>(clean) {
                    // Handle single JSON playlist wrapper just in case
                    if let Some(entries) = val.get("entries").and_then(|e| e.as_array()) {
                        for entry in entries {
                            if let Some(item) = parse_ndjson_entry(entry, default_src) {
                                online_results.push(item);
                            }
                        }
                    } else if let Some(item) = parse_ndjson_entry(&val, default_src) {
                        online_results.push(item);
                    }
                }
            }

            if online_results.is_empty() && !out.status.success() {
                let err_msg = stderr
                    .lines()
                    .filter(|l| !l.trim().is_empty())
                    .take(2)
                    .collect::<Vec<_>>()
                    .join(" ");
                online_error = Some(if err_msg.is_empty() {
                    "Nenhum resultado online retornado pelo yt-dlp. Tente atualizar o motor em Configurações."
                        .to_string()
                } else {
                    err_msg
                });
            }
        }
    }

    // Cross-reference online results with local SQLite library
    if !online_results.is_empty() {
        let state = app.state::<AppState>();
        for item in &mut online_results {
            item.in_library_id = state
                .db
                .find_media_id_by_url_or_video_id(&item.url, &item.id);
        }
    }

    Ok(HybridSearchResponse {
        query: trimmed.to_string(),
        local_results,
        online_results,
        online_error,
        elapsed_ms: started.elapsed().as_millis() as u64,
    })
}

pub async fn probe_url(app: &AppHandle, url: &str) -> Result<UrlProbeResult, String> {
    let trimmed = url.trim();
    if !is_url(trimmed) {
        return Err("Cole um link válido começando com http:// ou https://".to_string());
    }

    let yt_path = resolve_binary(app, "yt-dlp")
        .ok_or_else(|| "Binário yt-dlp não encontrado.".to_string())?;

    let mut cmd = Command::new(&yt_path);
    cmd.args([
        "--dump-json",
        "--no-playlist",
        "--no-warnings",
        "--skip-download",
        "--encoding",
        "utf-8",
        "--socket-timeout",
        "15",
        trimmed,
    ])
    .env("PYTHONIOENCODING", "utf-8")
    .stdout(Stdio::piped())
    .stderr(Stdio::piped());
    apply_no_window(&mut cmd);

    let out = tokio::time::timeout(Duration::from_secs(20), cmd.output())
        .await
        .map_err(|_| "Tempo esgotado ao analisar o link.".to_string())?
        .map_err(|e| format!("Falha ao executar yt-dlp: {}", e))?;

    if !out.status.success() {
        let stderr = String::from_utf8_lossy(&out.stderr).trim().to_string();
        return Err(if stderr.is_empty() {
            "Não foi possível extrair informações desse link.".to_string()
        } else {
            stderr
        });
    }

    let stdout = String::from_utf8_lossy(&out.stdout);
    let first_json = stdout
        .lines()
        .find(|l| l.trim().starts_with('{'))
        .ok_or_else(|| "Resposta inválida do yt-dlp.".to_string())?;

    let v: Value = serde_json::from_str(first_json)
        .map_err(|e| format!("Erro ao decodificar metadados: {}", e))?;

    let id = v
        .get("id")
        .and_then(|x| x.as_str())
        .unwrap_or("")
        .to_string();
    let extractor = detect_source(&v, "web");
    let title = v
        .get("title")
        .and_then(|x| x.as_str())
        .unwrap_or("Mídia sem título")
        .to_string();
    let channel = v
        .get("channel")
        .or_else(|| v.get("uploader"))
        .or_else(|| v.get("artist"))
        .and_then(|x| x.as_str())
        .unwrap_or("Desconhecido")
        .to_string();

    Ok(UrlProbeResult {
        id: id.clone(),
        title,
        channel,
        duration: extract_duration(&v),
        thumbnail_url: extract_thumbnail(&v, &id, &extractor),
        url: extract_url(&v, &id, &extractor).unwrap_or_else(|| trimmed.to_string()),
        extractor,
        view_count: v.get("view_count").and_then(|x| x.as_u64()),
    })
}
