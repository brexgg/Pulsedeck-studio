import React from "react";
import { motion } from "framer-motion";
import {
  Sparkles,
  Search,
  Library,
  Download,
  Settings,
  CheckCircle2,
  AlertTriangle,
  ListMusic,
} from "lucide-react";
import { APPLE_SPRING } from "../lib/motion";
import type { EngineStatus, NavTab, Playlist } from "../types/media";

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  activeDownloadsCount: number;
  libraryCount: number;
  playlists: Playlist[];
  selectedPlaylistId: string | null;
  onSelectPlaylist: (playlistId: string | null) => void;
  engineStatus: EngineStatus | null;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: "home", label: "Início & Baixar", icon: Sparkles },
  { id: "search", label: "Busca Híbrida", icon: Search },
  { id: "library", label: "Biblioteca", icon: Library },
  { id: "downloads", label: "Downloads", icon: Download },
  { id: "settings", label: "Ajustes", icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  activeDownloadsCount,
  libraryCount,
  playlists,
  selectedPlaylistId,
  onSelectPlaylist,
  engineStatus,
}) => {
  const ready = Boolean(engineStatus?.yt_dlp_ready);

  return (
    <aside className="relative z-20 flex w-[228px] shrink-0 flex-col pb-3 pl-3 pt-1">
      <div className="liquid-glass flex h-full flex-col justify-between rounded-[26px] p-3">
        <div className="flex flex-col gap-5 overflow-y-auto pr-0.5">
          {/* Primary Navigation with Apple Liquid Glass Sliding Lens */}
          <div>
            <p className="mb-2 px-3 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[var(--text-tertiary)]">
              Estúdio
            </p>
            <nav className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id && !selectedPlaylistId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectPlaylist(null);
                      onSelectTab(item.id);
                    }}
                    className={`group relative flex h-[40px] w-full items-center justify-between rounded-[14px] px-3 text-[13px] font-medium transition-colors ${
                      isActive
                        ? "text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="sidebar-liquid-pill"
                        transition={APPLE_SPRING}
                        className="liquid-glass-pill absolute inset-0 rounded-[14px]"
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-2.5">
                      <Icon
                        className={`h-[16px] w-[16px] transition-colors ${
                          isActive
                            ? "text-[var(--accent)]"
                            : "text-[var(--text-tertiary)] group-hover:text-[var(--text-primary)]"
                        }`}
                      />
                      <span>{item.label}</span>
                    </span>

                    {item.id === "downloads" && activeDownloadsCount > 0 && (
                      <motion.span
                        initial={{ scale: 0.6 }}
                        animate={{ scale: 1 }}
                        className="relative z-10 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--accent)] px-1.5 text-[10.5px] font-semibold text-white tabular-nums shadow-[0_2px_8px_var(--accent-glow)]"
                      >
                        {activeDownloadsCount}
                      </motion.span>
                    )}

                    {item.id === "library" && libraryCount > 0 && (
                      <span className="relative z-10 text-[11px] font-medium text-[var(--text-tertiary)] tabular-nums">
                        {libraryCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Playlists Section */}
          {playlists.length > 0 && (
            <div>
              <p className="mb-2 px-3 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[var(--text-tertiary)]">
                Playlists
              </p>
              <div className="flex flex-col gap-1">
                {playlists.map((pl) => {
                  const active = activeTab === "library" && selectedPlaylistId === pl.id;
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => {
                        onSelectPlaylist(pl.id);
                        onSelectTab("library");
                      }}
                      className={`relative flex h-9 w-full items-center justify-between rounded-[13px] px-3 text-[12.5px] font-medium transition-colors ${
                        active
                          ? "text-[var(--text-primary)]"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="sidebar-liquid-pill"
                          transition={APPLE_SPRING}
                          className="liquid-glass-pill absolute inset-0 rounded-[13px]"
                        />
                      )}
                      <span className="relative z-10 flex min-w-0 items-center gap-2.5">
                        <ListMusic className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                        <span className="truncate">{pl.name}</span>
                      </span>
                      <span className="relative z-10 text-[11px] text-[var(--text-tertiary)] tabular-nums">
                        {pl.item_count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Engine Status Liquid Capsule */}
        <button
          type="button"
          onClick={() => onSelectTab("settings")}
          className="liquid-well mt-3 flex items-center justify-between rounded-[16px] px-3 py-2.5 text-left transition-colors hover:bg-[var(--glass-hover-bg)]"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {ready ? (
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--success)] opacity-45" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[var(--success)]" />
              </span>
            ) : (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--warning)]" />
            )}
            <div className="min-w-0">
              <p className="truncate text-[12px] font-semibold text-[var(--text-primary)]">
                {ready ? "Motor Pronto" : "Verificar Motor"}
              </p>
              <p className="truncate text-[10.5px] text-[var(--text-tertiary)]">
                {engineStatus?.is_portable ? "Portable" : "Desktop"} ·{" "}
                {engineStatus?.ffmpeg_ready ? "FFmpeg OK" : "Sem FFmpeg"}
              </p>
            </div>
          </div>
          {ready && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--success)]/80" />}
        </button>
      </div>
    </aside>
  );
};
