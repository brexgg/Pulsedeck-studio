import React, { useState } from "react";
import {
  Play,
  LayoutGrid,
  List,
  RefreshCw,
  FolderPlus,
  Trash2,
  Music,
  Film,
  ListPlus,
  X,
} from "lucide-react";
import { MediaItem, Playlist } from "../types/media";
import { formatBytes, formatDuration, toAssetUrl } from "../lib/format";

interface LibraryViewProps {
  items: MediaItem[];
  playlists: Playlist[];
  selectedPlaylistId: string;
  currentTrackId: string | null;
  mediaFilter: "all" | "audio" | "video";
  onChangeFilter: (f: "all" | "audio" | "video") => void;
  onPlayTrack: (track: MediaItem, queue: MediaItem[]) => void;
  onScanFolder: () => Promise<void>;
  onImportFiles: () => Promise<void>;
  onAddToPlaylist: (playlistId: string, mediaId: string) => Promise<void>;
  onRemoveFromPlaylist: (playlistId: string, mediaId: string) => Promise<void>;
  onDeleteItem: (mediaId: string, deleteFile: boolean) => Promise<void>;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  items,
  playlists,
  selectedPlaylistId,
  currentTrackId,
  mediaFilter,
  onChangeFilter,
  onPlayTrack,
  onScanFolder,
  onImportFiles,
  onAddToPlaylist,
  onRemoveFromPlaylist,
  onDeleteItem,
}) => {
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [scanning, setScanning] = useState(false);

  const activePlaylist = playlists.find((p) => p.id === selectedPlaylistId);

  const handleScan = async () => {
    setScanning(true);
    try {
      await onScanFolder();
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="p-6 space-y-5 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            {activePlaylist ? activePlaylist.name : "Biblioteca Completa"}
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">{items.length} mídias disponíveis</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-obsidian-900 border border-obsidian-700 rounded-lg p-0.5 text-xs">
            {(["all", "audio", "video"] as const).map((f) => (
              <button
                key={f}
                onClick={() => onChangeFilter(f)}
                className={`px-3 py-1 rounded-md font-medium transition ${
                  mediaFilter === f
                    ? "bg-blue-600 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {f === "all" ? "Tudo" : f === "audio" ? "Áudio" : "Vídeo"}
              </button>
            ))}
          </div>

          <button
            onClick={onImportFiles}
            className="px-3 py-1.5 rounded-lg bg-obsidian-800 hover:bg-obsidian-700 border border-obsidian-700 text-xs text-slate-200 flex items-center gap-1.5 transition"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            Importar
          </button>

          <button
            onClick={handleScan}
            className="px-3 py-1.5 rounded-lg bg-obsidian-800 hover:bg-obsidian-700 border border-obsidian-700 text-xs text-slate-200 flex items-center gap-1.5 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? "animate-spin" : ""}`} />
            Sincronizar
          </button>

          <div className="flex bg-obsidian-900 border border-obsidian-700 rounded-lg p-0.5">
            <button
              onClick={() => setViewMode("list")}
              className={`p-1.5 rounded-md ${viewMode === "list" ? "bg-obsidian-700 text-white" : "text-slate-400"}`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewMode("grid")}
              className={`p-1.5 rounded-md ${viewMode === "grid" ? "bg-obsidian-700 text-white" : "text-slate-400"}`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Empty state */}
      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-obsidian-700 bg-obsidian-900/40 p-12 text-center">
          <Music className="w-9 h-9 text-slate-600 mx-auto mb-2" />
          <p className="text-sm text-slate-300 font-medium">Nenhuma mídia encontrada aqui</p>
          <p className="text-xs text-slate-500 mt-1">
            Baixe novos itens ou importe arquivos MP3/MP4 do seu computador.
          </p>
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {items.map((item) => {
            const thumb = toAssetUrl(item.thumbnailPath);
            const active = item.id === currentTrackId;
            return (
              <div
                key={item.id}
                onClick={() => onPlayTrack(item, items)}
                className={`group rounded-xl p-3 border cursor-pointer transition ${
                  active
                    ? "bg-blue-500/10 border-blue-500/40"
                    : "bg-obsidian-900/80 border-obsidian-700/60 hover:bg-obsidian-800"
                }`}
              >
                <div className="relative aspect-square rounded-lg overflow-hidden bg-obsidian-950 mb-2.5 flex items-center justify-center">
                  {thumb ? (
                    <img src={thumb} alt="" className="w-full h-full object-cover" />
                  ) : item.mediaType === "video" ? (
                    <Film className="w-9 h-9 text-blue-500/60" />
                  ) : (
                    <Music className="w-9 h-9 text-slate-600" />
                  )}
                  <div className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                    <div className="w-10 h-10 rounded-full bg-blue-500 text-white flex items-center justify-center shadow-lg">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </div>
                  </div>
                </div>
                <div className="text-sm font-semibold text-white truncate">{item.title}</div>
                <div className="text-xs text-slate-400 truncate mt-0.5">
                  {item.artist} · {formatBytes(item.sizeBytes)}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl bg-obsidian-900/70 border border-obsidian-700/60 overflow-hidden">
          <div className="grid grid-cols-12 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-obsidian-800">
            <div className="col-span-6">Título</div>
            <div className="col-span-2">Formato</div>
            <div className="col-span-2">Tamanho</div>
            <div className="col-span-2 text-right">Ações</div>
          </div>
          <div className="divide-y divide-obsidian-800/70">
            {items.map((item) => {
              const thumb = toAssetUrl(item.thumbnailPath);
              const active = item.id === currentTrackId;
              return (
                <div
                  key={item.id}
                  onDoubleClick={() => onPlayTrack(item, items)}
                  className={`grid grid-cols-12 items-center px-4 py-2.5 text-sm transition ${
                    active ? "bg-blue-500/10" : "hover:bg-obsidian-800/60"
                  }`}
                >
                  <div className="col-span-6 flex items-center gap-3 min-w-0 pr-3">
                    <button
                      onClick={() => onPlayTrack(item, items)}
                      className="relative w-10 h-10 rounded-lg bg-obsidian-950 overflow-hidden flex items-center justify-center shrink-0 group"
                    >
                      {thumb ? (
                        <img src={thumb} alt="" className="w-full h-full object-cover" />
                      ) : item.mediaType === "video" ? (
                        <Film className="w-4 h-4 text-blue-400" />
                      ) : (
                        <Music className="w-4 h-4 text-slate-500" />
                      )}
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                        <Play className="w-4 h-4 text-white fill-current" />
                      </div>
                    </button>
                    <div className="min-w-0">
                      <div className={`font-medium truncate ${active ? "text-blue-400" : "text-slate-100"}`}>
                        {item.title}
                      </div>
                      <div className="text-xs text-slate-400 truncate">
                        {item.artist}
                        {item.durationSecs > 0 ? ` · ${formatDuration(item.durationSecs)}` : ""}
                      </div>
                    </div>
                  </div>

                  <div className="col-span-2">
                    <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-obsidian-800 text-slate-300 border border-obsidian-700">
                      {item.format}
                    </span>
                  </div>

                  <div className="col-span-2 text-xs text-slate-400 font-mono">
                    {formatBytes(item.sizeBytes)}
                  </div>

                  <div className="col-span-2 flex items-center justify-end gap-1.5">
                    <div className="relative flex items-center">
                      <ListPlus className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute left-2" />
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) {
                            onAddToPlaylist(e.target.value, item.id);
                            e.target.value = "";
                          }
                        }}
                        title="Adicionar à playlist"
                        className="pl-7 pr-2 py-1 text-[11px] bg-obsidian-800 border border-obsidian-700 rounded-md text-slate-300 focus:outline-none max-w-[96px]"
                      >
                        <option value="">Playlist</option>
                        {playlists.map((pl) => (
                          <option key={pl.id} value={pl.id}>
                            {pl.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {selectedPlaylistId !== "ALL" && (
                      <button
                        onClick={() => onRemoveFromPlaylist(selectedPlaylistId, item.id)}
                        title="Remover desta playlist"
                        className="p-1.5 rounded-md text-slate-400 hover:text-amber-400 hover:bg-obsidian-800 transition"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      onClick={() => onDeleteItem(item.id, false)}
                      title="Remover da biblioteca"
                      className="p-1.5 rounded-md text-slate-400 hover:text-red-400 hover:bg-obsidian-800 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
