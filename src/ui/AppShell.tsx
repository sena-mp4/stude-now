"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenCheck, FolderKanban, Home, UserCircle } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { loadLocalState } from "@/services/local-store";
import { StreakBadge } from "./StreakBadge";
import { ThemeToggle } from "./ThemeToggle";

interface NavItem {
  href: string;
  label: string;
  Icon: typeof Home;
  match: (pathname: string) => boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  {
    href: "/",
    label: "Início",
    Icon: Home,
    match: (p) => p === "/",
  },
  {
    href: "/estudar",
    label: "Estudar",
    Icon: BookOpenCheck,
    match: (p) => p.startsWith("/estudar"),
  },
  {
    href: "/painel",
    label: "Cadernos",
    Icon: FolderKanban,
    match: (p) => p.startsWith("/painel") || p.startsWith("/t/"),
  },
  {
    href: "/conta",
    label: "Conta",
    Icon: UserCircle,
    match: (p) => p.startsWith("/conta"),
  },
];

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname() || "/";
  const [streak, setStreak] = useState({ count: 0, freezeAvailable: true });

  useEffect(() => {
    const syncStreak = () => {
      const state = loadLocalState();
      setStreak({
        count: state.streak.count,
        freezeAvailable: state.streak.freezeAvailable,
      });
    };

    syncStreak();
    window.addEventListener("storage", syncStreak);
    return () => window.removeEventListener("storage", syncStreak);
  }, [pathname]);

  return (
    <div className="flex min-h-dvh w-full bg-[var(--paper)] text-[var(--ink)]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[240px] shrink-0 border-r border-[var(--line)] bg-[var(--paper)] lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:justify-between lg:px-4 lg:py-6">
        <div className="space-y-8">
          <div className="px-2">
            <Link
              href="/"
              className="inline-block font-serif text-xl font-medium tracking-tight text-[var(--ink)]"
            >
              Caderno Cobrador
            </Link>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Revisão científica até a prova
            </p>
          </div>

          <nav className="space-y-1.5" aria-label="Navegação principal">
            {NAV_ITEMS.map(({ href, label, Icon, match }) => {
              const active = match(pathname);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm transition-colors ${
                    active
                      ? "border border-[var(--line)] bg-[var(--surface)] font-medium text-[var(--ink)] shadow-[var(--shadow-paper)]"
                      : "border border-transparent text-[var(--ink-soft)] hover:bg-[var(--paper-elevated)] hover:text-[var(--ink)]"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? "text-[var(--sage)]" : "text-[var(--ink-muted)]"
                    }`}
                    strokeWidth={active ? 2 : 1.75}
                    aria-hidden="true"
                  />
                  <span className="flex-1">{label}</span>
                  {active && (
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-[var(--sage)]"
                      aria-hidden="true"
                    />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-[var(--line)] pt-4">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs text-[var(--ink-muted)]">Sequência</span>
            <StreakBadge
              compact
              count={streak.count}
              freezeAvailable={streak.freezeAvailable}
            />
          </div>
          <ThemeToggle showLabel />
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        {/* Mobile Slim Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--paper)]/95 px-4 py-2.5 backdrop-blur-sm lg:hidden">
          <Link
            href="/"
            className="truncate font-serif text-lg font-medium tracking-tight text-[var(--ink)]"
          >
            Caderno Cobrador
          </Link>
          <div className="flex shrink-0 items-center gap-2">
            <StreakBadge
              compact
              count={streak.count}
              freezeAvailable={streak.freezeAvailable}
            />
            <ThemeToggle />
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-x-hidden px-4 py-6 pb-24 sm:px-6 lg:px-10 lg:py-8 lg:pb-12">
          {children}
        </main>

        {/* Mobile Bottom Tab Bar */}
        <nav
          aria-label="Navegação inferior"
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-[var(--line)] bg-[var(--surface)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm lg:hidden"
        >
          {NAV_ITEMS.map(({ href, label, Icon, match }) => {
            const active = match(pathname);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium transition-colors ${
                  active ? "text-[var(--ink)]" : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {active && (
                  <span
                    className="absolute inset-x-4 top-0 h-[2px] rounded-full bg-[var(--sage)]"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`h-5 w-5 ${active ? "text-[var(--sage)]" : ""}`}
                  strokeWidth={active ? 2 : 1.75}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
