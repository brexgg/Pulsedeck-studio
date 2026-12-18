import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { invoke } from "@tauri-apps/api/core";
import {
  Link2,
  Clipboard,
  Download,
  Loader2,
  Music,
  Film,
  Play,
  Sparkles,
  Clock,
  Heart,
  Layers,
  Search,
} from "lucide-react";
import {
  LiquidButton,
  LiquidCard,
  LiquidSegmentedControl,
} from "../components/LiquidPrimitives";
import {
  APPLE_SPRING,
  APPLE_SPRING_GENTLE,
  STAGGER_CONTAINER,
  STAGGER_ITEM,
} from "../lib/motion";
import { formatDuration, formatViews, isLikelyUrl } from "../lib/format";
import type {
  DownloadFormat,
  DownloadRequest,
  MediaItem,
  UrlProbeResult,
} from "../types/media";

interface HomeViewProps {
  defaultFormat: DownloadFormat;
  recentMedia: MediaItem[];
  totalMediaCount: number;
  favoritesCount: number;
  activeDownloadsCount: number;
  onStartDownload: (req: DownloadRequest) => Promise<void>;
  onPlayMedia: (item: MediaItem) => void;
  onOpenHybridSearch: (initialQuery?: string) => void;
  onNotify: (title: string, detail?: string, tone?: "info" | "success" | "error") => void;
}

const FORMAT_OPTIONS: { value: DownloadFormat; label: string }[] = [
  { value: "mp3", label: "MP3 320k" },
  { value: "m4a", label: "M4A" },
  { value: "mp4_720", label: "MP4 720p" },
  { value: "mp4_1080", label: "MP4 1080p" },
  { value: "mp4_best", label: "MP4 Ultra" },
];

