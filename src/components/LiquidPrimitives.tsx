import React, { useCallback } from "react";
import { AnimatePresence, motion, type HTMLMotionProps } from "framer-motion";
import { CheckCircle2, AlertCircle, Sparkles } from "lucide-react";
import { APPLE_SPRING, APPLE_SPRING_BOUNCY, APPLE_SPRING_GENTLE } from "../lib/motion";
import type { ToastItem } from "../types/media";

export const LiquidGlassDefs: React.FC = () => (
  <svg className="pointer-events-none fixed h-0 w-0 opacity-0" aria-hidden="true">
    <defs>
      <filter id="liquid-refract" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.014 0.018"
          numOctaves="2"
          seed="7"
          result="noise"
        />
        <feDisplacementMap
          in="SourceGraphic"
          in2="noise"
          scale="4"
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>
    </defs>
  </svg>
);

interface AmbientCanvasProps {
  artworkUrl?: string | null;
  reduceMotion?: boolean;
}

export const AmbientCanvas: React.FC<AmbientCanvasProps> = ({
  artworkUrl,
  reduceMotion = false,
}) => {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {/* Subtle porcelain / obsidian organic light caustics so Liquid Glass genuinely refracts depth */}
      <div
        className={`absolute -left-24 -top-28 h-[520px] w-[520px] rounded-full blur-[110px] ${
          reduceMotion ? "" : "animate-caustic-a"
        }`}
        style={{ background: "radial-gradient(circle, var(--caustic-1), transparent 72%)" }}
      />
      <div
        className={`absolute -bottom-32 -right-24 h-[580px] w-[580px] rounded-full blur-[120px] ${
          reduceMotion ? "" : "animate-caustic-b"
        }`}
        style={{ background: "radial-gradient(circle, var(--caustic-2), transparent 72%)" }}
      />
      <div
        className={`absolute left-[38%] top-[24%] h-[440px] w-[440px] rounded-full blur-[115px] ${
          reduceMotion ? "" : "animate-caustic-c"
        }`}
        style={{ background: "radial-gradient(circle, var(--caustic-3), transparent 72%)" }}
      />

      {/* Dynamic Apple Music-style ambient artwork aura behind all glass panes */}
      <AnimatePresence>
        {artworkUrl && (
          <motion.div
            key={artworkUrl}
            initial={{ opacity: 0, scale: 1.08 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0"
            style={{ opacity: "var(--artwork-bleed-opacity)" as unknown as number }}
          >
            <img
              src={artworkUrl}
              alt=""
              className="h-full w-full scale-125 object-cover blur-[100px] saturate-150"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

interface LiquidCardProps extends HTMLMotionProps<"div"> {
  elevated?: boolean;
  interactive?: boolean;
  children: React.ReactNode;
}

export const LiquidCard: React.FC<LiquidCardProps> = ({
  elevated = false,
  interactive = false,
  className = "",
  children,
  onMouseMove,
  ...rest
}) => {
  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      e.currentTarget.style.setProperty("--gx", `${x}px`);
      e.currentTarget.style.setProperty("--gy", `${y}px`);
      if (onMouseMove) onMouseMove(e);
    },
    [onMouseMove]
  );

  return (
    <motion.div
      onMouseMove={handleMouseMove}
      whileHover={interactive ? { y: -2, scale: 1.006 } : undefined}
      transition={APPLE_SPRING_GENTLE}
      className={`${
        elevated ? "liquid-glass-elevated" : "liquid-glass"
      } glass-specular rounded-[22px] ${className}`}
      {...rest}
    >
      <div className="relative z-10 h-full w-full">{children}</div>
    </motion.div>
  );
};

interface LiquidButtonProps extends HTMLMotionProps<"button"> {
  variant?: "primary" | "glass" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  children: React.ReactNode;
}

export const LiquidButton: React.FC<LiquidButtonProps> = ({
  variant = "glass",
  size = "md",
  className = "",
  children,
  disabled,
  ...rest
}) => {
  const sizeCls =
    size === "sm"
      ? "h-8 px-3 text-[12px] gap-1.5 rounded-[12px]"
      : size === "lg"
      ? "h-11 px-5 text-[14px] gap-2 rounded-[15px]"
      : "h-9 px-4 text-[13px] gap-2 rounded-[13px]";

  const variantCls =
    variant === "primary"
      ? "bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white shadow-[0_8px_20px_-6px_var(--accent-glow),inset_0_1px_0_rgba(255,255,255,0.35)]"
      : variant === "danger"
      ? "bg-[var(--danger)]/12 hover:bg-[var(--danger)]/20 text-[var(--danger)] border border-[var(--danger)]/20"
      : variant === "ghost"
      ? "bg-transparent hover:bg-[var(--glass-well-bg)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      : "liquid-glass-pill text-[var(--text-primary)] hover:brightness-[1.03]";

  return (
    <motion.button
      whileHover={disabled ? undefined : { scale: 1.02 }}
      whileTap={disabled ? undefined : { scale: 0.96 }}
      transition={APPLE_SPRING}
      disabled={disabled}
      className={`inline-flex items-center justify-center font-medium tracking-[-0.01em] transition-colors disabled:pointer-events-none disabled:opacity-45 ${sizeCls} ${variantCls} ${className}`}
      {...rest}
    >
      {children}
    </motion.button>
  );
};

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  badge?: number;
}

interface LiquidSegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  layoutId: string;
  className?: string;
}

export function LiquidSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  className = "",
}: LiquidSegmentedControlProps<T>) {
  return (
    <div
      className={`liquid-well inline-flex items-center gap-0.5 rounded-[15px] p-1 ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`relative flex items-center gap-1.5 rounded-[11px] px-3 py-1.5 text-[12.5px] font-medium transition-colors duration-200 ${
              active
                ? "text-[var(--text-primary)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={APPLE_SPRING}
                className="liquid-glass-pill absolute inset-0 rounded-[11px]"
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5">
              {opt.icon}
              <span>{opt.label}</span>
              {typeof opt.badge === "number" && opt.badge > 0 && (
                <span className="rounded-full bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)] tabular-nums">
                  {opt.badge}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export const LiveWaveform: React.FC<{ playing: boolean; className?: string }> = ({
  playing,
  className = "",
}) => {
  const bars = [0.45, 0.95, 0.65, 0.85];
  return (
    <div className={`flex h-3.5 items-end gap-[2.5px] ${className}`}>
      {bars.map((peak, i) => (
        <motion.span
          key={i}
          className="w-[2.5px] rounded-full bg-[var(--accent)]"
          animate={
            playing
              ? {
                  height: ["28%", `${Math.round(peak * 100)}%`, "36%", "88%", "28%"],
                }
              : { height: "28%" }
          }
          transition={
            playing
              ? {
                  duration: 0.95 + i * 0.14,
                  repeat: Infinity,
                  ease: "easeInOut",
                }
              : { duration: 0.25 }
          }
        />
      ))}
    </div>
  );
};

export const LiquidToastStack: React.FC<{ toasts: ToastItem[] }> = ({ toasts }) => (
  <div className="pointer-events-none fixed left-1/2 top-14 z-[100] flex -translate-x-1/2 flex-col items-center gap-2">
    <AnimatePresence mode="popLayout">
      {toasts.map((t) => (
        <motion.div
          key={t.id}
          layout
          initial={{ opacity: 0, y: -22, scale: 0.86, filter: "blur(8px)" }}
          animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -14, scale: 0.9, filter: "blur(6px)" }}
          transition={APPLE_SPRING_BOUNCY}
          className="liquid-glass-elevated pointer-events-auto flex items-center gap-2.5 rounded-full px-4 py-2 text-[12.5px] font-medium text-[var(--text-primary)]"
        >
          {t.tone === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success)]" />
          ) : t.tone === "error" ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-[var(--danger)]" />
          ) : (
            <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent)]" />
          )}
          <span className="max-w-[340px] truncate">{t.title}</span>
          {t.detail && (
            <span className="max-w-[200px] truncate text-[11.5px] text-[var(--text-secondary)]">
              {t.detail}
            </span>
          )}
        </motion.div>
      ))}
    </AnimatePresence>
  </div>
);
