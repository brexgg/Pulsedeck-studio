import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { convertFileSrc } from "@tauri-apps/api/core";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Heart,
  Repeat,
  Music,
  Film,
  X,
} from "lucide-react";
import { APPLE_SHEET_SPRING, APPLE_SPRING, APPLE_SPRING_BOUNCY } from "../lib/motion";
import { formatDuration } from "../lib/format";
import { LiveWaveform } from "./LiquidPrimitives";
import type { MediaItem } from "../types/media";

interface PlayerBarProps {
  currentTrack: MediaItem | null;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onToggleFavorite: (id: string) => void;
  onClosePlayer: () => void;
  theatreOpen: boolean;
  onSetTheatreOpen: (open: boolean) => void;
}

export const PlayerBar: React.FC<PlayerBarProps> = ({
  currentTrack,
  isPlaying,
  onTogglePlay,
  onNext,
  onPrev,
  onToggleFavorite,
  onClosePlayer,
  theatreOpen,
  onSetTheatreOpen,
}) => {
  const mediaRef = useRef<HTMLVideoElement>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.88);
  const [muted, setMuted] = useState(false);
  const [loop, setLoop] = useState(false);

  const srcUrl = currentTrack ? convertFileSrc(currentTrack.file_path) : "";
  const isVideo = currentTrack?.media_type === "video";

  useEffect(() => {
    const el = mediaRef.current;
    if (!el || !currentTrack) return;
    setCurrentTime(0);
    setDuration(currentTrack.duration || 0);
    el.src = srcUrl;
    el.load();
    if (isPlaying) {
      el.play().catch(() => {});
    }
  }, [currentTrack?.id, srcUrl]);

  useEffect(() => {
    const el = mediaRef.current;
    if (!el || !currentTrack) return;
    if (isPlaying) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [isPlaying, currentTrack?.id]);

  useEffect(() => {
    const el = mediaRef.current;
    if (!el) return;
    el.volume = muted ? 0 : volume;
  }, [volume, muted]);

  useEffect(() => {
    const el = mediaRef.current;
    if (!el) return;
    el.loop = loop;
  }, [loop]);

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setCurrentTime(val);
    if (mediaRef.current) {
      mediaRef.current.currentTime = val;
    }
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <>
      {/* Unified Media Element: seamlessly morphs between Full Theatre Sheet and Floating Corner Mini-Player without interrupting playback! */}
      {currentTrack && (
        <motion.div
          layout
          transition={APPLE_SHEET_SPRING}
          className={
            theatreOpen
              ? "fixed inset-0 z-50 flex flex-col items-center justify-center p-6"
              : isVideo
              ? "liquid-glass-elevated fixed bottom-[98px] right-5 z-40 w-[300px] overflow-hidden rounded-[20px] p-1.5"
              : "pointer-events-none fixed h-0 w-0 opacity-0"
          }
        >
          {/* Blurred Glass Backdrop when Theatre Mode is open */}
          <AnimatePresence>
            {theatreOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
                onClick={() => onSetTheatreOpen(false)}
                className="fixed inset-0 -z-10 bg-[var(--bg-canvas)]/75 backdrop-blur-[42px]"
              />
            )}
          </AnimatePresence>

          {theatreOpen && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={APPLE_SPRING}
              className="mb-4 flex w-full max-w-[980px] items-center justify-between"
            >
              <div className="min-w-0">
                <p className="truncate text-[17px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                  {currentTrack.title}
                </p>
                <p className="truncate text-[13px] text-[var(--text-secondary)]">
                  {currentTrack.channel} · {currentTrack.format.toUpperCase()}
                </p>
              </div>
              <motion.button
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.94 }}
                onClick={() => onSetTheatreOpen(false)}
                className="liquid-glass-pill flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-medium text-[var(--text-primary)]"
              >
                <Minimize2 className="h-3.5 w-3.5" />
                <span>Minimizar</span>
              </motion.button>
            </motion.div>
          )}

          {/* Video / Artwork Viewport */}
          <div
            className={
              theatreOpen
                ? "liquid-glass-elevated relative flex w-full max-w-[980px] flex-1 max-h-[68vh] items-center justify-center overflow-hidden rounded-[28px] p-2"
                : "relative aspect-video w-full overflow-hidden rounded-[15px] bg-black"
            }
          >
            {!isVideo && theatreOpen && (
              <div className="flex flex-col items-center justify-center gap-6 p-8 text-center">
                <motion.div
                  animate={{ scale: isPlaying ? 1 : 0.92 }}
                  transition={APPLE_SHEET_SPRING}
                  className="relative h-64 w-64 overflow-hidden rounded-[28px] shadow-[0_28px_60px_-14px_rgba(0,0,0,0.28)]"
                >
                  {currentTrack.thumbnail_url ? (
                    <img
                      src={currentTrack.thumbnail_url}
                      alt={currentTrack.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#20A4FF] to-[#005BD1] text-white">
                      <Music className="h-20 w-20 opacity-85" />
                    </div>
                  )}
                </motion.div>
                <LiveWaveform playing={isPlaying} className="h-5" />
              </div>
            )}

            <video
              ref={mediaRef}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => {
                if (Number.isFinite(e.currentTarget.duration)) {
                  setDuration(e.currentTarget.duration);
                }
              }}
              onEnded={() => {
                if (!loop) onNext();
              }}
              playsInline
              className={
                isVideo
                  ? theatreOpen
                    ? "h-full w-full rounded-[22px] bg-black object-contain"
                    : "h-full w-full object-cover"
                  : "hidden"
              }
            />

            {/* Floating Mini-Player Quick Controls */}
            {!theatreOpen && isVideo && (
              <div className="absolute inset-0 flex items-start justify-between bg-gradient-to-b from-black/50 via-transparent to-black/35 p-2 opacity-0 transition-opacity hover:opacity-100">
                <span className="rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-md">
                  Mini-Player
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onSetTheatreOpen(true)}
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md hover:bg-black/80"
                    title="Modo Teatro"
                  >
                    <Maximize2 className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={onClosePlayer}
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md hover:bg-black/80"
                    title="Fechar Player"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* Detached Floating Apple Liquid Glass Bottom Dock */}
      <AnimatePresence>
        {currentTrack && (
          <motion.div
            initial={{ y: 96, opacity: 0, scale: 0.95 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 96, opacity: 0, scale: 0.95 }}
            transition={APPLE_SHEET_SPRING}
            className="pointer-events-none fixed bottom-3.5 left-[244px] right-4 z-[60] flex justify-center"
          >
            <div className="liquid-glass-elevated pointer-events-auto flex h-[74px] w-full max-w-[980px] items-center justify-between gap-4 rounded-[24px] px-4">
              {/* Left Track Info */}
              <div className="flex min-w-0 w-[260px] items-center gap-3">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.94 }}
                  transition={APPLE_SPRING}
                  onClick={() => onSetTheatreOpen(!theatreOpen)}
                  className="group relative h-12 w-12 shrink-0 overflow-hidden rounded-[13px] shadow-md"
                  title="Expandir Modo Teatro"
                >
                  {currentTrack.thumbnail_url ? (
                    <img
                      src={currentTrack.thumbnail_url}
                      alt={currentTrack.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#20A4FF] to-[#0066E5] text-white">
                      {isVideo ? <Film className="h-5 w-5" /> : <Music className="h-5 w-5" />}
                    </div>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity group-hover:opacity-100">
                    <Maximize2 className="h-4 w-4 text-white" />
                  </div>
                </motion.button>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-[13px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                      {currentTrack.title}
                    </p>
                    <LiveWaveform playing={isPlaying} className="shrink-0" />
                  </div>
                  <p className="truncate text-[11.5px] text-[var(--text-secondary)]">
                    {currentTrack.channel}
                  </p>
                </div>

                <motion.button
                  whileTap={{ scale: 0.8 }}
                  transition={APPLE_SPRING_BOUNCY}
                  onClick={() => onToggleFavorite(currentTrack.id)}
                  className="shrink-0 rounded-full p-1.5 text-[var(--text-tertiary)] hover:bg-[var(--glass-well-bg)]"
                >
                  <Heart
                    className={`h-4 w-4 transition-colors ${
                      currentTrack.is_favorite
                        ? "fill-[#ff375f] text-[#ff375f]"
                        : "hover:text-[var(--text-primary)]"
                    }`}
                  />
                </motion.button>
              </div>

              {/* Center Transport & Tactile Liquid Scrubber */}
              <div className="flex flex-1 flex-col items-center gap-1.5 max-w-[440px]">
                <div className="flex items-center gap-3">
                  <motion.button
                    whileTap={{ scale: 0.86 }}
                    onClick={() => setLoop(!loop)}
                    className={`rounded-full p-1.5 transition-colors ${
                      loop
                        ? "text-[var(--accent)]"
                        : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                    }`}
                    title="Repetir"
                  >
                    <Repeat className="h-3.5 w-3.5" />
                  </motion.button>

                  <motion.button
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.88 }}
                    onClick={onPrev}
                    className="rounded-full p-1.5 text-[var(--text-primary)] hover:bg-[var(--glass-well-bg)]"
                  >
                    <SkipBack className="h-4 w-4 fill-current" />
                  </motion.button>

                  <motion.button
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.9 }}
                    transition={APPLE_SPRING_BOUNCY}
                    onClick={onTogglePlay}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--text-primary)] text-[var(--bg-canvas-elevated)] shadow-md"
                  >
                    {isPlaying ? (
                      <Pause className="h-4 w-4 fill-current" />
                    ) : (
                      <Play className="ml-0.5 h-4 w-4 fill-current" />
                    )}
                  </motion.button>

                  <motion.button
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.88 }}
                    onClick={onNext}
                    className="rounded-full p-1.5 text-[var(--text-primary)] hover:bg-[var(--glass-well-bg)]"
                  >
                    <SkipForward className="h-4 w-4 fill-current" />
                  </motion.button>

                  <motion.button
                    whileTap={{ scale: 0.86 }}
                    onClick={() => onSetTheatreOpen(!theatreOpen)}
                    className={`rounded-full p-1.5 transition-colors ${
                      theatreOpen
                        ? "text-[var(--accent)]"
                        : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                    }`}
                    title="Modo Teatro"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </motion.button>
                </div>

                <div className="flex w-full items-center gap-2.5">
                  <span className="w-9 text-right text-[10.5px] font-medium text-[var(--text-tertiary)] tabular-nums">
                    {formatDuration(currentTime)}
                  </span>
                  <div className="relative flex flex-1 items-center">
                    <div className="h-[5px] w-full overflow-hidden rounded-full bg-[var(--glass-well-bg)]">
                      <div
                        className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-100"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={duration || 100}
                      step={0.2}
                      value={currentTime}
                      onChange={handleSeek}
                      className="liquid-slider absolute inset-0 w-full"
                    />
                  </div>
                  <span className="w-9 text-[10.5px] font-medium text-[var(--text-tertiary)] tabular-nums">
                    {formatDuration(duration)}
                  </span>
                </div>
              </div>

              {/* Right Volume & Dismiss */}
              <div className="flex w-[160px] items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setMuted(!muted)}
                  className="rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--glass-well-bg)] hover:text-[var(--text-primary)]"
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>
                <div className="relative flex w-20 items-center">
                  <div className="h-[4px] w-full overflow-hidden rounded-full bg-[var(--glass-well-bg)]">
                    <div
                      className="h-full rounded-full bg-[var(--text-primary)]/75"
                      style={{ width: `${(muted ? 0 : volume) * 100}%` }}
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={muted ? 0 : volume}
                    onChange={(e) => {
                      setMuted(false);
                      setVolume(Number(e.target.value));
                    }}
                    className="liquid-slider absolute inset-0 w-full"
                  />
                </div>
                <button
                  type="button"
                  onClick={onClosePlayer}
                  title="Fechar player"
                  className="rounded-full p-1.5 text-[var(--text-tertiary)] hover:bg-[var(--glass-well-bg)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
