import React, { useState } from "react";
import { Download, Play, Sparkles, Music, Film, Link2 } from "lucide-react";
import { MediaItem, Playlist } from "../types/media";
import { formatBytes, toAssetUrl } from "../lib/format";

interface HomeViewProps {
  recentMedia: MediaItem[];
  playlists: Playlist[];
  defaultFormat: string;
  defaultQuality: string;
  onStartDownload: (url: string, format: string, quality: string, playlistId: string | null) => Promise<void>;
  onPlayTrack: (track: MediaItem, queue: MediaItem[]) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  recentMedia,
  playlists,
  defaultFormat,
  defaultQuality,
  onStartDownload,
  onPlayTrack,
}) => {
  const [url, setUrl] = useState("");
  const [format, setFormat] = useState(defaultFormat || "mp3");
  const [quality, setQuality] = useState(defaultQuality || "320");
  const [playlistId, setPlaylistId] = useState<string>("NONE");
  const [submitting, setSubmitting] = useState(false);

  const handleFormatChange = (newFmt: string) => {
    setFormat(newFmt);
    if (newFmt === "mp3") setQuality("320");
    else if (newFmt === "mp4") setQuality("1080");
    else setQuality("best");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    setSubmitting(true);
    try {
      await onStartDownload(
        url.trim(),
        format,
        quality,
        playlistId === "NONE" ? null : playlistId
      );
      setUrl("");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 space-y-8 max-w-6xl mx-auto">
      {/* Hero Quick Downloader */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-obsidian-800 via-obsidian-850 to-blue-950/40 border border-obsidian-700/80 p-6 shadow-2xl">
        <div className="flex items-center gap-2 text-xs font-semibold text-blue-400 uppercase tracking-widest mb-2">
          <Sparkles className="w-3.5 h-3.5" />
          Motor Nativo yt-dlp + FFmpeg
        </div>
        <h1 className="text-2xl font-bold text-white tracking-tight">
          Baixe áudios e vídeos de qualquer plataforma
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Cole links do YouTube, X (Twitter), TikTok, SoundCloud, Twitch e centenas de outros sites suportados.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="flex-1 flex items-center gap-2.5 bg-obsidian-950/90 border border-obsidian-700 rounded-xl px-3.5 py-2.5 focus-within:border-blue-500 transition">
              <Link2 className="w-4 h-4 text-slate-500 shrink-0" />
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... ou link do X / SoundCloud..."
                className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !url.trim()}
              className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20 transition shrink-0"
            >
              <Download className="w-4 h-4" />
              {submitting ? "Enfileirando..." : "Baixar Agora"}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-slate-400">Formato:</span>
              <select
                value={format}
                onChange={(e) => handleFormatChange(e.target.value)}
                className="bg-obsidian-900 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-blue-500"
              >
                <option value="mp3">MP3 (Áudio)</option>
                <option value="flac">FLAC (Lossless)</option>
                <option value="mp4">MP4 (Vídeo)</option>
              </select>
            </div>

            {format === "mp3" && (
              <div className="flex items-center gap-2">
                <span className="text-slate-400">Qualidade:</span>
                <select
                  value={quality}
                  onChange={(e) => setQuality(e.target.value)}
                  className="bg-obsidian-900 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-blue-500"
                >
                  <option value="320">320 kbps (Máxima)</option>
                  <option value="192">192 kbps (Alta)</option>
                  <option value="128">128 kbps (Compacta)</option>
                </select>
              </div>
            )}

            {format === "mp4" && (
              <div className="flex items-center gap-2">
                <span className="text-slate-400">Resolução:</span>
                <select
                  value={quality}
                  onChange={(e) => setQuality(e.target.value)}
                  className="bg-obsidian-900 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-blue-500"
                >
                  <option value="best">Máxima Disponível (4K/2K)</option>
                  <option value="1080">Full HD (1080p)</option>
                  <option value="720">HD (720p)</option>
                </select>
              </div>
            )}

            <div className="flex items-center gap-2">
              <span className="text-slate-400">Salvar na playlist:</span>
              <select
                value={playlistId}
                onChange={(e) => setPlaylistId(e.target.value)}
                className="bg-obsidian-900 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-blue-500"
              >
                <option value="NONE">Apenas Biblioteca</option>
                {playlists.map((pl) => (
                  <option key={pl.id} value={pl.id}>
                    {pl.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </form>
      </section>

      {/* Recently Added */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Adicionados Recentemente</h2>
          <span className="text-xs text-slate-500">{recentMedia.length} itens na biblioteca</span>
        </div>

        {recentMedia.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-obsidian-700 bg-obsidian-900/40 p-10 text-center">
            <Music className="w-8 h-8 text-slate-600 mx-auto mb-2" />
            <p className="text-sm text-slate-300 font-medium">Sua biblioteca está vazia</p>
            <p className="text-xs text-slate-500 mt-1">
              Cole um link acima ou use a barra de Busca Híbrida no topo para baixar sua primeira faixa.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {recentMedia.slice(0, 10).map((item) => {
              const thumb = toAssetUrl(item.thumbnailPath);
              return (
                <div
                  key={item.id}
                  onClick={() => onPlayTrack(item, recentMedia)}
                  className="group rounded-xl bg-obsidian-900/80 hover:bg-obsidian-800 border border-obsidian-700/60 hover:border-obsidian-600 p-3 cursor-pointer transition-all"
                >
                  <div className="relative aspect-video sm:aspect-square rounded-lg overflow-hidden bg-obsidian-950 mb-3 flex items-center justify-center">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                    ) : item.mediaType === "video" ? (
                      <Film className="w-9 h-9 text-blue-500/60" />
                    ) : (
                      <Music className="w-9 h-9 text-slate-600" />
                    )}
                    <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                      <div className="w-11 h-11 rounded-full bg-blue-500 text-white flex items-center justify-center shadow-xl transform translate-y-2 group-hover:translate-y-0 transition">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </div>
                    </div>
                    <span className="absolute top-2 right-2 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-black/70 text-slate-200 backdrop-blur">
                      {item.format}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-100 truncate">{item.title}</div>
                  <div className="text-xs text-slate-400 truncate mt-0.5">
                    {item.artist} · {formatBytes(item.sizeBytes)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
