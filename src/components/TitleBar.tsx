import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  Sun,
  Moon,
  Minus,
  Square,
  Copy,
  X,
  ArrowRight,
  Music,
  Film,
  Sparkles,
} from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { APPLE_SPRING, APPLE_SPRING_BOUNCY } from "../lib/motion";
import type { MediaItem, ThemeMode } from "../types/media";

interface TitleBarProps {
  query: string;
  onQueryChange: (q: string) => void;
  onSubmitSearch: (q: string) => void;
  localQuickMatches: MediaItem[];
  onPlayLocal: (item: MediaItem) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  focusTrigger: number;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  query,
  onQueryChange,
  onSubmitSearch,
  localQuickMatches,
  onPlayLocal,
  theme,
  onToggleTheme,
  focusTrigger,
}) => {
  const [isMaximized, setIsMaximized] = useState(false);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusTrigger > 0) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [focusTrigger]);

  useEffect(() => {
    let mounted = true;
    const win = getCurrentWindow();
    win
      .isMaximized()
      .then((m) => {
        if (mounted) setIsMaximized(m);
      })
      .catch(() => {});
    const unlistenPromise = win.onResized(async () => {
      try {
        const m = await win.isMaximized();
        if (mounted) setIsMaximized(m);
      } catch {
        // ignore outside Tauri
      }
    });
    return () => {
      mounted = false;
      unlistenPromise.then((fn) => fn()).catch(() => {});
    };
  }, []);

  const handleMinimize = () => {
    getCurrentWindow().minimize().catch(() => {});
  };

  const handleMaximize = async () => {
    try {
      const win = getCurrentWindow();
      await win.toggleMaximize();
      setIsMaximized(await win.isMaximized());
    } catch {
      // ignore outside Tauri
    }
  };

  const handleClose = () => {
    getCurrentWindow().close().catch(() => {});
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setFocused(false);
    inputRef.current?.blur();
    onSubmitSearch(query.trim());
  };

  const showQuickDropdown = focused && query.trim().length > 0;

  return (
    <header
      data-tauri-drag-region
      className="relative z-40 flex h-[54px] shrink-0 items-center justify-between px-4"
    >
      {/* Left brand mark (drag region) */}
      <div
        data-tauri-drag-region
        className="flex items-center gap-2.5 pl-1"
      >
        <div className="liquid-glass-pill flex h-7 w-7 items-center justify-center rounded-[10px]">
          <div className="h-3 w-3 rounded-[4px] bg-gradient-to-br from-[#20A4FF] to-[#0066E5] shadow-[0_2px_8px_rgba(0,122,255,0.45)]" />
        </div>
        <div data-tauri-drag-region className="flex items-baseline gap-1.5">
          <span
            data-tauri-drag-region
            className="text-[13.5px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]"
          >
            PulseDeck
          </span>
          <span
            data-tauri-drag-region
            className="rounded-full bg-[var(--accent-soft)] px-1.5 py-[1px] text-[10px] font-semibold tracking-[0.01em] text-[var(--accent)]"
          >
            v2
          </span>
        </div>
      </div>

      {/* Center Liquid Glass Spotlight Hybrid Search Bar */}
      <div className="relative mx-4 w-full max-w-[490px]">
        <motion.form
          onSubmit={handleSubmit}
          animate={{ scale: focused ? 1.015 : 1 }}
          transition={APPLE_SPRING}
          className={`liquid-glass-pill flex h-[36px] items-center gap-2 rounded-full px-3.5 transition-shadow ${
            focused ? "ring-2 ring-[var(--accent)]/35" : ""
          }`}
        >
          <Search
            className={`h-3.5 w-3.5 shrink-0 transition-colors ${
              focused ? "text-[var(--accent)]" : "text-[var(--text-tertiary)]"
            }`}
          />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 180)}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Busca Híbrida: músicas, vídeos, artistas ou cole um link..."
            className="w-full bg-transparent text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => onQueryChange("")}
              className="rounded-full p-0.5 text-[var(--text-tertiary)] hover:bg-[var(--glass-well-bg)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd className="hidden rounded-md bg-[var(--glass-well-bg)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-tertiary)] sm:inline-block">
              Ctrl K
            </kbd>
          )}
        </motion.form>

        {/* Spotlight Instant Hybrid Preview Popover */}
        <AnimatePresence>
          {showQuickDropdown && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.98 }}
              transition={APPLE_SPRING}
              className="liquid-glass-elevated absolute left-0 right-0 top-[44px] z-50 overflow-hidden rounded-[20px] p-1.5"
            >
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setFocused(false);
                  onSubmitSearch(query.trim());
                }}
                className="flex w-full items-center justify-between rounded-[14px] px-3 py-2.5 text-left transition-colors hover:bg-[var(--accent-soft)]"
              >
                <div className="flex items-center gap-2.5 overflow-hidden">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[10px] bg-[var(--accent)] text-white shadow-sm">
                    <Sparkles className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-medium text-[var(--text-primary)]">
                      Buscar &ldquo;{query.trim()}&rdquo; online + biblioteca
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Pressione Enter para Busca Híbrida (YouTube, SoundCloud e Local)
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[var(--accent)]" />
              </button>

              {localQuickMatches.length > 0 && (
                <div className="mt-1 border-t border-[var(--glass-divider)] pt-1.5">
                  <p className="px-3 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
                    Na sua Biblioteca
                  </p>
                  {localQuickMatches.slice(0, 4).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setFocused(false);
                        onPlayLocal(item);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2 text-left transition-colors hover:bg-[var(--glass-well-bg)]"
                    >
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] bg-[var(--glass-well-bg)] text-[var(--accent)]">
                        {item.media_type === "video" ? (
                          <Film className="h-3.5 w-3.5" />
                        ) : (
                          <Music className="h-3.5 w-3.5" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-medium text-[var(--text-primary)]">
                          {item.title}
                        </p>
                        <p className="truncate text-[11px] text-[var(--text-secondary)]">
                          {item.channel} · {item.format.toUpperCase()}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Right Theme Switcher + Native Window Controls */}
      <div className="flex items-center gap-1.5">
        <motion.button
          type="button"
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.92 }}
          transition={APPLE_SPRING_BOUNCY}
          onClick={onToggleTheme}
          title={theme === "light" ? "Alternar para Obsidian Dark" : "Alternar para Liquid White"}
          className="liquid-glass-pill mr-1.5 flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-primary)]"
        >
          <AnimatePresence mode="wait" initial={false}>
            {theme === "light" ? (
              <motion.span
                key="sun"
                initial={{ rotate: -65, scale: 0.5, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={{ rotate: 65, scale: 0.5, opacity: 0 }}
                transition={APPLE_SPRING_BOUNCY}
              >
                <Sun className="h-3.5 w-3.5 text-amber-500" />
              </motion.span>
            ) : (
              <motion.span
                key="moon"
                initial={{ rotate: 65, scale: 0.5, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={{ rotate: -65, scale: 0.5, opacity: 0 }}
                transition={APPLE_SPRING_BOUNCY}
              >
                <Moon className="h-3.5 w-3.5 text-sky-400" />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>

        <button
          type="button"
          onClick={handleMinimize}
          aria-label="Minimizar"
          className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--glass-well-bg)] hover:text-[var(--text-primary)]"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleMaximize}
          aria-label="Maximizar"
          className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--glass-well-bg)] hover:text-[var(--text-primary)]"
        >
          {isMaximized ? <Copy className="h-3 w-3" /> : <Square className="h-3 w-3" />}
        </button>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Fechar"
          className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[#e5484d] hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
};
