import React, { useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Minus, Square, X, Search, Disc3 } from "lucide-react";

interface TitleBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: () => void;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
}) => {
  const [focused, setFocused] = useState(false);

  const handleMinimize = async () => {
    try {
      await getCurrentWindow().minimize();
    } catch {}
  };

  const handleMaximize = async () => {
    try {
      await getCurrentWindow().toggleMaximize();
    } catch {}
  };

  const handleClose = async () => {
    try {
      await getCurrentWindow().close();
    } catch {}
  };

  return (
    <header
      data-tauri-drag-region
      className="h-12 bg-obsidian-950/95 border-b border-obsidian-700/70 flex items-center justify-between px-3 select-none shrink-0 z-30"
    >
      {/* Brand */}
      <div data-tauri-drag-region className="flex items-center gap-2.5 w-56">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-blue-500/20">
          <Disc3 className="w-4 h-4 text-slate-950" />
        </div>
        <div data-tauri-drag-region className="flex items-baseline gap-1.5">
          <span className="font-bold tracking-tight text-sm text-white">PulseDeck</span>
          <span className="text-[10px] font-semibold uppercase tracking-widest text-blue-400 bg-blue-500/10 border border-blue-500/20 px-1.5 py-0.5 rounded">
            Studio
          </span>
        </div>
      </div>

      {/* Global Hybrid Search */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSearchSubmit();
        }}
        className={`flex items-center gap-2 w-full max-w-lg h-8 px-3 rounded-full border transition-all ${
          focused
            ? "bg-obsidian-800 border-blue-500/70 shadow-[0_0_0_3px_rgba(59,130,246,0.12)]"
            : "bg-obsidian-900 border-obsidian-700/80 hover:border-obsidian-600"
        }`}
      >
        <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="Buscar na biblioteca ou pesquisar online (Enter)..."
          className="w-full bg-transparent text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            className="text-[11px] text-slate-500 hover:text-slate-200 px-1"
          >
            Limpar
          </button>
        )}
      </form>

      {/* Native Window Controls */}
      <div className="flex items-center justify-end w-56 gap-1">
        <button
          onClick={handleMinimize}
          title="Minimizar"
          className="w-9 h-8 flex items-center justify-center rounded-md text-slate-400 hover:bg-obsidian-800 hover:text-white transition"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          onClick={handleMaximize}
          title="Maximizar"
          className="w-9 h-8 flex items-center justify-center rounded-md text-slate-400 hover:bg-obsidian-800 hover:text-white transition"
        >
          <Square className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={handleClose}
          title="Fechar"
          className="w-9 h-8 flex items-center justify-center rounded-md text-slate-400 hover:bg-red-600 hover:text-white transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
