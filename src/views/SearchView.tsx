import React from "react";
import { Play, Download, Film, Music, Loader2, Globe, HardDrive } from "lucide-react";
import { MediaItem, OnlineSearchResult } from "../types/media";
import { formatDuration, formatViews, toAssetUrl } from "../lib/format";

interface SearchViewProps {
  query: string;
  localMatches: MediaItem[];
  onlineResults: OnlineSearchResult[];
  searchingOnline: boolean;
  searchError: string | null;
  onTriggerOnlineSearch: () => void;
  onPlayLocal: (track: MediaItem, queue: MediaItem[]) => void;
  onQuickDownload: (res: OnlineSearchResult, format: "mp3" | "mp4") => void;
}

export const SearchView: React.FC<SearchViewProps> = ({
  query,
  localMatches,
  onlineResults,
  searchingOnline,
  searchError,
  onTriggerOnlineSearch,
  onPlayLocal,
  onQuickDownload,
}) => {
  return (
    <div className="p-6 space-y-8 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Busca Híbrida</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Encontre faixas já salvas ou descubra e baixe novas mídias com 1 clique.
          </p>
        </div>
        <button
          onClick={onTriggerOnlineSearch}
          disabled={!query.trim() || searchingOnline}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-xs font-semibold text-white flex items-center gap-2 transition"
        >
          {searchingOnline ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
          Pesquisar "{query || "..."}" no YouTube
        </button>
      </div>

      {/* Section 1: Local Matches */}
      <section className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-emerald-400">
          <HardDrive className="w-4 h-4" />
          Na sua Biblioteca ({localMatches.length})
        </div>

        {localMatches.length === 0 ? (
          <div className="rounded-xl bg-obsidian-900/60 border border-obsidian-700/60 p-5 text-xs text-slate-400">
            Nenhuma mídia gravada corresponde a "{query}".
          </div>
        ) : (
          <div className="divide-y divide-obsidian-800 rounded-xl bg-obsidian-900/70 border border-obsidian-700/60 overflow-hidden">
            {localMatches.map((item) => {
              const thumb = toAssetUrl(item.thumbnailPath);
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-obsidian-800/70 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-obsidian-950 overflow-hidden flex items-center justify-center shrink-0">
                      {thumb ? (
                        <img src={thumb} alt="" className="w-full h-full object-cover" />
                      ) : item.mediaType === "video" ? (
                        <Film className="w-4 h-4 text-blue-400" />
                      ) : (
                        <Music className="w-4 h-4 text-slate-500" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-white truncate">{item.title}</div>
                      <div className="text-xs text-slate-400 truncate">
                        {item.artist} · {item.format.toUpperCase()}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => onPlayLocal(item, localMatches)}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500 hover:text-slate-950 text-xs font-semibold flex items-center gap-1.5 transition shrink-0"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Tocar
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: Online Results */}
      <section className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-blue-400">
          <Globe className="w-4 h-4" />
          Descobertas Online — Download em 1 Clique ({onlineResults.length})
        </div>

        {searchError && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-4 text-xs text-red-300">
            {searchError}
          </div>
        )}

        {searchingOnline ? (
          <div className="rounded-xl bg-obsidian-900/60 border border-obsidian-700/60 p-10 flex flex-col items-center justify-center gap-2 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
            <span className="text-xs">Consultando resultados via yt-dlp...</span>
          </div>
        ) : onlineResults.length === 0 ? (
          <div className="rounded-xl bg-obsidian-900/60 border border-obsidian-700/60 p-6 text-xs text-slate-400">
            Digite o nome de uma música, artista ou vídeo na barra superior e pressione <strong>Enter</strong> para buscar online.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {onlineResults.map((res) => (
              <div
                key={res.id}
                className="flex items-center gap-3.5 p-3 rounded-xl bg-obsidian-900/80 border border-obsidian-700/60 hover:border-obsidian-600 transition"
              >
                <div className="relative w-28 aspect-video rounded-lg overflow-hidden bg-obsidian-950 shrink-0">
                  {res.thumbnailUrl && (
                    <img src={res.thumbnailUrl} alt="" className="w-full h-full object-cover" />
                  )}
                  {res.durationSecs > 0 && (
                    <span className="absolute bottom-1 right-1 text-[10px] font-mono bg-black/80 text-white px-1.5 py-0.5 rounded">
                      {formatDuration(res.durationSecs)}
                    </span>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-slate-100 line-clamp-1">{res.title}</div>
                  <div className="text-xs text-slate-400 truncate mt-0.5">
                    {res.channel} {res.viewCount ? `· ${formatViews(res.viewCount)}` : ""}
                  </div>
                  <div className="flex items-center gap-2 mt-2.5">
                    <button
                      onClick={() => onQuickDownload(res, "mp3")}
                      className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-[11px] font-semibold text-white flex items-center gap-1 transition"
                    >
                      <Download className="w-3 h-3" />
                      MP3
                    </button>
                    <button
                      onClick={() => onQuickDownload(res, "mp4")}
                      className="px-2.5 py-1 rounded-lg bg-obsidian-800 hover:bg-obsidian-700 border border-obsidian-600 text-[11px] font-semibold text-slate-200 flex items-center gap-1 transition"
                    >
                      <Film className="w-3 h-3" />
                      MP4
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
