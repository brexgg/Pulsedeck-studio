import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  AmbientCanvas,
  LiquidGlassDefs,
  LiquidToastStack,
} from "./components/LiquidPrimitives";
import { TitleBar } from "./components/TitleBar";
import { Sidebar } from "./components/Sidebar";
import { PlayerBar } from "./components/PlayerBar";
import { HomeView } from "./views/HomeView";
import { SearchView } from "./views/SearchView";
import { LibraryView } from "./views/LibraryView";
import { DownloadsView } from "./views/DownloadsView";
import { SettingsView } from "./views/SettingsView";
import { PAGE_VARIANTS } from "./lib/motion";
import type {
  AppSettings,
  DownloadFormat,
  DownloadRequest,
  DownloadTask,
  EngineStatus,
  GlassIntensity,
  MediaItem,
  NavTab,
  Playlist,
  ThemeMode,
  ToastItem,
} from "./types/media";

const DEFAULT_SETTINGS: AppSettings = {
  download_dir: "",
  default_format: "mp3",
  max_concurrent: 3,
  theme: "light",
  glass_intensity: "balanced",
  reduce_motion: false,
  embed_thumbnail: true,
};

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [playlistItems, setPlaylistItems] = useState<MediaItem[]>([]);
  const [downloads, setDownloads] = useState<DownloadTask[]>([]);
  const [settings, setSettings] = useState<AppSettings>(() => {
    let savedTheme: ThemeMode = "light";
    let savedGlass: GlassIntensity = "balanced";
    try {
      const t = localStorage.getItem("pulsedeck_theme");
      if (t === "dark" || t === "light") savedTheme = t;
      const g = localStorage.getItem("pulsedeck_glass");
      if (g === "subtle" || g === "balanced" || g === "intense") savedGlass = g;
    } catch {
      // ignore
    }
    return { ...DEFAULT_SETTINGS, theme: savedTheme, glass_intensity: savedGlass };
  });
  const [engineStatus, setEngineStatus] = useState<EngineStatus | null>(null);

  // Global Spotlight / Hybrid Search coordination
  const [topSearchQuery, setTopSearchQuery] = useState("");
  const [submittedSearchQuery, setSubmittedSearchQuery] = useState("");
  const [searchTrigger, setSearchTrigger] = useState(0);
  const [focusSearchTrigger, setFocusSearchTrigger] = useState(0);

  // Player state
  const [currentTrack, setCurrentTrack] = useState<MediaItem | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [theatreOpen, setTheatreOpen] = useState(false);

  // Dynamic Island Liquid Glass Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback(
    (title: string, detail?: string, tone: "info" | "success" | "error" = "info") => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, title, detail, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  // Sync theme & glass intensity to <html data-theme="..." data-glass="...">
  useEffect(() => {
    const theme = settings.theme === "dark" ? "dark" : "light";
    const glass =
      settings.glass_intensity === "subtle" || settings.glass_intensity === "intense"
        ? settings.glass_intensity
        : "balanced";
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.setAttribute("data-glass", glass);
    try {
      localStorage.setItem("pulsedeck_theme", theme);
      localStorage.setItem("pulsedeck_glass", glass);
    } catch {
      // ignore
    }
  }, [settings.theme, settings.glass_intensity]);

  const refreshMedia = useCallback(async () => {
    try {
      const items = await invoke<MediaItem[]>("cmd_list_media");
      setMedia(items);
    } catch {
      // ignore in browser preview
    }
  }, []);

  const refreshPlaylists = useCallback(async () => {
    try {
      const pls = await invoke<Playlist[]>("cmd_list_playlists");
      setPlaylists(pls);
    } catch {
      // ignore
    }
  }, []);

  const refreshEngine = useCallback(async () => {
    try {
      const st = await invoke<EngineStatus>("cmd_engine_status");
      setEngineStatus(st);
    } catch {
      // ignore
    }
  }, []);

  // Initial load + Tauri real-time listeners
  useEffect(() => {
    refreshMedia();
    refreshPlaylists();
    refreshEngine();

    invoke<AppSettings>("cmd_get_settings")
      .then((s) => setSettings(s))
      .catch(() => {});

    invoke<DownloadTask[]>("cmd_list_downloads")
      .then((list) => setDownloads(list))
      .catch(() => {});

    const unlistenProgress = listen<DownloadTask>("download-progress", (event) => {
      const incoming = event.payload;
      setDownloads((prev) => {
        const idx = prev.findIndex((t) => t.id === incoming.id);
        if (idx === -1) return [incoming, ...prev];
        const copy = [...prev];
        copy[idx] = incoming;
        return copy;
      });
    });

    const unlistenDone = listen<MediaItem>("download-completed", (event) => {
      const item = event.payload;
      refreshMedia();
      notify("Download concluído", item.title, "success");
    });

    return () => {
      unlistenProgress.then((fn) => fn()).catch(() => {});
      unlistenDone.then((fn) => fn()).catch(() => {});
    };
  }, [refreshMedia, refreshPlaylists, refreshEngine, notify]);

  // Load playlist items when selected
  useEffect(() => {
    if (!selectedPlaylistId) {
      setPlaylistItems([]);
      return;
    }
    invoke<MediaItem[]>("cmd_get_playlist_items", { playlistId: selectedPlaylistId })
      .then((items) => setPlaylistItems(items))
      .catch(() => setPlaylistItems([]));
  }, [selectedPlaylistId, media]);

  // Global keyboard shortcuts (Ctrl+K Spotlight, Space Play/Pause, Escape Theatre)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setFocusSearchTrigger((n) => n + 1);
        return;
      }
      if (e.key === "Escape" && theatreOpen) {
        setTheatreOpen(false);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (
        e.code === "Space" &&
        tag !== "INPUT" &&
        tag !== "TEXTAREA" &&
        currentTrack
      ) {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [theatreOpen, currentTrack]);

  // Helpers
  const mediaById = useMemo(() => {
    const map: Record<string, MediaItem> = {};
    for (const m of media) map[m.id] = m;
    return map;
  }, [media]);

  const localQuickMatches = useMemo(() => {
    const q = topSearchQuery.trim().toLowerCase();
    if (!q) return [];
    return media.filter(
      (m) =>
        m.title.toLowerCase().includes(q) || m.channel.toLowerCase().includes(q)
    );
  }, [media, topSearchQuery]);

  const activeDownloadsCount = useMemo(
    () =>
      downloads.filter((t) =>
        ["queued", "downloading", "processing"].includes(t.status)
      ).length,
    [downloads]
  );

  const favoritesCount = useMemo(
    () => media.filter((m) => m.is_favorite).length,
    [media]
  );

  const selectedPlaylist = useMemo(
    () => playlists.find((p) => p.id === selectedPlaylistId) ?? null,
    [playlists, selectedPlaylistId]
  );

  // Actions
  const handleUpdateSettings = async (next: AppSettings) => {
    setSettings(next);
    try {
      await invoke("cmd_save_settings", { settings: next });
    } catch (err) {
      notify("Erro ao salvar ajustes", String(err), "error");
    }
  };

  const handleToggleTheme = () => {
    const nextTheme: ThemeMode = settings.theme === "dark" ? "light" : "dark";
    handleUpdateSettings({ ...settings, theme: nextTheme });
  };

  const handleSubmitSpotlightSearch = (q: string) => {
    setSubmittedSearchQuery(q);
    setSearchTrigger((n) => n + 1);
    setSelectedPlaylistId(null);
    setActiveTab("search");
  };

  const handleStartDownload = async (req: DownloadRequest) => {
    try {
      const task = await invoke<DownloadTask>("cmd_start_download", { req });
      setDownloads((prev) => [task, ...prev.filter((t) => t.id !== task.id)]);
      notify("Adicionado à fila", req.title || req.url, "info");
    } catch (err) {
      notify("Erro ao iniciar download", String(err), "error");
    }
  };

  const handlePlayMedia = (item: MediaItem) => {
    setCurrentTrack(item);
    setIsPlaying(true);
    if (item.media_type === "video") {
      setTheatreOpen(true);
    }
    invoke("cmd_increment_play_count", { id: item.id }).catch(() => {});
  };

  const handleToggleFavorite = async (id: string) => {
    try {
      const isFav = await invoke<boolean>("cmd_toggle_favorite", { id });
      setMedia((prev) =>
        prev.map((m) => (m.id === id ? { ...m, is_favorite: isFav } : m))
      );
      setCurrentTrack((prev) =>
        prev && prev.id === id ? { ...prev, is_favorite: isFav } : prev
      );
    } catch (err) {
      notify("Erro ao favoritar", String(err), "error");
    }
  };

  const handleDeleteMedia = async (id: string, deleteFile: boolean) => {
    try {
      await invoke("cmd_delete_media", { id, deleteFile });
      setMedia((prev) => prev.filter((m) => m.id !== id));
      if (currentTrack?.id === id) {
        setCurrentTrack(null);
        setIsPlaying(false);
        setTheatreOpen(false);
      }
      refreshPlaylists();
      notify("Removido da biblioteca", undefined, "info");
    } catch (err) {
      notify("Erro ao remover", String(err), "error");
    }
  };

  const handleRevealFile = (path: string) => {
    invoke("cmd_reveal_in_folder", { path }).catch((err) =>
      notify("Não foi possível abrir a pasta", String(err), "error")
    );
  };

  const handleNextTrack = () => {
    if (!currentTrack || media.length === 0) return;
    const idx = media.findIndex((m) => m.id === currentTrack.id);
    const next = media[(idx + 1) % media.length];
    if (next) handlePlayMedia(next);
  };

  const handlePrevTrack = () => {
    if (!currentTrack || media.length === 0) return;
    const idx = media.findIndex((m) => m.id === currentTrack.id);
    const prev = media[(idx - 1 + media.length) % media.length];
    if (prev) handlePlayMedia(prev);
  };

  const handleUpdateYtDlp = async () => {
    try {
      notify("Atualizando yt-dlp...", "Aguarde alguns segundos", "info");
      const out = await invoke<string>("cmd_update_yt_dlp");
      notify("Motor atualizado", out.slice(0, 72), "success");
      await refreshEngine();
    } catch (err) {
      notify("Falha ao atualizar yt-dlp", String(err), "error");
    }
  };

  const themeMode: ThemeMode = settings.theme === "dark" ? "dark" : "light";

  return (
    <MotionConfig reducedMotion={settings.reduce_motion ? "always" : "user"}>
      <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <LiquidGlassDefs />
        <AmbientCanvas
          artworkUrl={currentTrack?.thumbnail_url}
          reduceMotion={settings.reduce_motion}
        />
        <LiquidToastStack toasts={toasts} />

        <TitleBar
          query={topSearchQuery}
          onQueryChange={setTopSearchQuery}
          onSubmitSearch={handleSubmitSpotlightSearch}
          localQuickMatches={localQuickMatches}
          onPlayLocal={handlePlayMedia}
          theme={themeMode}
          onToggleTheme={handleToggleTheme}
          focusTrigger={focusSearchTrigger}
        />

        <div className="relative z-10 flex min-h-0 flex-1 overflow-hidden">
          <Sidebar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            activeDownloadsCount={activeDownloadsCount}
            libraryCount={media.length}
            playlists={playlists}
            selectedPlaylistId={selectedPlaylistId}
            onSelectPlaylist={setSelectedPlaylistId}
            engineStatus={engineStatus}
          />

          <main className="relative flex-1 overflow-y-auto px-6 pb-8 pt-2">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab + (selectedPlaylistId || "")}
                variants={PAGE_VARIANTS}
                initial="initial"
                animate="animate"
                exit="exit"
                className="min-h-full"
              >
                {activeTab === "home" && (
                  <HomeView
                    defaultFormat={(settings.default_format as DownloadFormat) || "mp3"}
                    recentMedia={media}
                    totalMediaCount={media.length}
                    favoritesCount={favoritesCount}
                    activeDownloadsCount={activeDownloadsCount}
                    onStartDownload={handleStartDownload}
                    onPlayMedia={handlePlayMedia}
                    onOpenHybridSearch={(q) => {
                      if (q) {
                        setTopSearchQuery(q);
                        handleSubmitSpotlightSearch(q);
                      } else {
                        setActiveTab("search");
                      }
                    }}
                    onNotify={notify}
                  />
                )}

                {activeTab === "search" && (
                  <SearchView
                    externalQuery={submittedSearchQuery}
                    searchTrigger={searchTrigger}
                    mediaById={mediaById}
                    onStartDownload={handleStartDownload}
                    onPlayMedia={handlePlayMedia}
                    onUpdateYtDlp={handleUpdateYtDlp}
                  />
                )}

                {activeTab === "library" && (
                  <LibraryView
                    media={selectedPlaylistId ? playlistItems : media}
                    playlists={playlists}
                    selectedPlaylist={selectedPlaylist}
                    currentTrackId={currentTrack?.id ?? null}
                    isPlaying={isPlaying}
                    onPlayMedia={handlePlayMedia}
                    onToggleFavorite={handleToggleFavorite}
                    onDeleteMedia={handleDeleteMedia}
                    onRevealFile={handleRevealFile}
                    onCreatePlaylist={async (name) => {
                      try {
                        await invoke("cmd_create_playlist", { name });
                        await refreshPlaylists();
                        notify("Playlist criada", name, "success");
                      } catch (err) {
                        notify("Erro ao criar playlist", String(err), "error");
                      }
                    }}
                    onDeletePlaylist={async (id) => {
                      try {
                        await invoke("cmd_delete_playlist", { id });
                        setSelectedPlaylistId(null);
                        await refreshPlaylists();
                        notify("Playlist excluída", undefined, "info");
                      } catch (err) {
                        notify("Erro ao excluir playlist", String(err), "error");
                      }
                    }}
                    onAddToPlaylist={async (playlistId, mediaId) => {
                      try {
                        await invoke("cmd_add_to_playlist", { playlistId, mediaId });
                        await refreshPlaylists();
                        notify("Adicionado à playlist", undefined, "success");
                      } catch (err) {
                        notify("Erro", String(err), "error");
                      }
                    }}
                  />
                )}

                {activeTab === "downloads" && (
                  <DownloadsView
                    tasks={downloads}
                    onCancel={async (taskId) => {
                      await invoke("cmd_cancel_download", { taskId }).catch(() => {});
                    }}
                    onRetry={handleStartDownload}
                    onClearFinished={async () => {
                      const next = await invoke<DownloadTask[]>(
                        "cmd_clear_finished_downloads"
                      ).catch(() => downloads);
                      setDownloads(next);
                    }}
                    onRevealFile={handleRevealFile}
                  />
                )}

                {activeTab === "settings" && (
                  <SettingsView
                    settings={settings}
                    engineStatus={engineStatus}
                    onUpdateSettings={handleUpdateSettings}
                    onUpdateYtDlp={handleUpdateYtDlp}
                    onRefreshEngine={refreshEngine}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        <PlayerBar
          currentTrack={currentTrack}
          isPlaying={isPlaying}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onNext={handleNextTrack}
          onPrev={handlePrevTrack}
          onToggleFavorite={handleToggleFavorite}
          onClosePlayer={() => {
            setCurrentTrack(null);
            setIsPlaying(false);
            setTheatreOpen(false);
          }}
          theatreOpen={theatreOpen}
          onSetTheatreOpen={setTheatreOpen}
        />
      </div>
    </MotionConfig>
  );
}

export default App;
