use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaItem {
    pub id: String,
    pub title: String,
    pub artist: String,
    pub file_path: String,
    pub media_type: String, // "audio" | "video"
    pub format: String,     // "mp3" | "mp4" | "flac" | etc.
    pub duration_secs: f64,
    pub size_bytes: u64,
    pub thumbnail_path: Option<String>,
    pub source_url: Option<String>,
    pub added_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Playlist {
    pub id: String,
    pub name: String,
    pub description: String,
    pub item_count: usize,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OnlineSearchResult {
    pub id: String,
    pub title: String,
    pub channel: String,
    pub duration_secs: f64,
    pub thumbnail_url: Option<String>,
    pub webpage_url: String,
    pub view_count: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadTask {
    pub id: String,
    pub url: String,
    pub title: String,
    pub format: String,        // "mp3" | "mp4" | "flac"
    pub quality: String,       // "320" | "192" | "1080" | "720" | "best"
    pub playlist_id: Option<String>,
    pub status: String,        // "queued" | "downloading" | "processing" | "completed" | "error" | "cancelled"
    pub progress: f32,
    pub speed: String,
    pub eta: String,
    pub logs: Vec<String>,
    pub error: Option<String>,
    pub media_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadProgressEvent {
    pub task_id: String,
    pub status: String,
    pub progress: f32,
    pub speed: String,
    pub eta: String,
    pub title: Option<String>,
    pub log_line: Option<String>,
    pub error: Option<String>,
    pub media_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub download_dir: String,
    pub default_format: String,
    pub default_quality: String,
    pub max_concurrent: usize,
    pub clean_titles: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EnvStatus {
    pub ytdlp_found: bool,
    pub ytdlp_path: Option<String>,
    pub ffmpeg_found: bool,
    pub ffmpeg_path: Option<String>,
    pub portable_mode: bool,
    pub data_dir: String,
    pub download_dir: String,
}
