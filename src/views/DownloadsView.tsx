import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Download,
  CheckCircle2,
  AlertCircle,
  XCircle,
  FolderOpen,
  RotateCcw,
  Trash2,
  Loader2,
  X,
} from "lucide-react";
import {
  LiquidButton,
  LiquidCard,
  LiquidSegmentedControl,
} from "../components/LiquidPrimitives";
import { APPLE_SPRING } from "../lib/motion";
import { formatFormatLabel } from "../lib/format";
import type { DownloadRequest, DownloadTask } from "../types/media";

type TabFilter = "all" | "active" | "completed" | "error";

interface DownloadsViewProps {
  tasks: DownloadTask[];
  onCancel: (taskId: string) => Promise<void>;
  onRetry: (req: DownloadRequest) => Promise<void>;
  onClearFinished: () => Promise<void>;
  onRevealFile: (path: string) => void;
}

export const DownloadsView: React.FC<DownloadsViewProps> = ({
  tasks,
  onCancel,
  onRetry,
  onClearFinished,
  onRevealFile,
}) => {
  const [tab, setTab] = useState<TabFilter>("all");

  const counts = useMemo(() => {
    const active = tasks.filter((t) =>
      ["queued", "downloading", "processing"].includes(t.status)
    ).length;
    const completed = tasks.filter((t) => t.status === "completed").length;
    const error = tasks.filter((t) =>
      ["error", "cancelled"].includes(t.status)
    ).length;
    return { active, completed, error };
  }, [tasks]);

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (tab === "active")
        return ["queued", "downloading", "processing"].includes(t.status);
      if (tab === "completed") return t.status === "completed";
      if (tab === "error") return ["error", "cancelled"].includes(t.status);
      return true;
    });
  }, [tasks, tab]);

  return (
    <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-5 pb-28">
      <div className="flex flex-wrap items-end justify-between gap-4 pt-1">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--accent)]">
            Fila Assíncrona em Rust
          </p>
          <h1 className="mt-0.5 text-[28px] font-semibold tracking-[-0.032em] text-[var(--text-primary)]">
            Downloads
          </h1>
        </div>

        {(counts.completed > 0 || counts.error > 0) && (
          <LiquidButton variant="glass" size="sm" onClick={onClearFinished}>
            <Trash2 className="h-3.5 w-3.5" />
            <span>Limpar finalizados</span>
          </LiquidButton>
        )}
      </div>

      <LiquidSegmentedControl
        layoutId="downloads-filter-pill"
        options={[
          { value: "all", label: "Todos", badge: tasks.length },
          { value: "active", label: "Em andamento", badge: counts.active },
          { value: "completed", label: "Concluídos", badge: counts.completed },
          { value: "error", label: "Erros", badge: counts.error },
        ]}
        value={tab}
        onChange={setTab}
      />

      {filtered.length === 0 ? (
        <LiquidCard className="flex flex-col items-center justify-center p-12 text-center">
          <div className="liquid-glass-pill flex h-12 w-12 items-center justify-center rounded-[16px] text-[var(--text-tertiary)]">
            <Download className="h-5 w-5" />
          </div>
          <p className="mt-3 text-[14px] font-semibold text-[var(--text-primary)]">
            Nenhum download nesta fila
          </p>
          <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
            Quando você baixar uma música ou vídeo, o progresso em tempo real aparece aqui.
          </p>
        </LiquidCard>
      ) : (
        <div className="flex flex-col gap-3">
          <AnimatePresence>
            {filtered.map((task) => {
              const isActive = ["queued", "downloading", "processing"].includes(task.status);
              const isDone = task.status === "completed";
              const isErr = task.status === "error" || task.status === "cancelled";

              return (
                <motion.div
                  key={task.id}
                  layout
                  initial={{ opacity: 0, y: 12, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.98 }}
                  transition={APPLE_SPRING}
                >
                  <LiquidCard className="p-4">
                    <div className="flex items-center gap-4">
                      {/* Thumbnail */}
                      <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-[12px] bg-[var(--glass-well-bg)]">
                        {task.thumbnail_url ? (
                          <img
                            src={task.thumbnail_url}
                            alt={task.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[var(--accent)]">
                            <Download className="h-5 w-5" />
                          </div>
                        )}
                      </div>

                      {/* Details & Liquid Progress Bar */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            {isDone ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success)]" />
                            ) : isErr ? (
                              task.status === "cancelled" ? (
                                <XCircle className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" />
                              ) : (
                                <AlertCircle className="h-4 w-4 shrink-0 text-[var(--danger)]" />
                              )
                            ) : (
                              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--accent)]" />
                            )}
                            <p className="truncate text-[13.5px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                              {task.title}
                            </p>
                          </div>

                          <span className="shrink-0 rounded-md bg-[var(--glass-well-bg)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--text-secondary)]">
                            {formatFormatLabel(task.format)}
                          </span>
                        </div>

                        {/* Liquid Progress Track */}
                        <div className="mt-2.5 h-[7px] w-full overflow-hidden rounded-full bg-[var(--glass-well-bg)]">
                          <motion.div
                            animate={{ width: `${Math.min(100, Math.max(2, task.progress))}%` }}
                            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                            className={`relative h-full overflow-hidden rounded-full ${
                              isDone
                                ? "bg-[var(--success)]"
                                : isErr
                                ? "bg-[var(--danger)]"
                                : "liquid-shimmer bg-gradient-to-r from-[#007AFF] to-[#32ADE6]"
                            }`}
                          />
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--text-secondary)] tabular-nums">
                          <span className="truncate">
                            {task.error
                              ? task.error
                              : task.status === "processing"
                              ? "Convertendo e embutindo metadados (FFmpeg)..."
                              : task.status === "queued"
                              ? "Na fila de espera..."
                              : task.status === "completed"
                              ? "Salvo e indexado na Biblioteca"
                              : task.status === "cancelled"
                              ? "Cancelado pelo usuário"
                              : `${task.total_size || ""} ${
                                  task.speed ? `· ${task.speed}` : ""
                                } ${task.eta ? `· ETA ${task.eta}` : ""}`}
                          </span>
                          <span className="font-semibold text-[var(--text-primary)]">
                            {Math.round(task.progress)}%
                          </span>
                        </div>
                      </div>

                      {/* Controls */}
                      <div className="flex shrink-0 items-center gap-1.5">
                        {isActive && (
                          <LiquidButton
                            variant="danger"
                            size="sm"
                            onClick={() => onCancel(task.id)}
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Cancelar</span>
                          </LiquidButton>
                        )}
                        {isDone && task.file_path && (
                          <LiquidButton
                            variant="glass"
                            size="sm"
                            onClick={() => onRevealFile(task.file_path!)}
                          >
                            <FolderOpen className="h-3.5 w-3.5" />
                            <span>Pasta</span>
                          </LiquidButton>
                        )}
                        {isErr && (
                          <LiquidButton
                            variant="glass"
                            size="sm"
                            onClick={() =>
                              onRetry({
                                url: task.url,
                                format: task.format,
                                title: task.title,
                                channel: task.channel,
                                thumbnail_url: task.thumbnail_url,
                              })
                            }
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Tentar</span>
                          </LiquidButton>
                        )}
                      </div>
                    </div>
                  </LiquidCard>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
};
