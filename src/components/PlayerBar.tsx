import React from "react";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  VolumeX,
  Film,
  Music,
  ListVideo,
} from "lucide-react";
import { MediaItem, RepeatMode } from "../types/media";
import { formatDuration, toAssetUrl } from "../lib/format";

interface PlayerBarProps {
  currentTrack: MediaItem | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (secs: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onOpenTheater: () => void;
  onToggleQueue: () => void;
}

export const PlayerBar: React.FC<PlayerBarProps> = ({
  currentTrack,
  isPlaying,
  currentTime,
  duration,
  volume,
  muted,
  shuffle,
  repeatMode,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onOpenTheater,
  onToggleQueue,
}) => {
  const thumbUrl = toAssetUrl(currentTrack?.thumbnailPath);

  return (
    <footer className="h-20 bg-obsidian-950 border-t border-obsidian-700/70 px-4 flex items-center justify-between gap-4 shrink-0 z-30">
      {/* Track Info */}
      <div className="flex items-center gap-3 w-72 min-w-0">
        <div
          onClick={() => currentTrack?.mediaType === "video" && onOpenTheater()}
          className={`w-12 h-12 rounded-lg overflow-hidden bg-obsidian-800 border border-obsidian-700/80 flex items-center justify-center shrink-0 ${
            currentTrack?.mediaType === "video" ? "cursor-pointer hover:border-blue-500/60" : ""
          }`}
        >
          {thumbUrl ? (
            <img src={thumbUrl} alt="" className="w-full h-full object-cover" />
          ) : currentTrack?.mediaType === "video" ? (
            <Film className="w-5 h-5 text-blue-400" />
          ) : (
            <Music className="w-5 h-5 text-slate-500" />
          )}
        </div>
        <div className="min-w-0">
          <div className="text-sm font-semibold text-white truncate">
            {currentTrack ? currentTrack.title : "Nada em reprodução"}
          </div>
          <div className="text-xs text-slate-400 truncate flex items-center gap-1.5">
            <span>{currentTrack ? currentTrack.artist : "Selecione uma música ou vídeo"}</span>
            {currentTrack && (
              <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-obsidian-800 text-blue-400 border border-obsidian-700">
                {currentTrack.format}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Center Transport & Seek */}
      <div className="flex-1 max-w-xl flex flex-col items-center gap-1.5">
        <div className="flex items-center gap-4">
          <button
            onClick={onToggleShuffle}
            title="Aleatório"
            className={`p-1.5 rounded-full transition ${
              shuffle ? "text-blue-400 bg-blue-500/10" : "text-slate-400 hover:text-white"
            }`}
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button
            onClick={onPrev}
            title="Anterior"
            className="p-1.5 text-slate-300 hover:text-white transition"
          >
            <SkipBack className="w-4 h-4 fill-current" />
          </button>

          <button
            onClick={onTogglePlay}
            disabled={!currentTrack}
            title={isPlaying ? "Pausar (Espaço)" : "Tocar (Espaço)"}
            className="w-9 h-9 rounded-full bg-white text-obsidian-950 hover:scale-105 active:scale-95 disabled:opacity-40 flex items-center justify-center transition shadow-lg shadow-white/10"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          <button
            onClick={onNext}
            title="Próxima"
            className="p-1.5 text-slate-300 hover:text-white transition"
          >
            <SkipForward className="w-4 h-4 fill-current" />
          </button>

          <button
            onClick={onCycleRepeat}
            title={`Repetir: ${repeatMode}`}
            className={`p-1.5 rounded-full transition ${
              repeatMode !== "off"
                ? "text-blue-400 bg-blue-500/10"
                : "text-slate-400 hover:text-white"
            }`}
          >
            {repeatMode === "one" ? (
              <Repeat1 className="w-4 h-4" />
            ) : (
              <Repeat className="w-4 h-4" />
            )}
          </button>
        </div>

        <div className="w-full flex items-center gap-2.5">
          <span className="text-[11px] font-mono text-slate-400 w-10 text-right">
            {formatDuration(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.25}
            value={Math.min(currentTime, duration || 100)}
            onChange={(e) => onSeek(Number(e.target.value))}
            disabled={!currentTrack}
            className="studio-slider flex-1"
          />
          <span className="text-[11px] font-mono text-slate-400 w-10">
            {formatDuration(duration)}
          </span>
        </div>
      </div>

      {/* Right Controls: Theater, Queue, Volume */}
      <div className="flex items-center justify-end gap-3 w-72">
        {currentTrack?.mediaType === "video" && (
          <button
            onClick={onOpenTheater}
            title="Abrir Modo Teatro"
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-blue-500/15 text-blue-400 border border-blue-500/30 hover:bg-blue-500/25 flex items-center gap-1.5 transition"
          >
            <Film className="w-3.5 h-3.5" />
            Vídeo
          </button>
        )}

        <button
          onClick={onToggleQueue}
          title="Fila de reprodução"
          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-obsidian-800 transition"
        >
          <ListVideo className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2 w-28">
          <button
            onClick={onToggleMute}
            title="Mudo (M)"
            className="text-slate-400 hover:text-white transition"
          >
            {muted || volume === 0 ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={muted ? 0 : volume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            className="studio-slider flex-1"
          />
        </div>
      </div>
    </footer>
  );
};
