export type NavTab = "home" | "search" | "library" | "downloads" | "settings";

export type DownloadFormat = "mp3" | "m4a" | "mp4_720" | "mp4_1080" | "mp4_best";

export type SearchSource = "all" | "youtube" | "soundcloud" | "local";

export type ThemeMode = "light" | "dark";

export type GlassIntensity = "subtle" | "balanced" | "intense";

export interface MediaItem {
  id: string;
  title: string;
  channel: string;
  duration: number;
  file_path: string;
  thumbnail_url?: string | null;
  source_url?: string | null;
  media_type: "audio" | "video" | string;
  format: string;
  file_size: number;
  is_favorite: boolean;
  play_count: number;
  created_at: string;
}

export interface Playlist {
  id: string;
  name: string;
  item_count: number;
  created_at: string;
}

export interface DownloadTask {
  id: string;
  url: string;
  title: string;
  channel: string;
  thumbnail_url?: string | null;
  format: string;
  status: "queued" | "downloading" | "processing" | "completed" | "error" | "cancelled" | string;
  progress: number;
  speed: string;
  eta: string;
  total_size: string;
  file_path?: string | null;
  error?: string | null;
  created_at: string;
}

export interface DownloadRequest {
  url: string;
  format: DownloadFormat | string;
  title?: string | null;
  channel?: string | null;
  thumbnail_url?: string | null;
  duration?: number | null;
}

export interface SearchResult {
  id: string;
  title: string;
  channel: string;
  duration: number;
  view_count?: number | null;
  thumbnail_url?: string | null;
  url: string;
  source: string;
  in_library_id?: string | null;
}

export interface HybridSearchResponse {
  query: string;
  local_results: MediaItem[];
  online_results: SearchResult[];
  online_error?: string | null;
  elapsed_ms: number;
}

export interface UrlProbeResult {
  id: string;
  title: string;
  channel: string;
  duration: number;
  thumbnail_url?: string | null;
  url: string;
  extractor: string;
  view_count?: number | null;
}

export interface AppSettings {
  download_dir: string;
  default_format: DownloadFormat | string;
  max_concurrent: number;
  theme: ThemeMode | string;
  glass_intensity: GlassIntensity | string;
  reduce_motion: boolean;
  embed_thumbnail: boolean;
}

export interface EngineStatus {
  yt_dlp_ready: boolean;
  ffmpeg_ready: boolean;
  yt_dlp_version?: string | null;
  yt_dlp_path?: string | null;
  ffmpeg_path?: string | null;
  is_portable: boolean;
  data_dir: string;
}

export interface ToastItem {
  id: string;
  title: string;
  detail?: string;
  tone: "info" | "success" | "error";
}
