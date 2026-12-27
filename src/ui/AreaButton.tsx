"use client";

import Link from "next/link";
import type { AreaConfig } from "@/config/areas";
import { SketchAreaIcon } from "./SketchIcons";

interface AreaButtonProps {
  area: AreaConfig;
  href: string;
  count?: number;
}

const ACCENT_STYLES: Record<
  AreaConfig["accentToken"],
  { border: string; iconBg: string; badge: string }
> = {
  emerald: {
    border:
      "border-[var(--line)] border-b-[var(--emerald-dark)] hover:border-[var(--emerald)]",
    iconBg: "bg-[var(--emerald-soft)]",
    badge: "bg-[var(--emerald-soft)] text-[var(--emerald-ink)]",
  },
  plum: {
    border:
      "border-[var(--line)] border-b-[var(--plum-dark)] hover:border-[var(--plum)]",
    iconBg: "bg-[var(--plum-soft)]",
    badge: "bg-[var(--plum-soft)] text-[var(--plum-ink)]",
  },
  amber: {
    border:
      "border-[var(--line)] border-b-[var(--amber-dark)] hover:border-[var(--amber)]",
    iconBg: "bg-[var(--amber-soft)]",
    badge: "bg-[var(--amber-soft)] text-[var(--amber-ink)]",
  },
  cobalt: {
    border:
      "border-[var(--line)] border-b-[var(--cobalt-dark)] hover:border-[var(--cobalt)]",
    iconBg: "bg-[var(--cobalt-soft)]",
    badge: "bg-[var(--cobalt-soft)] text-[var(--cobalt-ink)]",
  },
};

export function AreaButton({ area, href, count }: AreaButtonProps) {
  const styles = ACCENT_STYLES[area.accentToken];

  return (
    <Link
      href={href}
      className={`tactile-btn group flex min-h-[148px] w-full flex-col justify-between rounded-3xl bg-[var(--surface)] p-5 text-left sm:min-h-[168px] sm:p-6 ${styles.border}`}
      data-testid={`area-btn-${area.id}`}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-[var(--line)] transition-transform group-hover:-rotate-3 ${styles.iconBg}`}
        >
          <SketchAreaIcon area={area.id} className="h-10 w-10" />
        </span>

        {typeof count === "number" && count > 0 && (
          <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${styles.badge}`}>
            {count} {count === 1 ? "questão" : "questões"}
          </span>
        )}
      </div>

      <div className="mt-4 space-y-1">
        <span className="block font-serif text-xl font-semibold leading-tight text-[var(--ink)] sm:text-2xl">
          {area.label}
        </span>
        <span className="block text-xs text-[var(--ink-muted)] sm:text-sm">
          {area.description}
        </span>
      </div>
    </Link>
  );
}
