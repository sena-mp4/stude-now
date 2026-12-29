"use client";

import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";

export type ToastTone = "default" | "success" | "warning" | "error";

export interface ToastInput {
  message: string;
  tone?: ToastTone;
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

interface ToastItem extends ToastInput {
  id: number;
  tone: ToastTone;
}

const TOAST_EVENT = "studenow:toast";
let nextToastId = 1;

export function showToast(input: ToastInput): void {
  if (typeof window === "undefined") return;
  const detail: ToastItem = {
    id: nextToastId++,
    message: input.message,
    tone: input.tone ?? "default",
    actionLabel: input.actionLabel,
    onAction: input.onAction,
    durationMs: input.durationMs ?? 4000,
  };
  window.dispatchEvent(new CustomEvent<ToastItem>(TOAST_EVENT, { detail }));
}

const TONE_CLASSES: Record<ToastTone, string> = {
  default: "border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)]",
  success: "border-[var(--emerald-bright)]/40 bg-[var(--surface)] text-[var(--ink)]",
  warning: "border-[var(--amber)]/45 bg-[var(--surface)] text-[var(--ink)]",
  error: "border-[var(--coral)]/45 bg-[var(--surface)] text-[var(--ink)]",
};

const DOT_CLASSES: Record<ToastTone, string> = {
  default: "bg-[var(--ink-muted)]",
  success: "bg-[var(--emerald-bright)]",
  warning: "bg-[var(--amber)]",
  error: "bg-[var(--coral)]",
};

export function ToastViewport() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    const timers = new Map<number, number>();

    const handleToast = (event: Event) => {
      const custom = event as CustomEvent<ToastItem>;
      const item = custom.detail;
      if (!item || !item.message) return;

      setToasts((prev) => {
        const next = [...prev.slice(-2), item];
        return next;
      });

      const timer = window.setTimeout(() => {
        timers.delete(item.id);
        dismiss(item.id);
      }, item.durationMs ?? 4000);
      timers.set(item.id, timer);
    };

    window.addEventListener(TOAST_EVENT, handleToast);
    return () => {
      window.removeEventListener(TOAST_EVENT, handleToast);
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, [dismiss]);

  if (toasts.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed inset-x-0 bottom-[76px] z-50 flex flex-col items-center gap-2 px-4 sm:bottom-6 lg:bottom-6 lg:items-end lg:px-6"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast-in pointer-events-auto flex w-full max-w-sm items-center gap-2 rounded-2xl border px-3.5 py-2 shadow-[var(--shadow-card)] ${TONE_CLASSES[toast.tone]}`}
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${DOT_CLASSES[toast.tone]}`}
            aria-hidden="true"
          />
          <p className="min-w-0 flex-1 text-sm leading-snug text-[var(--ink)]">{toast.message}</p>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              onClick={() => {
                toast.onAction?.();
                dismiss(toast.id);
              }}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl px-2.5 text-xs font-medium text-[var(--emerald-ink)] transition-colors hover:bg-[var(--emerald-soft)]"
            >
              {toast.actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => dismiss(toast.id)}
            aria-label="Fechar"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-raised)] hover:text-[var(--ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
