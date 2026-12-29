"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

interface PopoverProps {
  trigger: ReactNode;
  triggerAriaLabel?: string;
  triggerClassName?: string;
  title?: string;
  children: ReactNode;
  align?: "left" | "right";
}

export function Popover({
  trigger,
  triggerAriaLabel,
  triggerClassName = "",
  title,
  children,
  align = "right",
}: PopoverProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (!containerRef.current) return;
      if (!containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-flex">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={triggerAriaLabel}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors ${triggerClassName}`}
      >
        {trigger}
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label={title ?? triggerAriaLabel}
          className={`toast-in absolute top-full z-40 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--line-strong)] bg-[var(--surface)] p-3.5 text-left shadow-[var(--shadow-card)] ${
            align === "left" ? "left-0" : "right-0"
          }`}
        >
          {title && (
            <p className="font-serif text-sm font-medium text-[var(--ink)]">{title}</p>
          )}
          <div className={`${title ? "mt-1 " : ""}text-xs leading-relaxed text-[var(--ink-soft)]`}>
            {children}
          </div>
        </div>
      )}
    </div>
  );
}
