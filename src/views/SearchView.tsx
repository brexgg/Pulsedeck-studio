import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { invoke } from "@tauri-apps/api/core";
import {
  Search,
  Music,
  Film,
  Play,
  Check,
  AlertTriangle,
  RefreshCw,
  HardDrive,
  Globe,
  Sparkles,
  Loader2,
  X,
} from "lucide-react";
import {
  LiquidButton,
  LiquidCard,
  LiquidSegmentedControl,
} from "../components/LiquidPrimitives";
import {
  APPLE_SPRING_BOUNCY,
  STAGGER_CONTAINER,
  STAGGER_ITEM,
} from "../lib/motion";
import { formatDuration, formatViews } from "../lib/format";
import type {
  DownloadRequest,
  HybridSearchResponse,
  MediaItem,
  SearchResult,
  SearchSource,
} from "../types/media";

interface SearchViewProps {
  externalQuery: string;
  searchTrigger: number;
  mediaById: Record<string, MediaItem>;
  onStartDownload: (req: DownloadRequest) => Promise<void>;
  onPlayMedia: (item: MediaItem) => void;
  onUpdateYtDlp: () => Promise<void>;
}

const SOURCE_OPTIONS: { value: SearchSource; label: string }[] = [
  { value: "all", label: "Tudo (Híbrido)" },
  { value: "youtube", label: "YouTube" },
  { value: "soundcloud", label: "SoundCloud" },
  { value: "local", label: "Na Biblioteca" },
];

