"use client";

import { BookOpen, Brain, ChevronRight, FlaskConical, Users } from "lucide-react";
import Link from "next/link";
import type { AreaConfig } from "@/config/areas";

const ICON_MAP = {
  Brain,
  Users,
  BookOpen,
  FlaskConical,
} as const;

interface AreaButtonProps {
  area: AreaConfig;
  href: string;
  selected?: boolean;
}

export function AreaButton({ area, href, selected = false }: AreaButtonProps) {
  const Icon = ICON_MAP[area.icon];
  const isExatas = area.accentToken === "slate";

  const borderClass = selected
    ? isExatas
      ? "border-[var(--slate)] bg-[var(--slate-soft)]"
      : "border-[var(--sage)] bg-[var(--sage-soft)]"
    : "border-[var(--line)] bg-[var(--paper)] hover:border-[var(--ink-soft)] hover:bg-[var(--surface)]";

  const iconColorClass = isExatas
    ? "text-[var(--slate)]"
    : area.accentToken === "sage"
      ? "text-[var(--sage)]"
      : "text-[var(--terracotta)]";

  return (
    <Link
      href={href}
      className={`group flex min-h-[64px] w-full items-center gap-4 rounded-xl border px-4 py-3.5 text-left transition-colors ${borderClass}`}
      data-testid={`area-btn-${area.id}`}
    >
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--surface)] ${iconColorClass}`}
      >
        <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium text-[var(--ink)]">
          {area.label}
        </span>
        <span className="block truncate text-xs text-[var(--ink-muted)]">
          {area.description}
        </span>
      </span>
      <ChevronRight
        className="h-4 w-4 shrink-0 text-[var(--ink-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--ink)]"
        aria-hidden="true"
      />
    </Link>
  );
}
