import React, { useState } from "react";
import { motion } from "framer-motion";
import { open } from "@tauri-apps/plugin-dialog";
import {
  FolderOpen,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Sun,
  Moon,
  Loader2,
  Cpu,
} from "lucide-react";
import {
  LiquidButton,
  LiquidCard,
  LiquidSegmentedControl,
} from "../components/LiquidPrimitives";
import { APPLE_SPRING } from "../lib/motion";
import type {
  AppSettings,
  DownloadFormat,
  EngineStatus,
  GlassIntensity,
  ThemeMode,
} from "../types/media";

interface SettingsViewProps {
  settings: AppSettings;
  engineStatus: EngineStatus | null;
  onUpdateSettings: (next: AppSettings) => Promise<void>;
  onUpdateYtDlp: () => Promise<void>;
  onRefreshEngine: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  engineStatus,
  onUpdateSettings,
  onUpdateYtDlp,
  onRefreshEngine,
}) => {
  const [updatingYt, setUpdatingYt] = useState(false);

  const handleChooseDir = async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        defaultPath: settings.download_dir,
      });
      if (typeof selected === "string" && selected.trim()) {
        await onUpdateSettings({ ...settings, download_dir: selected });
      }
    } catch {
      // cancelled
    }
  };

  const handleUpdateYt = async () => {
    setUpdatingYt(true);
    try {
      await onUpdateYtDlp();
      await onRefreshEngine();
    } finally {
      setUpdatingYt(false);
    }
  };

  const setTheme = (theme: ThemeMode) => {
    onUpdateSettings({ ...settings, theme });
  };

  const setGlass = (glass_intensity: GlassIntensity) => {
    onUpdateSettings({ ...settings, glass_intensity });
  };

  return (
    <div className="mx-auto flex w-full max-w-[920px] flex-col gap-6 pb-28">
      <div className="pt-1">
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--accent)]">
          Personalização & Motor
        </p>
        <h1 className="mt-0.5 text-[28px] font-semibold tracking-[-0.032em] text-[var(--text-primary)]">
          Ajustes
        </h1>
      </div>

      {/* Appearance & Liquid Glass Studio */}
      <LiquidCard elevated className="p-6">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-[15.5px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            Aparência & Liquid Glass
          </h2>
        </div>
        <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
          Alterne entre o tema branco porcelana (ideal para refração Liquid Glass) e o vidro obsidiana escuro.
        </p>

        {/* Interactive Miniature Theme Preview Cards */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Liquid White Card */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.015 }}
            whileTap={{ scale: 0.985 }}
            transition={APPLE_SPRING}
            onClick={() => setTheme("light")}
            className={`relative overflow-hidden rounded-[20px] border p-4 text-left transition-all ${
              settings.theme === "light"
                ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/30"
                : "border-[var(--glass-divider)] opacity-80 hover:opacity-100"
            }`}
            style={{
              background: "linear-gradient(145deg, #ffffff 0%, #eef4ff 100%)",
            }}
          >
            <div className="mb-3 flex h-20 flex-col justify-between rounded-[14px] border border-white/90 bg-white/75 p-3 shadow-sm backdrop-blur-md">
              <div className="flex items-center justify-between">
                <div className="flex gap-1">
                  <span className="h-2 w-2 rounded-full bg-slate-300" />
                  <span className="h-2 w-2 rounded-full bg-slate-200" />
                </div>
                <span className="h-2 w-12 rounded-full bg-sky-500/70" />
              </div>
              <div className="flex gap-2">
                <div className="h-6 w-12 rounded-lg bg-white shadow-sm" />
                <div className="h-6 flex-1 rounded-lg bg-slate-100/90" />
              </div>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sun className="h-4 w-4 text-amber-500" />
                <span className="text-[13.5px] font-semibold text-slate-900">
                  Liquid White
                </span>
              </div>
              {settings.theme === "light" && (
                <span className="rounded-full bg-[#007AFF] px-2 py-0.5 text-[10px] font-semibold text-white">
                  Ativo
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11.5px] text-slate-500">
              Branco porcelana luminoso com vidro especular
            </p>
          </motion.button>

          {/* Obsidian Glass Dark Card */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.015 }}
            whileTap={{ scale: 0.985 }}
            transition={APPLE_SPRING}
            onClick={() => setTheme("dark")}
            className={`relative overflow-hidden rounded-[20px] border p-4 text-left transition-all ${
              settings.theme === "dark"
                ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/30"
                : "border-[var(--glass-divider)] opacity-80 hover:opacity-100"
            }`}
            style={{
              background: "linear-gradient(145deg, #0b0e17 0%, #141b2d 100%)",
            }}
          >
            <div className="mb-3 flex h-20 flex-col justify-between rounded-[14px] border border-white/15 bg-white/10 p-3 shadow-sm backdrop-blur-md">
              <div className="flex items-center justify-between">
                <div className="flex gap-1">
                  <span className="h-2 w-2 rounded-full bg-white/30" />
                  <span className="h-2 w-2 rounded-full bg-white/15" />
                </div>
                <span className="h-2 w-12 rounded-full bg-sky-400/80" />
              </div>
              <div className="flex gap-2">
                <div className="h-6 w-12 rounded-lg bg-white/15" />
                <div className="h-6 flex-1 rounded-lg bg-white/10" />
              </div>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Moon className="h-4 w-4 text-sky-400" />
                <span className="text-[13.5px] font-semibold text-white">
                  Obsidian Glass
                </span>
              </div>
              {settings.theme === "dark" && (
                <span className="rounded-full bg-[#0A84FF] px-2 py-0.5 text-[10px] font-semibold text-white">
                  Ativo
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11.5px] text-slate-400">
              Cristal escuro fumê com brilho de borda sutil
            </p>
          </motion.button>
        </div>

        {/* Glass Intensity & Motion Controls */}
        <div className="mt-6 flex flex-col gap-4 border-t border-[var(--glass-divider)] pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[13.5px] font-medium text-[var(--text-primary)]">
                Intensidade do Blur & Refração
              </p>
              <p className="text-[12px] text-[var(--text-secondary)]">
                Ajusta o desfoque óptico e a saturação das camadas de vidro.
              </p>
            </div>
            <LiquidSegmentedControl
              layoutId="settings-glass-intensity"
              options={[
                { value: "subtle", label: "Sutil" },
                { value: "balanced", label: "Equilibrado" },
                { value: "intense", label: "Intenso" },
              ]}
              value={(settings.glass_intensity as GlassIntensity) || "balanced"}
              onChange={setGlass}
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-[13.5px] font-medium text-[var(--text-primary)]">
                Reduzir animações
              </p>
              <p className="text-[12px] text-[var(--text-secondary)]">
                Desativa o movimento das luzes de fundo e suaviza as molas.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  reduce_motion: !settings.reduce_motion,
                })
              }
              className={`relative h-7 w-12 rounded-full p-0.5 transition-colors ${
                settings.reduce_motion
                  ? "bg-[var(--accent)]"
                  : "bg-[var(--glass-well-bg)]"
              }`}
            >
              <motion.span
                layout
                transition={APPLE_SPRING}
                className={`block h-6 w-6 rounded-full bg-white shadow-md ${
                  settings.reduce_motion ? "ml-auto" : ""
                }`}
              />
            </button>
          </div>
        </div>
      </LiquidCard>

      {/* Downloads & Storage */}
      <LiquidCard className="p-6">
        <h2 className="text-[15.5px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
          Downloads & Qualidade
        </h2>

        <div className="mt-4 flex flex-col gap-4">
          <div>
            <p className="text-[12.5px] font-medium text-[var(--text-secondary)]">
              Pasta de Destino
            </p>
            <div className="mt-1.5 flex items-center gap-2">
              <div className="liquid-well flex h-10 flex-1 items-center truncate rounded-[13px] px-3.5 font-mono text-[12px] text-[var(--text-primary)]">
                {settings.download_dir}
              </div>
              <LiquidButton variant="glass" size="md" onClick={handleChooseDir}>
                <FolderOpen className="h-4 w-4 text-[var(--accent)]" />
                <span>Alterar</span>
              </LiquidButton>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div>
              <p className="text-[13.5px] font-medium text-[var(--text-primary)]">
                Formato padrão
              </p>
              <p className="text-[12px] text-[var(--text-secondary)]">
                Pré-selecionado ao abrir o estúdio de downloads.
              </p>
            </div>
            <LiquidSegmentedControl
              layoutId="settings-default-format"
              options={[
                { value: "mp3", label: "MP3" },
                { value: "m4a", label: "M4A" },
                { value: "mp4_720", label: "720p" },
                { value: "mp4_1080", label: "1080p" },
              ]}
              value={(settings.default_format as DownloadFormat) || "mp3"}
              onChange={(fmt) =>
                onUpdateSettings({ ...settings, default_format: fmt })
              }
            />
          </div>

          <div className="flex items-center justify-between gap-4 pt-1">
            <div>
              <p className="text-[13.5px] font-medium text-[var(--text-primary)]">
                Embutir capa nos arquivos MP3/M4A
              </p>
              <p className="text-[12px] text-[var(--text-secondary)]">
                Adiciona automaticamente a thumbnail como capa do álbum via FFmpeg.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  embed_thumbnail: !settings.embed_thumbnail,
                })
              }
              className={`relative h-7 w-12 rounded-full p-0.5 transition-colors ${
                settings.embed_thumbnail
                  ? "bg-[var(--accent)]"
                  : "bg-[var(--glass-well-bg)]"
              }`}
            >
              <motion.span
                layout
                transition={APPLE_SPRING}
                className={`block h-6 w-6 rounded-full bg-white shadow-md ${
                  settings.embed_thumbnail ? "ml-auto" : ""
                }`}
              />
            </button>
          </div>
        </div>
      </LiquidCard>

      {/* Engine Diagnostics */}
      <LiquidCard className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-[15.5px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              Motor Nativo (yt-dlp & FFmpeg)
            </h2>
          </div>

          <LiquidButton
            variant="primary"
            size="sm"
            disabled={updatingYt}
            onClick={handleUpdateYt}
          >
            {updatingYt ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>Atualizar yt-dlp</span>
          </LiquidButton>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="liquid-well rounded-[15px] p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                yt-dlp
              </span>
              {engineStatus?.yt_dlp_ready ? (
                <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--success)]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {engineStatus.yt_dlp_version || "Pronto"}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--warning)]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Não encontrado
                </span>
              )}
            </div>
            <p className="mt-1.5 truncate font-mono text-[11px] text-[var(--text-tertiary)]">
              {engineStatus?.yt_dlp_path || "Verifique src-tauri/bin/"}
            </p>
          </div>

          <div className="liquid-well rounded-[15px] p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                FFmpeg
              </span>
              {engineStatus?.ffmpeg_ready ? (
                <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--success)]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Ativo
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--warning)]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Ausente
                </span>
              )}
            </div>
            <p className="mt-1.5 truncate font-mono text-[11px] text-[var(--text-tertiary)]">
              {engineStatus?.ffmpeg_path || "Instale FFmpeg para conversão MP3/HD"}
            </p>
          </div>
        </div>
      </LiquidCard>
    </div>
  );
};