export const HomeView: React.FC<HomeViewProps> = ({
  defaultFormat,
  recentMedia,
  totalMediaCount,
  favoritesCount,
  activeDownloadsCount,
  onStartDownload,
  onPlayMedia,
  onOpenHybridSearch,
  onNotify,
}) => {
  const [inputValue, setInputValue] = useState("");
  const [format, setFormat] = useState<DownloadFormat>(defaultFormat);
  const [probing, setProbing] = useState(false);
  const [probed, setProbed] = useState<UrlProbeResult | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setInputValue(text.trim());
        setProbed(null);
        if (isLikelyUrl(text.trim())) {
          runProbe(text.trim());
        }
      }
    } catch {
      onNotify("Área de transferência indisponível", "Cole manualmente com Ctrl+V", "info");
    }
  };

  const runProbe = async (targetUrl?: string) => {
    const u = (targetUrl ?? inputValue).trim();
    if (!isLikelyUrl(u)) return;
    setProbing(true);
    try {
      const res = await invoke<UrlProbeResult>("cmd_probe_url", { url: u });
      setProbed(res);
    } catch (err) {
      onNotify("Não foi possível pré-visualizar", String(err), "error");
    } finally {
      setProbing(false);
    }
  };

  const handleActionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inputValue.trim();
    if (!clean) return;

    // If user typed a song/artist name instead of a URL, send straight to Hybrid Search!
    if (!isLikelyUrl(clean)) {
      onOpenHybridSearch(clean);
      return;
    }

    setSubmitting(true);
    try {
      await onStartDownload({
        url: clean,
        format,
        title: probed?.title ?? null,
        channel: probed?.channel ?? null,
        thumbnail_url: probed?.thumbnail_url ?? null,
        duration: probed?.duration ?? null,
      });
      setInputValue("");
      setProbed(null);
    } finally {
      setSubmitting(false);
    }
  };

  const isUrlInput = isLikelyUrl(inputValue);

  return (
    <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-6 pb-28">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pt-1">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--accent)]">
            PulseDeck Studio
          </p>
          <h1 className="mt-0.5 text-[28px] font-semibold tracking-[-0.032em] text-[var(--text-primary)]">
            Central de Mídia
          </h1>
        </div>

        {/* Minimal Glass Metrics Strip */}
        <div className="flex items-center gap-2">
          <div className="liquid-glass-pill flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px]">
            <Layers className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span className="font-semibold text-[var(--text-primary)] tabular-nums">
              {totalMediaCount}
            </span>
            <span className="text-[var(--text-secondary)]">itens</span>
          </div>
          <div className="liquid-glass-pill flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px]">
            <Heart className="h-3.5 w-3.5 text-[#ff375f]" />
            <span className="font-semibold text-[var(--text-primary)] tabular-nums">
              {favoritesCount}
            </span>
          </div>
          {activeDownloadsCount > 0 && (
            <div className="liquid-glass-pill flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--accent)]" />
              <span className="font-semibold text-[var(--accent)] tabular-nums">
                {activeDownloadsCount} baixando
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Hero Liquid Glass Composer */}
      <LiquidCard elevated className="p-6">
        <form onSubmit={handleActionSubmit} className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15.5px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                Baixar por link ou buscar agora
              </h2>
              <p className="text-[12.5px] text-[var(--text-secondary)]">
                YouTube, SoundCloud, X, Instagram, TikTok — ou digite qualquer termo para abrir a Busca Híbrida.
              </p>
            </div>
          </div>

          {/* Translucent Glass Input Well */}
          <div className="liquid-well flex items-center gap-2 rounded-[18px] p-2 transition-shadow focus-within:ring-2 focus-within:ring-[var(--accent)]/35">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-[var(--glass-hover-bg)] text-[var(--accent)]">
              {isUrlInput ? <Link2 className="h-4 w-4" /> : <Search className="h-4 w-4" />}
            </div>

            <input
              type="text"
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value);
                if (!e.target.value.trim()) setProbed(null);
              }}
              placeholder="Cole um link (https://...) ou digite o nome de uma música..."
              className="h-10 flex-1 bg-transparent text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
            />

            <LiquidButton type="button" variant="ghost" size="sm" onClick={handlePaste}>
              <Clipboard className="h-3.5 w-3.5" />
              <span>Colar</span>
            </LiquidButton>

            {isUrlInput && (
              <LiquidButton
                type="button"
                variant="glass"
                size="sm"
                disabled={probing}
                onClick={() => runProbe()}
              >
                {probing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                )}
                <span>Analisar</span>
              </LiquidButton>
            )}

            <LiquidButton
              type="submit"
              variant="primary"
              size="md"
              disabled={!inputValue.trim() || submitting}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isUrlInput ? (
                <Download className="h-4 w-4" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              <span>{isUrlInput ? "Baixar" : "Buscar"}</span>
            </LiquidButton>
          </div>

          {/* Sliding Liquid Glass Format Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="text-[12px] font-medium text-[var(--text-secondary)]">
                Formato:
              </span>
              <LiquidSegmentedControl
                layoutId="home-format-pill"
                options={FORMAT_OPTIONS}
                value={format}
                onChange={setFormat}
              />
            </div>

            <button
              type="button"
              onClick={() => onOpenHybridSearch()}
              className="text-[12px] font-medium text-[var(--accent)] transition-opacity hover:opacity-80"
            >
              Abrir Busca Híbrida completa →
            </button>
          </div>
        </form>

        {/* Animated URL Probe Preview Card */}
        <AnimatePresence>
          {probed && (
            <motion.div
              initial={{ opacity: 0, height: 0, y: -8 }}
              animate={{ opacity: 1, height: "auto", y: 0 }}
              exit={{ opacity: 0, height: 0, y: -8 }}
              transition={APPLE_SPRING_GENTLE}
              className="overflow-hidden"
            >
              <div className="mt-5 flex flex-col gap-4 border-t border-[var(--glass-divider)] pt-5 sm:flex-row sm:items-center">
                <div className="relative h-24 w-44 shrink-0 overflow-hidden rounded-[14px] bg-[var(--glass-well-bg)] shadow-md">
                  {probed.thumbnail_url ? (
                    <img
                      src={probed.thumbnail_url}
                      alt={probed.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[var(--text-tertiary)]">
                      <Film className="h-7 w-7" />
                    </div>
                  )}
                  {probed.duration > 0 && (
                    <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/65 px-1.5 py-0.5 text-[10.5px] font-medium text-white backdrop-blur-md tabular-nums">
                      {formatDuration(probed.duration)}
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <span className="inline-flex rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[var(--accent)]">
                    {probed.extractor}
                  </span>
                  <h3 className="mt-1.5 line-clamp-2 text-[14.5px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                    {probed.title}
                  </h3>
                  <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                    {probed.channel}
                    {probed.view_count ? ` · ${formatViews(probed.view_count)}` : ""}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <LiquidButton
                    variant="glass"
                    size="sm"
                    onClick={() =>
                      onStartDownload({
                        url: probed.url,
                        format: "mp3",
                        title: probed.title,
                        channel: probed.channel,
                        thumbnail_url: probed.thumbnail_url,
                        duration: probed.duration,
                      })
                    }
                  >
                    <Music className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span>MP3</span>
                  </LiquidButton>
                  <LiquidButton
                    variant="primary"
                    size="sm"
                    onClick={() =>
                      onStartDownload({
                        url: probed.url,
                        format: "mp4_1080",
                        title: probed.title,
                        channel: probed.channel,
                        thumbnail_url: probed.thumbnail_url,
                        duration: probed.duration,
                      })
                    }
                  >
                    <Film className="h-3.5 w-3.5" />
                    <span>MP4 HD</span>
                  </LiquidButton>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </LiquidCard>

      {/* Recently Downloaded Media */}
      <div>
        <div className="mb-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[var(--text-tertiary)]" />
            <h2 className="text-[15.5px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              Recentes na Biblioteca
            </h2>
          </div>
          <span className="text-[12px] text-[var(--text-tertiary)] tabular-nums">
            {recentMedia.length} exibidos
          </span>
        </div>

        {recentMedia.length === 0 ? (
          <LiquidCard className="flex flex-col items-center justify-center p-10 text-center">
            <div className="liquid-glass-pill flex h-12 w-12 items-center justify-center rounded-[16px] text-[var(--accent)]">
              <Music className="h-5 w-5" />
            </div>
            <p className="mt-3 text-[14px] font-semibold text-[var(--text-primary)]">
              Sua biblioteca ainda está limpa
            </p>
            <p className="mt-1 max-w-md text-[12.5px] text-[var(--text-secondary)]">
              Cole um link acima ou use a Busca Híbrida para baixar sua primeira faixa em MP3 ou vídeo em Full HD.
            </p>
            <LiquidButton
              variant="glass"
              size="sm"
              className="mt-4"
              onClick={() => onOpenHybridSearch()}
            >
              <Search className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>Explorar Busca Híbrida</span>
            </LiquidButton>
          </LiquidCard>
        ) : (
          <motion.div
            variants={STAGGER_CONTAINER}
            initial="hidden"
            animate="show"
            className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3"
          >
            {recentMedia.slice(0, 6).map((item) => (
              <motion.div key={item.id} variants={STAGGER_ITEM}>
                <LiquidCard
                  interactive
                  onClick={() => onPlayMedia(item)}
                  className="group cursor-pointer p-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[14px] bg-[var(--glass-well-bg)] shadow-sm">
                      {item.thumbnail_url ? (
                        <img
                          src={item.thumbnail_url}
                          alt={item.title}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#20A4FF]/20 to-[#007AFF]/20 text-[var(--accent)]">
                          {item.media_type === "video" ? (
                            <Film className="h-5 w-5" />
                          ) : (
                            <Music className="h-5 w-5" />
                          )}
                        </div>
                      )}
                      <motion.div
                        transition={APPLE_SPRING}
                        className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 backdrop-blur-[2px] transition-opacity group-hover:opacity-100"
                      >
                        <Play className="ml-0.5 h-5 w-5 fill-white text-white" />
                      </motion.div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                        {item.title}
                      </p>
                      <p className="truncate text-[11.5px] text-[var(--text-secondary)]">
                        {item.channel}
                      </p>
                      <div className="mt-1 flex items-center gap-2 text-[10.5px] text-[var(--text-tertiary)] tabular-nums">
                        <span className="rounded-md bg-[var(--glass-well-bg)] px-1.5 py-0.5 font-semibold uppercase">
                          {item.format}
                        </span>
                        {item.duration > 0 && <span>{formatDuration(item.duration)}</span>}
                      </div>
                    </div>
                  </div>
                </LiquidCard>
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </div>
  );
};
