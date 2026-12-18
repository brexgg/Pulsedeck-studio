import React, { useEffect, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { FolderOpen, RefreshCw, Save, CheckCircle2, AlertTriangle } from "lucide-react";
import { AppSettings, EnvStatus } from "../types/media";

interface SettingsViewProps {
  settings: AppSettings | null;
  envStatus: EnvStatus | null;
  onSaveSettings: (s: AppSettings) => Promise<void>;
  onUpdateYtdlp: () => Promise<string>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  envStatus,
  onSaveSettings,
  onUpdateYtdlp,
}) => {
  const [draft, setDraft] = useState<AppSettings>({
    downloadDir: "",
    defaultFormat: "mp3",
    defaultQuality: "320",
    maxConcurrent: 2,
    cleanTitles: true,
  });
  const [savedMsg, setSavedMsg] = useState("");
  const [updatingEngine, setUpdatingEngine] = useState(false);
  const [engineLog, setEngineLog] = useState("");

  useEffect(() => {
    if (settings) setDraft(settings);
  }, [settings]);

  const pickFolder = async () => {
    try {
      const selected = await open({ directory: true, multiple: false });
      if (typeof selected === "string") {
        setDraft((prev) => ({ ...prev, downloadDir: selected }));
      }
    } catch {}
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveSettings(draft);
    setSavedMsg("Configurações salvas!");
    setTimeout(() => setSavedMsg(""), 2500);
  };

  const handleEngineUpdate = async () => {
    setUpdatingEngine(true);
    setEngineLog("Verificando atualizações do yt-dlp...");
    try {
      const msg = await onUpdateYtdlp();
      setEngineLog(msg);
    } catch (err: any) {
      setEngineLog(String(err));
    } finally {
      setUpdatingEngine(false);
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-white">Configurações</h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Ajuste diretórios, qualidade padrão e mantenha o motor yt-dlp atualizado.
        </p>
      </div>

      {/* Diagnostics Card */}
      <div className="rounded-2xl bg-obsidian-900/80 border border-obsidian-700/70 p-5 space-y-3">
        <h2 className="text-sm font-bold text-white">Status do Motor e Ambiente</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-obsidian-950 border border-obsidian-800 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold">
              {envStatus?.ytdlpFound ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-400" />
              )}
              yt-dlp
            </div>
            <div className="text-slate-400 font-mono truncate">
              {envStatus?.ytdlpPath || "Não encontrado"}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-obsidian-950 border border-obsidian-800 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold">
              {envStatus?.ffmpegFound ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-400" />
              )}
              FFmpeg
            </div>
            <div className="text-slate-400 font-mono truncate">
              {envStatus?.ffmpegPath || "Não encontrado"}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-slate-400">
            Modo: <strong className="text-slate-200">{envStatus?.portableMode ? "Portable (data/ ao lado do .exe)" : "Instalado (AppData)"}</strong>
          </span>
          <button
            onClick={handleEngineUpdate}
            disabled={updatingEngine}
            className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-xs font-semibold text-white flex items-center gap-1.5 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${updatingEngine ? "animate-spin" : ""}`} />
            Atualizar yt-dlp
          </button>
        </div>

        {engineLog && (
          <pre className="p-3 rounded-lg bg-obsidian-950 border border-obsidian-800 text-[11px] font-mono text-slate-300 whitespace-pre-wrap">
            {engineLog}
          </pre>
        )}
      </div>

      {/* Preferences Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-obsidian-900/80 border border-obsidian-700/70 p-5 space-y-4"
      >
        <h2 className="text-sm font-bold text-white">Preferências de Download</h2>

        <div className="space-y-1.5">
          <label className="text-xs text-slate-400">Pasta de downloads</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={draft.downloadDir}
              onChange={(e) => setDraft({ ...draft, downloadDir: e.target.value })}
              className="flex-1 px-3 py-2 rounded-lg bg-obsidian-950 border border-obsidian-700 text-xs text-slate-200 font-mono focus:outline-none focus:border-blue-500"
            />
            <button
              type="button"
              onClick={pickFolder}
              className="px-3 py-2 rounded-lg bg-obsidian-800 hover:bg-obsidian-700 border border-obsidian-700 text-xs text-slate-200 flex items-center gap-1.5"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Escolher
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">Formato padrão</label>
            <select
              value={draft.defaultFormat}
              onChange={(e) => setDraft({ ...draft, defaultFormat: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-obsidian-950 border border-obsidian-700 text-xs text-slate-200"
            >
              <option value="mp3">MP3</option>
              <option value="flac">FLAC</option>
              <option value="mp4">MP4</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">Qualidade padrão</label>
            <select
              value={draft.defaultQuality}
              onChange={(e) => setDraft({ ...draft, defaultQuality: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-obsidian-950 border border-obsidian-700 text-xs text-slate-200"
            >
              <option value="320">320 kbps / Máxima</option>
              <option value="1080">1080p</option>
              <option value="720">720p</option>
              <option value="best">Best</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">Downloads simultâneos</label>
            <select
              value={draft.maxConcurrent}
              onChange={(e) => setDraft({ ...draft, maxConcurrent: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg bg-obsidian-950 border border-obsidian-700 text-xs text-slate-200"
            >
              <option value={1}>1 por vez</option>
              <option value={2}>2 simultâneos</option>
              <option value={3}>3 simultâneos</option>
              <option value={4}>4 simultâneos</option>
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={draft.cleanTitles}
            onChange={(e) => setDraft({ ...draft, cleanTitles: e.target.checked })}
            className="rounded border-obsidian-600 bg-obsidian-950 text-blue-600"
          />
          Limpar URLs (ex.: links https://t.co/...) automaticamente dos títulos das faixas
        </label>

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-emerald-400">{savedMsg}</span>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center gap-1.5 transition"
          >
            <Save className="w-3.5 h-3.5" />
            Salvar Preferências
          </button>
        </div>
      </form>
    </div>
  );
};
