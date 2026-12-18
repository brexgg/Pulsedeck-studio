import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Play,
  Heart,
  FolderOpen,
  Trash2,
  Music,
  Film,
  LayoutGrid,
  List,
  Plus,
  ListMusic,
  Search,
  X,
} from "lucide-react";
import {
  LiquidButton,
  LiquidCard,
  LiquidSegmentedControl,
  LiveWaveform,
} from "../components/LiquidPrimitives";
import { APPLE_SPRING, APPLE_SPRING_BOUNCY } from "../lib/motion";
import { formatBytes, formatDuration } from "../lib/format";
import type { MediaItem, Playlist } from "../types/media";

type FilterType = "all" | "audio" | "video" | "favorites";
type ViewMode = "grid" | "list";

interface LibraryViewProps {
  media: MediaItem[];
  playlists: Playlist[];
  selectedPlaylist: Playlist | null;
  currentTrackId: string | null;
  isPlaying: boolean;
  onPlayMedia: (item: MediaItem) => void;
  onToggleFavorite: (id: string) => void;
  onDeleteMedia: (id: string, deleteFile: boolean) => void;
  onRevealFile: (path: string) => void;
  onCreatePlaylist: (name: string) => Promise<void>;
  onDeletePlaylist: (id: string) => Promise<void>;
  onAddToPlaylist: (playlistId: string, mediaId: string) => Promise<void>;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  media,
  playlists,
  selectedPlaylist,
  currentTrackId,
  isPlaying,
  onPlayMedia,
  onToggleFavorite,
  onDeleteMedia,
  onRevealFile,
  onCreatePlaylist,
  onDeletePlaylist,
  onAddToPlaylist,
}) => {
  const [filter, setFilter] = useState<FilterType>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [localSearch, setLocalSearch] = useState("");
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [playlistMenuId, setPlaylistMenuId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = localSearch.trim().toLowerCase();
    return media.filter((m) => {
      if (filter === "audio" && m.media_type !== "audio") return false;
      if (filter === "video" && m.media_type !== "video") return false;
      if (filter === "favorites" && !m.is_favorite) return false;
      if (
        q &&
        !m.title.toLowerCase().includes(q) &&
        !m.channel.toLowerCase().includes(q) &&
        !m.format.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [media, filter, localSearch]);

  const handleCreatePlaylistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;
    await onCreatePlaylist(newPlaylistName.trim());
    setNewPlaylistName("");
    setCreatingPlaylist(false);
  };

  return (
    <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-5 pb-28">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pt-1">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--accent)]">
            {selectedPlaylist ? "Playlist" : "Coleção Local"}
          </p>
          <h1 className="mt-0.5 text-[28px] font-semibold tracking-[-0.032em] text-[var(--text-primary)]">
            {selectedPlaylist ? selectedPlaylist.name : "Biblioteca"}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {selectedPlaylist ? (
            <LiquidButton
              variant="danger"
              size="sm"
              onClick={() => onDeletePlaylist(selectedPlaylist.id)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Excluir playlist</span>
            </LiquidButton>
          ) : (
            <LiquidButton
              variant="glass"
              size="sm"
              onClick={() => setCreatingPlaylist(!creatingPlaylist)}
            >
              <Plus className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>Nova Playlist</span>
            </LiquidButton>
          )}
        </div>
      </div>

      {/* Inline Animated Create Playlist Glass Pill */}
      <AnimatePresence>
        {creatingPlaylist && (
          <motion.form
            onSubmit={handleCreatePlaylistSubmit}
            initial={{ opacity: 0, y: -10, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -10, height: 0 }}
            transition={APPLE_SPRING}
            className="overflow-hidden"
          >
            <LiquidCard className="flex items-center gap-2.5 p-3">
              <ListMusic className="ml-1 h-4 w-4 text-[var(--accent)]" />
              <input
                type="text"
                autoFocus
                value={newPlaylistName}
                onChange={(e) => setNewPlaylistName(e.target.value)}
                placeholder="Nome da nova playlist..."
                className="flex-1 bg-transparent text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
              />
              <LiquidButton type="submit" variant="primary" size="sm">
                Criar
              </LiquidButton>
              <button
                type="button"
                onClick={() => setCreatingPlaylist(false)}
                className="rounded-full p-1 text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </LiquidCard>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiquidSegmentedControl
          layoutId="library-filter-pill"
          options={[
            { value: "all", label: "Todos", badge: media.length },
            { value: "audio", label: "Áudio" },
            { value: "video", label: "Vídeo" },
            { value: "favorites", label: "Favoritos" },
          ]}
          value={filter}
          onChange={setFilter}
        />

        <div className="flex items-center gap-2">
          <div className="liquid-well flex h-9 items-center gap-2 rounded-[13px] px-3">
            <Search className="h-3.5 w-3.5 text-[var(--text-tertiary)]" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Filtrar biblioteca..."
              className="w-40 bg-transparent text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
            />
          </div>

          <LiquidSegmentedControl
            layoutId="library-view-mode"
            options={[
              { value: "grid", label: "", icon: <LayoutGrid className="h-3.5 w-3.5" /> },
              { value: "list", label: "", icon: <List className="h-3.5 w-3.5" /> },
            ]}
            value={viewMode}
            onChange={setViewMode}
          />
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <LiquidCard className="flex flex-col items-center justify-center p-12 text-center">
          <div className="liquid-glass-pill flex h-12 w-12 items-center justify-center rounded-[16px] text-[var(--text-tertiary)]">
            <Music className="h-5 w-5" />
          </div>
          <p className="mt-3 text-[14px] font-semibold text-[var(--text-primary)]">
            Nenhuma mídia encontrada
          </p>
          <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
            Ajuste o filtro ou baixe novas músicas e vídeos para preencher sua coleção.
          </p>
        </LiquidCard>
      ) : viewMode === "grid" ? (
        <motion.div
          layout
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <AnimatePresence>
            {filtered.map((item) => {
              const active = item.id === currentTrackId;
              return (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.94 }}
                  transition={APPLE_SPRING}
                >
                  <LiquidCard interactive className="group relative flex flex-col p-3">
                    <div
                      onClick={() => onPlayMedia(item)}
                      className="relative aspect-video w-full cursor-pointer overflow-hidden rounded-[15px] bg-[var(--glass-well-bg)]"
                    >
                      {item.thumbnail_url ? (
                        <img
                          src={item.thumbnail_url}
                          alt={item.title}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#20A4FF]/20 to-[#007AFF]/15 text-[var(--accent)]">
                          {item.media_type === "video" ? (
                            <Film className="h-8 w-8" />
                          ) : (
                            <Music className="h-8 w-8" />
                          )}
                        </div>
                      )}

                      <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 backdrop-blur-[2px] transition-opacity group-hover:opacity-100">
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-black shadow-lg">
                          <Play className="ml-0.5 h-5 w-5 fill-current" />
                        </div>
                      </div>

                      <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold uppercase text-white backdrop-blur-md">
                        {item.format}
                      </span>

                      {item.duration > 0 && (
                        <span className="absolute bottom-2 right-2 rounded-md bg-black/65 px-1.5 py-0.5 text-[10.5px] font-medium text-white backdrop-blur-md tabular-nums">
                          {formatDuration(item.duration)}
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {active && <LiveWaveform playing={isPlaying} />}
                          <h3 className="truncate text-[13.5px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                            {item.title}
                          </h3>
                        </div>
                        <p className="mt-0.5 truncate text-[11.5px] text-[var(--text-secondary)]">
                          {item.channel} · {formatBytes(item.file_size)}
                        </p>
                      </div>

                      <motion.button
                        whileTap={{ scale: 0.78 }}
                        transition={APPLE_SPRING_BOUNCY}
                        onClick={() => onToggleFavorite(item.id)}
                        className="rounded-full p-1.5 text-[var(--text-tertiary)] hover:bg-[var(--glass-well-bg)]"
                      >
                        <Heart
                          className={`h-4 w-4 ${
                            item.is_favorite ? "fill-[#ff375f] text-[#ff375f]" : ""
                          }`}
                        />
                      </motion.button>
                    </div>

                    {/* Action Row */}
                    <div className="mt-3 flex items-center justify-between border-t border-[var(--glass-divider)] pt-2.5">
                      <div className="relative flex items-center gap-1">
                        {playlists.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setPlaylistMenuId(playlistMenuId === item.id ? null : item.id)
                            }
                            className="rounded-[9px] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--glass-well-bg)] hover:text-[var(--text-primary)]"
                            title="Adicionar à playlist"
                          >
                            <ListMusic className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onRevealFile(item.file_path)}
                          className="rounded-[9px] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--glass-well-bg)] hover:text-[var(--text-primary)]"
                          title="Mostrar na pasta"
                        >
                          <FolderOpen className="h-3.5 w-3.5" />
                        </button>

                        {playlistMenuId === item.id && (
                          <div className="liquid-glass-elevated absolute bottom-9 left-0 z-30 min-w-[165px] rounded-[14px] p-1">
                            {playlists.map((pl) => (
                              <button
                                key={pl.id}
                                type="button"
                                onClick={async () => {
                                  await onAddToPlaylist(pl.id, item.id);
                                  setPlaylistMenuId(null);
                                }}
                                className="flex w-full items-center gap-2 rounded-[10px] px-2.5 py-1.5 text-left text-[12px] text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"
                              >
                                <Plus className="h-3 w-3 text-[var(--accent)]" />
                                <span className="truncate">{pl.name}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onDeleteMedia(item.id, false)}
                        className="rounded-[9px] p-1.5 text-[var(--text-tertiary)] hover:bg-[var(--danger)]/12 hover:text-[var(--danger)]"
                        title="Remover da biblioteca"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </LiquidCard>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>
      ) : (
        <LiquidCard className="divide-y divide-[var(--glass-divider)] overflow-hidden p-1.5">
          {filtered.map((item) => {
            const active = item.id === currentTrackId;
            return (
              <motion.div
                key={item.id}
                layout
                className="group flex items-center gap-3 rounded-[14px] px-3 py-2.5 transition-colors hover:bg-[var(--glass-well-bg)]"
              >
                <button
                  type="button"
                  onClick={() => onPlayMedia(item)}
                  className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-[var(--glass-well-bg)]"
                >
                  {item.thumbnail_url ? (
                    <img
                      src={item.thumbnail_url}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  ) : item.media_type === "video" ? (
                    <Film className="h-4 w-4 text-[var(--accent)]" />
                  ) : (
                    <Music className="h-4 w-4 text-[var(--accent)]" />
                  )}
                </button>

                <div
                  onClick={() => onPlayMedia(item)}
                  className="min-w-0 flex-1 cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    {active && <LiveWaveform playing={isPlaying} />}
                    <p className="truncate text-[13px] font-semibold text-[var(--text-primary)]">
                      {item.title}
                    </p>
                  </div>
                  <p className="truncate text-[11.5px] text-[var(--text-secondary)]">
                    {item.channel}
                  </p>
                </div>

                <span className="rounded-md bg-[var(--glass-well-bg)] px-2 py-0.5 text-[10.5px] font-semibold uppercase text-[var(--text-secondary)]">
                  {item.format}
                </span>
                <span className="w-16 text-right text-[11.5px] text-[var(--text-tertiary)] tabular-nums">
                  {formatBytes(item.file_size)}
                </span>
                <span className="w-12 text-right text-[11.5px] text-[var(--text-tertiary)] tabular-nums">
                  {formatDuration(item.duration)}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(item.id)}
                    className="rounded-full p-1.5 text-[var(--text-tertiary)] hover:text-[#ff375f]"
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${
                        item.is_favorite ? "fill-[#ff375f] text-[#ff375f]" : ""
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRevealFile(item.file_path)}
                    className="rounded-full p-1.5 text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteMedia(item.id, false)}
                    className="rounded-full p-1.5 text-[var(--text-tertiary)] hover:text-[var(--danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </LiquidCard>
      )}
    </div>
  );
};
