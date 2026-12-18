export interface MediaItem {
  id: string;
  title: string;
  artist: string;
  filePath: string;
  mediaType: "audio" | "video";
  format: string;
  durationSecs: number;
  sizeBytes: number;
  thumbnailPath: string | null;
  sourceUrl: string | null;
  addedAt: string;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  itemCount: number;
  createdAt: string;
}

export interface OnlineSearchResult {
  id: string;
  title: string;
  channel: string;
  durationSecs: number;
  thumbnailUrl: string | null;
  webpageUrl: string;
  viewCount: number | null;
}

export interface DownloadTask {
  id: string;
  url: string;
  title: string;
  format: string;
  quality: string;
  playlistId: string | null;
  status: "queued" | "downloading" | "processing" | "completed" | "error" | "cancelled";
  progress: number;
  speed: string;
  eta: string;
  logs: string[];
  error: string | null;
  mediaId: string | null;
}

export interface DownloadProgressEvent {
  taskId: string;
  status: DownloadTask["status"];
  progress: number;
  speed: string;
  eta: string;
  title: string | null;
  logLine: string | null;
  error: string | null;
  mediaId: string | null;
}

export interface AppSettings {
  downloadDir: string;
  defaultFormat: string;
  defaultQuality: string;
  maxConcurrent: number;
  cleanTitles: boolean;
}

export interface EnvStatus {
  ytdlpFound: boolean;
  ytdlpPath: string | null;
  ffmpegFound: boolean;
  ffmpegPath: string | null;
  portableMode: boolean;
  dataDir: string;
  downloadDir: string;
}

export type ActiveTab = "home" | "library" | "search" | "downloads" | "video" | "settings";
export type RepeatMode = "off" | "all" | "one";
