import React, { useState } from "react";
import {
  XCircle,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Terminal,
  Trash2,
  Clock,
} from "lucide-react";
import { DownloadTask } from "../types/media";

interface DownloadsViewProps {
  tasks: DownloadTask[];
  onCancelTask: (taskId: string) => Promise<void>;
  onClearFinished: () => Promise<void>;
}

export const DownloadsView: React.FC<DownloadsViewProps> = ({
  tasks,
  onCancelTask,
  onClearFinished,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="p-6 space-y-5 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Fila de Downloads</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Execução paralela e assíncrona em Rust sem travar a interface.
          </p>
        </div>

        <button
          onClick={onClearFinished}
          className="px-3.5 py-1.5 rounded-lg bg-obsidian-800 hover:bg-obsidian-700 border border-obsidian-700 text-xs text-slate-300 flex items-center gap-1.5 transition"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Limpar finalizados
        </button>
      </div>

      {tasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-obsidian-700 bg-obsidian-900/40 p-12 text-center text-sm text-slate-400">
          Nenhum download na fila no momento.
        </div>
      ) : (
        <div className="space-y-3">
          {tasks.map((task) => {
            const isActive =
              task.status === "queued" ||
              task.status === "downloading" ||
              task.status === "processing";
            const isExpanded = expandedId === task.id;

            return (
              <div
                key={task.id}
                className="rounded-xl bg-obsidian-900/80 border border-obsidian-700/70 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {task.status === "completed" && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      )}
                      {task.status === "error" && (
                        <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                      )}
                      {task.status === "cancelled" && (
                        <XCircle className="w-4 h-4 text-slate-500 shrink-0" />
                      )}
                      {task.status === "queued" && (
                        <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                      )}
                      {(task.status === "downloading" || task.status === "processing") && (
                        <Loader2 className="w-4 h-4 text-blue-400 animate-spin shrink-0" />
                      )}
                      <span className="text-sm font-semibold text-white truncate">
                        {task.title}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-obsidian-800 text-blue-400 border border-obsidian-700 shrink-0">
                        {task.format} · {task.quality}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 truncate mt-0.5">{task.url}</div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => setExpandedId(isExpanded ? null : task.id)}
                      className="px-2.5 py-1 rounded-lg bg-obsidian-800 hover:bg-obsidian-700 text-xs text-slate-300 flex items-center gap-1 transition"
                    >
                      <Terminal className="w-3.5 h-3.5" />
                      Logs
                    </button>
                    {isActive && (
                      <button
                        onClick={() => onCancelTask(task.id)}
                        className="px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-xs text-red-400 border border-red-500/30 transition"
                      >
                        Cancelar
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="w-full h-2 rounded-full bg-obsidian-950 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ${
                        task.status === "completed"
                          ? "bg-emerald-500"
                          : task.status === "error"
                          ? "bg-red-500"
                          : "bg-gradient-to-r from-blue-600 to-cyan-400"
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, task.progress))}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                    <span>
                      {task.status === "processing"
                        ? "Convertendo via FFmpeg..."
                        : task.status === "completed"
                        ? "Concluído"
                        : task.status === "error"
                        ? task.error || "Erro no download"
                        : task.status === "cancelled"
                        ? "Cancelado"
                        : `${task.progress.toFixed(1)}%`}
                    </span>
                    <span>
                      {task.speed} · ETA {task.eta}
                    </span>
                  </div>
                </div>

                {isExpanded && (
                  <pre className="p-3 rounded-lg bg-obsidian-950 border border-obsidian-800 text-[11px] font-mono text-slate-300 max-h-48 overflow-y-auto whitespace-pre-wrap">
                    {task.logs.join("\n")}
                  </pre>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
