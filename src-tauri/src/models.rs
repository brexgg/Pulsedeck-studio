use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MediaItem {
    pub id: String,
    pub title: String,
    pub channel: String,
    pub duration: u64,
    pub file_path: String,
    pub thumbnail_url: Option<String>,
    pub source_url: Option<String>,
    pub media_type: String, // "audio" | "video"
    pub format: String,     // "mp3" | "m4a" | "mp4" etc.
    pub file_size: u64,
    pub is_favorite: bool,
    pub play_count: u64,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Playlist {
    pub id: String,
    pub name: String,
    pub item_count: u64,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DownloadTask {
    pub id: String,
    pub url: String,
    pub title: String,
    pub channel: String,
    pub thumbnail_url: Option<String>,
    pub format: String, // "mp3" | "m4a" | "mp4_1080" | "mp4_720" | "mp4_best"
    pub status: String, // "queued" | "downloading" | "processing" | "completed" | "error" | "cancelled"
    pub progress: f64,
    pub speed: String,
    pub eta: String,
    pub total_size: String,
    pub file_path: Option<String>,
    pub error: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DownloadRequest {
    pub url: String,
    pub format: String,
    pub title: Option<String>,
    pub channel: Option<String>,
    pub thumbnail_url: Option<String>,
    pub duration: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SearchResult {
    pub id: String,
    pub title: String,
    pub channel: String,
    pub duration: u64,
    pub view_count: Option<u64>,
    pub thumbnail_url: Option<String>,
    pub url: String,
    pub source: String, // "youtube" | "soundcloud" | "web"
    pub in_library_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HybridSearchResponse {
    pub query: String,
    pub local_results: Vec<MediaItem>,
    pub online_results: Vec<SearchResult>,
    pub online_error: Option<String>,
    pub elapsed_ms: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UrlProbeResult {
    pub id: String,
    pub title: String,
    pub channel: String,
    pub duration: u64,
    pub thumbnail_url: Option<String>,
    pub url: String,
    pub extractor: String,
    pub view_count: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppSettings {
    pub download_dir: String,
    pub default_format: String,
    pub max_concurrent: usize,
    pub theme: String,           // "light" | "dark"
    pub glass_intensity: String, // "subtle" | "balanced" | "intense"
    pub reduce_motion: bool,
    pub embed_thumbnail: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EngineStatus {
    pub yt_dlp_ready: bool,
    pub ffmpeg_ready: bool,
    pub yt_dlp_version: Option<String>,
    pub yt_dlp_path: Option<String>,
    pub ffmpeg_path: Option<String>,
    pub is_portable: bool,
    pub data_dir: String,
}
