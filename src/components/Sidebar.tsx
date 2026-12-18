import React, { useState } from "react";
import {
  Home,
  Library,
  Search,
  Download,
  Film,
  Settings,
  Plus,
  ListMusic,
  Trash2,
  FolderOpen,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { ActiveTab, EnvStatus, Playlist } from "../types/media";

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  playlists: Playlist[];
  selectedPlaylistId: string;
  onSelectPlaylist: (id: string) => void;
  onCreatePlaylist: (name: string) => Promise<void>;
  onDeletePlaylist: (id: string) => Promise<void>;
  activeDownloadCount: number;
  envStatus: EnvStatus | null;
  onOpenDownloadsFolder: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  playlists,
  selectedPlaylistId,
  onSelectPlaylist,
  onCreatePlaylist,
  onDeletePlaylist,
  activeDownloadCount,
  envStatus,
  onOpenDownloadsFolder,
}) => {
  const [creating, setCreating] = useState(false);
  const [newPlName, setNewPlName] = useState("");

  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "home", label: "Início & Baixar", icon: <Home className="w-4 h-4" /> },
    { id: "search", label: "Busca Híbrida", icon: <Search className="w-4 h-4" /> },
    { id: "library", label: "Biblioteca", icon: <Library className="w-4 h-4" /> },
    {
      id: "downloads",
      label: "Fila de Downloads",
      icon: <Download className="w-4 h-4" />,
      badge: activeDownloadCount > 0 ? activeDownloadCount : undefined,
    },
    { id: "video", label: "Modo Teatro", icon: <Film className="w-4 h-4" /> },
    { id: "settings", label: "Configurações", icon: <Settings className="w-4 h-4" /> },
  ];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newPlName.trim();
    if (!clean) return;
    await onCreatePlaylist(clean);
    setNewPlName("");
    setCreating(false);
  };

  return (
    <aside className="w-60 bg-obsidian-900 border-r border-obsidian-700/60 flex flex-col shrink-0">
      {/* Main Nav */}
      <nav className="p-3 space-y-1">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                if (item.id === "library") onSelectPlaylist("ALL");
                onSelectTab(item.id);
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                isActive
                  ? "bg-blue-500/15 text-blue-400 border border-blue-500/20"
                  : "text-slate-400 hover:text-slate-100 hover:bg-obsidian-800/80 border border-transparent"
              }`}
            >
              <span className="flex items-center gap-3">
                {item.icon}
                {item.label}
              </span>
              {item.badge !== undefined && (
                <span className="text-[11px] font-bold bg-blue-500 text-white px-2 py-0.5 rounded-full">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Playlists Section */}
      <div className="px-4 pt-3 pb-2 flex items-center justify-between border-t border-obsidian-700/50">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Playlists
        </span>
        <button
          onClick={() => setCreating((v) => !v)}
          title="Nova Playlist"
          className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-obsidian-800 transition"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {creating && (
        <form onSubmit={handleCreate} className="px-3 pb-2">
          <input
            autoFocus
            value={newPlName}
            onChange={(e) => setNewPlName(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setCreating(false)}
            placeholder="Nome da playlist..."
            className="w-full px-2.5 py-1.5 text-xs bg-obsidian-800 border border-blue-500/50 rounded-md text-white focus:outline-none"
          />
        </form>
      )}

      <div className="flex-1 overflow-y-auto px-3 space-y-0.5 pb-3">
        {playlists.map((pl) => {
          const isSelected = activeTab === "library" && selectedPlaylistId === pl.id;
          return (
            <div
              key={pl.id}
              className={`group flex items-center justify-between px-2.5 py-2 rounded-lg cursor-pointer transition ${
                isSelected
                  ? "bg-obsidian-800 text-blue-400"
                  : "text-slate-400 hover:text-slate-100 hover:bg-obsidian-800/60"
              }`}
              onClick={() => {
                onSelectPlaylist(pl.id);
                onSelectTab("library");
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <ListMusic className="w-3.5 h-3.5 shrink-0 opacity-75" />
                <span className="text-xs font-medium truncate">{pl.name}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-500">{pl.itemCount}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeletePlaylist(pl.id);
                  }}
                  title="Excluir playlist"
                  className="opacity-0 group-hover:opacity-100 p-0.5 text-slate-500 hover:text-red-400 transition"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Engine Status Footer */}
      <div className="p-3 border-t border-obsidian-700/60 bg-obsidian-950/50 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="flex items-center gap-1.5 text-slate-400">
            {envStatus?.ytdlpFound && envStatus?.ffmpegFound ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            )}
            {envStatus?.ytdlpFound && envStatus?.ffmpegFound ? "Motor Pronto" : "Verificar Binários"}
          </span>
          <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-obsidian-800 text-slate-400 border border-obsidian-700">
            {envStatus?.portableMode ? "Portable" : "Desktop"}
          </span>
        </div>

        <button
          onClick={onOpenDownloadsFolder}
          className="w-full flex items-center justify-center gap-2 py-1.5 px-2.5 rounded-lg bg-obsidian-800 hover:bg-obsidian-700 text-xs text-slate-300 border border-obsidian-700/80 transition"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          Abrir pasta de mídia
        </button>
      </div>
    </aside>
  );
};
