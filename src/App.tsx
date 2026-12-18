import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";
import { Maximize2, Film, X, Music } from "lucide-react";

import {
  ActiveTab,
  AppSettings,
  DownloadProgressEvent,
  DownloadTask,
  EnvStatus,
  MediaItem,
  OnlineSearchResult,
  Playlist,
  RepeatMode,
} from "./types/media";
import { toAssetUrl } from "./lib/format";
import { TitleBar } from "./components/TitleBar";
import { Sidebar } from "./components/Sidebar";
import { PlayerBar } from "./components/PlayerBar";
import { HomeView } from "./views/HomeView";
import { SearchView } from "./views/SearchView";
import { LibraryView } from "./views/LibraryView";
import { DownloadsView } from "./views/DownloadsView";
import { SettingsView } from "./views/SettingsView";

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("home");
  const [envStatus, setEnvStatus] = useState<EnvStatus | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string>("ALL");
  const [mediaFilter, setMediaFilter] = useState<"all" | "audio" | "video">("all");
  const [libraryItems, setLibraryItems] = useState<MediaItem[]>([]);
  const [allMediaCache, setAllMediaCache] = useState<MediaItem[]>([]);

  // Hybrid Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [onlineResults, setOnlineResults] = useState<OnlineSearchResult[]>([]);
  const [searchingOnline, setSearchingOnline] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Download Queue State
  const [tasks, setTasks] = useState<DownloadTask[]>([]);

  // Unified HTML5 Media Engine (uses a single <video> element for both audio & video so switching tabs NEVER stops playback)
  const mediaRef = useRef<HTMLVideoElement | null>(null);
  const [queue, setQueue] = useState<MediaItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>("off");
  const [showQueueDrawer, setShowQueueDrawer] = useState(false);

  const currentTrack = currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;

  const refreshEnvAndSettings = useCallback(async () => {
    try {
      const [env, cfg] = await Promise.all([
        invoke<EnvStatus>("get_env_status"),
        invoke<AppSettings>("get_settings"),
      ]);
      setEnvStatus(env);
      setSettings(cfg);
    } catch {}
  }, []);

  const refreshPlaylists = useCallback(async () => {
    try {
      const list = await invoke<Playlist[]>("get_playlists");
      setPlaylists(list);
    } catch {}
  }, []);

  const refreshLibrary = useCallback(async () => {
    try {
      const [filtered, all] = await Promise.all([
        invoke<MediaItem[]>("get_library", {
          playlistId: selectedPlaylistId === "ALL" ? null : selectedPlaylistId,
          mediaFilter: mediaFilter === "all" ? null : mediaFilter,
          query: null,
        }),
        invoke<MediaItem[]>("get_library", {
          playlistId: null,
          mediaFilter: null,
          query: null,
        }),
      ]);
      setLibraryItems(filtered);
      setAllMediaCache(all);
    } catch {}
  }, [selectedPlaylistId, mediaFilter]);

  const refreshDownloads = useCallback(async () => {
    try {
      const q = await invoke<DownloadTask[]>("get_download_queue");
      setTasks(q);
    } catch {}
  }, []);

  // Initial load + Tauri Event Listeners
  useEffect(() => {
    refreshEnvAndSettings();
    refreshPlaylists();
    refreshDownloads();

    const unlistenProgress = listen<DownloadProgressEvent>("download-progress", (event) => {
      const p = event.payload;
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== p.taskId) return t;
          const nextLogs = p.logLine ? [...t.logs.slice(-199), p.logLine] : t.logs;
          return {
            ...t,
            status: p.status,
            progress: p.progress,
            speed: p.speed,
            eta: p.eta,
            title: p.title ?? t.title,
            logs: nextLogs,
            error: p.error ?? t.error,
            mediaId: p.mediaId ?? t.mediaId,
          };
        })
      );
    });

    const unlistenLibrary = listen("library-updated", () => {
      refreshLibrary();
      refreshPlaylists();
    });

    return () => {
      unlistenProgress.then((fn) => fn());
      unlistenLibrary.then((fn) => fn());
    };
  }, [refreshEnvAndSettings, refreshPlaylists, refreshDownloads, refreshLibrary]);

  useEffect(() => {
    refreshLibrary();
  }, [refreshLibrary]);

  // Apply volume & mute to <video>
  useEffect(() => {
    if (mediaRef.current) {
      mediaRef.current.volume = volume;
      mediaRef.current.muted = muted;
    }
  }, [volume, muted]);

  // Load new track into media element
  useEffect(() => {
    const el = mediaRef.current;
    if (!el || !currentTrack) return;
    const src = toAssetUrl(currentTrack.filePath);
    if (!src) return;
    el.src = src;
    el.play()
      .then(() => setIsPlaying(true))
      .catch(() => setIsPlaying(false));
  }, [currentTrack?.id]);

  const playTrack = useCallback((track: MediaItem, contextQueue: MediaItem[]) => {
    const list = contextQueue.length > 0 ? contextQueue : [track];
    const idx = list.findIndex((x) => x.id === track.id);
    setQueue(list);
    setCurrentIndex(idx >= 0 ? idx : 0);
    if (track.mediaType === "video") {
      setActiveTab("video");
    }
  }, []);

  const togglePlay = useCallback(() => {
    const el = mediaRef.current;
    if (!el || !currentTrack) return;
    if (el.paused) {
      el.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      el.pause();
      setIsPlaying(false);
    }
  }, [currentTrack]);

  const handleNext = useCallback(() => {
    if (queue.length === 0) return;
    if (shuffle && queue.length > 1) {
      let nextIdx = currentIndex;
      while (nextIdx === currentIndex) {
        nextIdx = Math.floor(Math.random() * queue.length);
      }
      setCurrentIndex(nextIdx);
      return;
    }
    if (currentIndex + 1 < queue.length) {
      setCurrentIndex(currentIndex + 1);
    } else if (repeatMode === "all") {
      setCurrentIndex(0);
    }
  }, [queue.length, shuffle, currentIndex, repeatMode]);

  const handlePrev = useCallback(() => {
    const el = mediaRef.current;
    if (el && el.currentTime > 3) {
      el.currentTime = 0;
      return;
    }
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  }, [currentIndex]);

  const handleEnded = useCallback(() => {
    if (repeatMode === "one" && mediaRef.current) {
      mediaRef.current.currentTime = 0;
      mediaRef.current.play().catch(() => {});
      return;
    }
    handleNext();
  }, [repeatMode, handleNext]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      } else if (e.code === "ArrowRight" && mediaRef.current) {
        mediaRef.current.currentTime = Math.min(duration, mediaRef.current.currentTime + 5);
      } else if (e.code === "ArrowLeft" && mediaRef.current) {
        mediaRef.current.currentTime = Math.max(0, mediaRef.current.currentTime - 5);
      } else if (e.key.toLowerCase() === "m") {
        setMuted((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [togglePlay, duration]);

  // Actions
  const handleStartDownload = async (
    url: string,
    format: string,
    quality: string,
    playlistId: string | null,
    titleHint?: string
  ) => {
    const created = await invoke<DownloadTask>("enqueue_download", {
      url,
      titleHint: titleHint ?? null,
      format,
      quality,
      playlistId,
    });
    setTasks((prev) => [created, ...prev]);
    setActiveTab("downloads");
  };

  const handleOnlineSearch = async () => {
    const q = searchQuery.trim();
    if (!q) return;
    setActiveTab("search");
    setSearchingOnline(true);
    setSearchError(null);
    try {
      const res = await invoke<OnlineSearchResult[]>("search_online", {
        query: q,
        limit: 10,
      });
      setOnlineResults(res);
    } catch (err: any) {
      setSearchError(String(err));
    } finally {
      setSearchingOnline(false);
    }
  };

  const localSearchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allMediaCache.slice(0, 8);
    return allMediaCache.filter(
      (m) => m.title.toLowerCase().includes(q) || m.artist.toLowerCase().includes(q)
    );
  }, [allMediaCache, searchQuery]);

  const activeDownloadCount = useMemo(
    () =>
      tasks.filter(
        (t) => t.status === "queued" || t.status === "downloading" || t.status === "processing"
      ).length,
    [tasks]
  );

  const handleImportFiles = async () => {
    try {
      const selected = await open({
        multiple: true,
        filters: [
          {
            name: "Mídia",
            extensions: ["mp3", "mp4", "m4a", "flac", "wav", "opus", "webm", "mkv"],
          },
        ],
      });
      if (!selected) return;
      const paths = Array.isArray(selected) ? selected : [selected];
      await invoke("import_local_files", { paths });
      await refreshLibrary();
    } catch {}
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-obsidian-950 text-slate-100 overflow-hidden">
      <TitleBar
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          if (val.trim() && activeTab !== "search") setActiveTab("search");
        }}
        onSearchSubmit={handleOnlineSearch}
      />

      <div className="flex-1 flex min-h-0 relative">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          playlists={playlists}
          selectedPlaylistId={selectedPlaylistId}
          onSelectPlaylist={setSelectedPlaylistId}
          onCreatePlaylist={async (name) => {
            await invoke("create_playlist", { name, description: "" });
            await refreshPlaylists();
          }}
          onDeletePlaylist={async (id) => {
            await invoke("delete_playlist", { playlistId: id });
            if (selectedPlaylistId === id) setSelectedPlaylistId("ALL");
            await refreshPlaylists();
          }}
          activeDownloadCount={activeDownloadCount}
          envStatus={envStatus}
          onOpenDownloadsFolder={() => invoke("open_downloads_folder")}
        />

        {/* Main Viewport */}
        <main className="flex-1 overflow-y-auto bg-obsidian-950 relative">
          {activeTab === "home" && (
            <HomeView
              recentMedia={allMediaCache}
              playlists={playlists}
              defaultFormat={settings?.defaultFormat ?? "mp3"}
              defaultQuality={settings?.defaultQuality ?? "320"}
              onStartDownload={(u, f, q, pl) => handleStartDownload(u, f, q, pl)}
              onPlayTrack={playTrack}
            />
          )}

          {activeTab === "search" && (
            <SearchView
              query={searchQuery}
              localMatches={localSearchMatches}
              onlineResults={onlineResults}
              searchingOnline={searchingOnline}
              searchError={searchError}
              onTriggerOnlineSearch={handleOnlineSearch}
              onPlayLocal={playTrack}
              onQuickDownload={(res, fmt) =>
                handleStartDownload(
                  res.webpageUrl,
                  fmt,
                  fmt === "mp3" ? "320" : "1080",
                  null,
                  res.title
                )
              }
            />
          )}

          {activeTab === "library" && (
            <LibraryView
              items={libraryItems}
              playlists={playlists}
              selectedPlaylistId={selectedPlaylistId}
              currentTrackId={currentTrack?.id ?? null}
              mediaFilter={mediaFilter}
              onChangeFilter={setMediaFilter}
              onPlayTrack={playTrack}
              onScanFolder={async () => {
                await invoke("scan_local_library");
                await refreshLibrary();
              }}
              onImportFiles={handleImportFiles}
              onAddToPlaylist={async (plId, mId) => {
                await invoke("add_to_playlist", { playlistId: plId, mediaId: mId });
                await refreshPlaylists();
              }}
              onRemoveFromPlaylist={async (plId, mId) => {
                await invoke("remove_from_playlist", { playlistId: plId, mediaId: mId });
                await refreshLibrary();
                await refreshPlaylists();
              }}
              onDeleteItem={async (mId, delFile) => {
                await invoke("delete_media_item", { mediaId: mId, deleteFile: delFile });
                await refreshLibrary();
                await refreshPlaylists();
              }}
            />
          )}

          {activeTab === "downloads" && (
            <DownloadsView
              tasks={tasks}
              onCancelTask={async (taskId) => {
                await invoke("cancel_download", { taskId });
              }}
              onClearFinished={async () => {
                await invoke("clear_finished_downloads");
                await refreshDownloads();
              }}
            />
          )}

          {activeTab === "settings" && (
            <SettingsView
              settings={settings}
              envStatus={envStatus}
              onSaveSettings={async (cfg) => {
                await invoke("save_settings", { settings: cfg });
                setSettings(cfg);
                await refreshEnvAndSettings();
              }}
              onUpdateYtdlp={() => invoke<string>("update_ytdlp_engine")}
            />
          )}

          {/* Persistent Video Theater Stage (always mounted so playback never interrupts on tab switch) */}
          <div
            className={
              activeTab === "video"
                ? "h-full w-full flex flex-col p-6"
                : currentTrack?.mediaType === "video" && isPlaying
                ? "fixed bottom-24 right-5 w-64 aspect-video rounded-xl overflow-hidden border border-obsidian-600 shadow-2xl z-20 bg-black cursor-pointer"
                : "hidden"
            }
            onClick={() => {
              if (activeTab !== "video") setActiveTab("video");
            }}
          >
            {activeTab === "video" && (
              <div className="flex items-center justify-between mb-3 shrink-0">
                <div>
                  <h1 className="text-xl font-bold text-white">
                    {currentTrack ? currentTrack.title : "Modo Teatro (Vídeo)"}
                  </h1>
                  <p className="text-xs text-slate-400">
                    {currentTrack ? currentTrack.artist : "Selecione um vídeo MP4 na biblioteca para assistir"}
                  </p>
                </div>
                {currentTrack?.mediaType === "video" && (
                  <button
                    onClick={() => mediaRef.current?.requestFullscreen?.()}
                    className="px-3 py-1.5 rounded-lg bg-obsidian-800 hover:bg-obsidian-700 border border-obsidian-700 text-xs text-slate-200 flex items-center gap-1.5"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    Tela Cheia
                  </button>
                )}
              </div>
            )}

            <div className="flex-1 rounded-2xl overflow-hidden bg-black border border-obsidian-800 flex items-center justify-center relative">
              <video
                ref={mediaRef}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onEnded={handleEnded}
                onDoubleClick={() => mediaRef.current?.requestFullscreen?.()}
                className={
                  currentTrack?.mediaType === "video"
                    ? "w-full h-full object-contain"
                    : "hidden"
                }
              />
              {activeTab === "video" && currentTrack?.mediaType !== "video" && (
                <div className="text-center text-slate-500 space-y-2 p-8">
                  <Film className="w-12 h-12 mx-auto opacity-40" />
                  <p className="text-sm font-medium text-slate-300">
                    Nenhum vídeo MP4 em reprodução
                  </p>
                  <p className="text-xs">
                    Toque um vídeo da sua Biblioteca ou baixe um MP4 para abrir no Modo Teatro.
                  </p>
                </div>
              )}
            </div>
          </div>
        </main>

        {/* Playback Queue Drawer */}
        {showQueueDrawer && (
          <aside className="w-72 bg-obsidian-900 border-l border-obsidian-700/70 flex flex-col shrink-0 z-20">
            <div className="p-3.5 border-b border-obsidian-800 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Fila de Reprodução ({queue.length})
              </span>
              <button
                onClick={() => setShowQueueDrawer(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {queue.map((item, idx) => (
                <div
                  key={`${item.id}-${idx}`}
                  onClick={() => setCurrentIndex(idx)}
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg cursor-pointer text-xs transition ${
                    idx === currentIndex
                      ? "bg-blue-500/15 text-blue-400"
                      : "text-slate-300 hover:bg-obsidian-800"
                  }`}
                >
                  {item.mediaType === "video" ? (
                    <Film className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Music className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">{item.title}</span>
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>

      <PlayerBar
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        muted={muted}
        shuffle={shuffle}
        repeatMode={repeatMode}
        onTogglePlay={togglePlay}
        onPrev={handlePrev}
        onNext={handleNext}
        onSeek={(secs) => {
          if (mediaRef.current) {
            mediaRef.current.currentTime = secs;
            setCurrentTime(secs);
          }
        }}
        onVolumeChange={(v) => {
          setVolume(v);
          if (v > 0 && muted) setMuted(false);
        }}
        onToggleMute={() => setMuted((m) => !m)}
        onToggleShuffle={() => setShuffle((s) => !s)}
        onCycleRepeat={() =>
          setRepeatMode((r) => (r === "off" ? "all" : r === "all" ? "one" : "off"))
        }
        onOpenTheater={() => setActiveTab("video")}
        onToggleQueue={() => setShowQueueDrawer((v) => !v)}
      />
    </div>
  );
}

export default App;