export const SearchView: React.FC<SearchViewProps> = ({
  externalQuery,
  searchTrigger,
  mediaById,
  onStartDownload,
  onPlayMedia,
  onUpdateYtDlp,
}) => {
  const [query, setQuery] = useState(externalQuery);
  const [source, setSource] = useState<SearchSource>("all");
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<HybridSearchResponse | null>(null);
  const [queuedKeys, setQueuedKeys] = useState<Record<string, boolean>>({});
  const [updatingEngine, setUpdatingEngine] = useState(false);

  const executeSearch = async (q: string, src: SearchSource) => {
    const clean = q.trim();
    if (!clean) return;
    setLoading(true);
    try {
      const res = await invoke<HybridSearchResponse>("cmd_hybrid_search", {
        query: clean,
        source: src,
        limit: 16,
      });
      setResponse(res);
    } catch (err) {
      setResponse({
        query: clean,
        local_results: [],
        online_results: [],
        online_error: String(err),
        elapsed_ms: 0,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (externalQuery.trim()) {
      setQuery(externalQuery);
      executeSearch(externalQuery, source);
    }
  }, [searchTrigger]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeSearch(query, source);
  };

  const handleSourceChange = (nextSource: SearchSource) => {
    setSource(nextSource);
    if (query.trim()) {
      executeSearch(query, nextSource);
    }
  };

  const handleQuickDownload = async (item: SearchResult, format: "mp3" | "mp4_1080") => {
    const key = `${item.id}_${format}`;
    setQueuedKeys((prev) => ({ ...prev, [key]: true }));
    await onStartDownload({
      url: item.url,
      format,
      title: item.title,
      channel: item.channel,
      thumbnail_url: item.thumbnail_url,
      duration: item.duration,
    });
    setTimeout(() => {
      setQueuedKeys((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }, 2400);
  };

  const handleEngineUpdate = async () => {
    setUpdatingEngine(true);
    try {
      await onUpdateYtDlp();
      if (query.trim()) {
        await executeSearch(query, source);
      }
    } finally {
      setUpdatingEngine(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-6 pb-28">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pt-1">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--accent)]">
            Local + Online em 1 Clique
          </p>
          <h1 className="mt-0.5 text-[28px] font-semibold tracking-[-0.032em] text-[var(--text-primary)]">
            Busca Híbrida
          </h1>
        </div>

        <LiquidSegmentedControl
          layoutId="search-source-pill"
          options={SOURCE_OPTIONS}
          value={source}
          onChange={handleSourceChange}
        />
      </div>

      {/* Search Bar Card */}
      <LiquidCard elevated className="p-3.5">
        <form onSubmit={handleFormSubmit} className="flex items-center gap-2.5">
          <div className="liquid-well flex h-11 flex-1 items-center gap-2.5 rounded-[15px] px-3.5 focus-within:ring-2 focus-within:ring-[var(--accent)]/35">
            {loading ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--accent)]" />
            ) : (
              <Search className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" />
            )}
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Pesquise músicas, podcasts, clipes, artistas ou cole uma URL direta..."
              className="h-full w-full bg-transparent text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="rounded-full p-1 text-[var(--text-tertiary)] hover:bg-[var(--glass-hover-bg)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <LiquidButton type="submit" variant="primary" size="lg" disabled={!query.trim() || loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>Pesquisar</span>
          </LiquidButton>
        </form>
      </LiquidCard>

      {/* Diagnostics Banner if Online Search Returned an Error */}
      <AnimatePresence>
        {response?.online_error && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            <LiquidCard className="border-[var(--warning)]/35 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warning)]" />
                  <div>
                    <p className="text-[13px] font-semibold text-[var(--text-primary)]">
                      Aviso na busca online
                    </p>
                    <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                      {response.online_error}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <LiquidButton
                    variant="glass"
                    size="sm"
                    disabled={updatingEngine}
                    onClick={handleEngineUpdate}
                  >
                    {updatingEngine ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    <span>Atualizar yt-dlp</span>
                  </LiquidButton>
                  <LiquidButton
                    variant="primary"
                    size="sm"
                    onClick={() => executeSearch(query, source)}
                  >
                    <span>Tentar novamente</span>
                  </LiquidButton>
                </div>
              </div>
            </LiquidCard>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Empty Initial State */}
      {!loading && !response && (
        <LiquidCard className="flex flex-col items-center justify-center p-12 text-center">
          <div className="liquid-glass-pill flex h-14 w-14 items-center justify-center rounded-[20px] text-[var(--accent)]">
            <Search className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-[16px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            Busca Híbrida Ativada
          </h3>
          <p className="mt-1.5 max-w-md text-[13px] text-[var(--text-secondary)]">
            Pesquise uma única vez para ver resultados instantâneos da sua Biblioteca SQLite junto com YouTube, SoundCloud e links diretos.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {["Lofi hip hop chill", "Interstellar Hans Zimmer", "Acoustic guitar live"].map(
              (sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    setQuery(sample);
                    executeSearch(sample, source);
                  }}
                  className="liquid-glass-pill rounded-full px-3.5 py-1.5 text-[12px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
                >
                  {sample}
                </button>
              )
            )}
          </div>
        </LiquidCard>
      )}

      {/* Shimmer Liquid Glass Loading Skeletons */}
      {loading && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="liquid-glass overflow-hidden rounded-[22px] p-3"
            >
              <div className="liquid-shimmer relative aspect-video w-full overflow-hidden rounded-[15px] bg-[var(--glass-well-bg)]" />
              <div className="mt-3 space-y-2">
                <div className="liquid-shimmer relative h-4 w-4/5 overflow-hidden rounded-full bg-[var(--glass-well-bg)]" />
                <div className="liquid-shimmer relative h-3 w-1/2 overflow-hidden rounded-full bg-[var(--glass-well-bg)]" />
              </div>
              <div className="mt-4 flex gap-2">
                <div className="h-8 flex-1 rounded-[12px] bg-[var(--glass-well-bg)]" />
                <div className="h-8 flex-1 rounded-[12px] bg-[var(--glass-well-bg)]" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Local Matches Section */}
      {!loading && response && response.local_results.length > 0 && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-[var(--success)]" />
              <h2 className="text-[14.5px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                Na sua Biblioteca ({response.local_results.length})
              </h2>
            </div>
            <span className="text-[11.5px] text-[var(--text-tertiary)]">
              Reprodução offline instantânea
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {response.local_results.map((item) => (
              <LiquidCard
                key={item.id}
                interactive
                onClick={() => onPlayMedia(item)}
                className="group cursor-pointer p-3"
              >
                <div className="flex items-center gap-3">
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-[12px] bg-[var(--glass-well-bg)]">
                    {item.thumbnail_url ? (
                      <img
                        src={item.thumbnail_url}
                        alt={item.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[var(--accent)]">
                        {item.media_type === "video" ? (
                          <Film className="h-4 w-4" />
                        ) : (
                          <Music className="h-4 w-4" />
                        )}
                      </div>
                    )}
                    <div className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity group-hover:opacity-100">
                      <Play className="ml-0.5 h-4 w-4 fill-white text-white" />
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-[var(--text-primary)]">
                      {item.title}
                    </p>
                    <p className="truncate text-[11.5px] text-[var(--text-secondary)]">
                      {item.channel} · {item.format.toUpperCase()}
                    </p>
                  </div>
                  <span className="rounded-full bg-[var(--success)]/14 px-2.5 py-1 text-[11px] font-semibold text-[var(--success)]">
                    Tocar
                  </span>
                </div>
              </LiquidCard>
            ))}
          </div>
        </div>
      )}

      {/* Online Results Grid */}
      {!loading && response && source !== "local" && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="text-[14.5px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                Resultados Online ({response.online_results.length})
              </h2>
            </div>
            {response.elapsed_ms > 0 && (
              <span className="text-[11.5px] text-[var(--text-tertiary)] tabular-nums">
                {(response.elapsed_ms / 1000).toFixed(2)}s
              </span>
            )}
          </div>

          {response.online_results.length === 0 ? (
            !response.online_error && (
              <LiquidCard className="p-8 text-center">
                <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                  Nenhum resultado online para &ldquo;{response.query}&rdquo;
                </p>
                <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                  Tente palavras-chave mais diretas ou alterne a fonte entre YouTube e SoundCloud.
                </p>
              </LiquidCard>
            )
          ) : (
            <motion.div
              variants={STAGGER_CONTAINER}
              initial="hidden"
              animate="show"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              {response.online_results.map((item) => {
                const localMatch = item.in_library_id ? mediaById[item.in_library_id] : undefined;
                const mp3Done = Boolean(queuedKeys[`${item.id}_mp3`]);
                const mp4Done = Boolean(queuedKeys[`${item.id}_mp4_1080`]);

                return (
                  <motion.div key={`${item.source}-${item.id}`} variants={STAGGER_ITEM}>
                    <LiquidCard interactive className="group flex h-full flex-col overflow-hidden p-3">
                      <div className="relative aspect-video w-full overflow-hidden rounded-[15px] bg-[var(--glass-well-bg)]">
                        {item.thumbnail_url ? (
                          <img
                            src={item.thumbnail_url}
                            alt={item.title}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[var(--text-tertiary)]">
                            <Film className="h-8 w-8" />
                          </div>
                        )}

                        <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.04em] text-white backdrop-blur-md">
                          {item.source}
                        </span>

                        {item.duration > 0 && (
                          <span className="absolute bottom-2 right-2 rounded-md bg-black/65 px-1.5 py-0.5 text-[10.5px] font-medium text-white backdrop-blur-md tabular-nums">
                            {formatDuration(item.duration)}
                          </span>
                        )}
                      </div>

                      <div className="mt-3 flex flex-1 flex-col">
                        <h3 className="line-clamp-2 text-[13.5px] font-semibold leading-snug tracking-[-0.015em] text-[var(--text-primary)]">
                          {item.title}
                        </h3>
                        <p className="mt-1 truncate text-[11.5px] text-[var(--text-secondary)]">
                          {item.channel}
                          {item.view_count ? ` · ${formatViews(item.view_count)}` : ""}
                        </p>

                        <div className="mt-3.5 flex items-center gap-2 pt-1">
                          {localMatch ? (
                            <LiquidButton
                              variant="primary"
                              size="sm"
                              className="w-full"
                              onClick={() => onPlayMedia(localMatch)}
                            >
                              <Play className="h-3.5 w-3.5 fill-current" />
                              <span>Já baixado · Tocar</span>
                            </LiquidButton>
                          ) : (
                            <>
                              <LiquidButton
                                variant="glass"
                                size="sm"
                                className="flex-1"
                                onClick={() => handleQuickDownload(item, "mp3")}
                              >
                                <AnimatePresence mode="wait" initial={false}>
                                  {mp3Done ? (
                                    <motion.span
                                      key="ok"
                                      initial={{ scale: 0.6, opacity: 0 }}
                                      animate={{ scale: 1, opacity: 1 }}
                                      exit={{ scale: 0.6, opacity: 0 }}
                                      transition={APPLE_SPRING_BOUNCY}
                                      className="flex items-center gap-1 text-[var(--success)]"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                      <span>Na fila</span>
                                    </motion.span>
                                  ) : (
                                    <motion.span
                                      key="dl"
                                      initial={{ opacity: 0 }}
                                      animate={{ opacity: 1 }}
                                      className="flex items-center gap-1.5"
                                    >
                                      <Music className="h-3.5 w-3.5 text-[var(--accent)]" />
                                      <span>MP3</span>
                                    </motion.span>
                                  )}
                                </AnimatePresence>
                              </LiquidButton>

                              <LiquidButton
                                variant="primary"
                                size="sm"
                                className="flex-1"
                                onClick={() => handleQuickDownload(item, "mp4_1080")}
                              >
                                <AnimatePresence mode="wait" initial={false}>
                                  {mp4Done ? (
                                    <motion.span
                                      key="ok"
                                      initial={{ scale: 0.6, opacity: 0 }}
                                      animate={{ scale: 1, opacity: 1 }}
                                      exit={{ scale: 0.6, opacity: 0 }}
                                      transition={APPLE_SPRING_BOUNCY}
                                      className="flex items-center gap-1"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                      <span>Na fila</span>
                                    </motion.span>
                                  ) : (
                                    <motion.span
                                      key="dl"
                                      initial={{ opacity: 0 }}
                                      animate={{ opacity: 1 }}
                                      className="flex items-center gap-1.5"
                                    >
                                      <Film className="h-3.5 w-3.5" />
                                      <span>MP4 HD</span>
                                    </motion.span>
                                  )}
                                </AnimatePresence>
                              </LiquidButton>
                            </>
                          )}
                        </div>
                      </div>
                    </LiquidCard>
                  </motion.div>
                );
              })}
            </motion.div>
          )}
        </div>
      )}
    </div>
  );
};
