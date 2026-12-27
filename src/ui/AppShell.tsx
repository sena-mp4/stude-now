"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { loadLocalState } from "@/services/local-store";
import { OnboardingModal } from "./OnboardingModal";
import {
  SketchBrandIcon,
  SketchNavAccount,
  SketchNavHome,
  SketchNavStudy,
} from "./SketchIcons";
import { StreakBadge } from "./StreakBadge";
import { ThemeToggle } from "./ThemeToggle";

interface NavItem {
  href: string;
  label: string;
  key: "home" | "study" | "account";
  match: (pathname: string) => boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  {
    href: "/",
    label: "Início",
    key: "home",
    match: (p) => p === "/",
  },
  {
    href: "/estudar",
    label: "Estudar",
    key: "study",
    match: (p) => p.startsWith("/estudar") || p.startsWith("/painel") || p.startsWith("/t/"),
  },
  {
    href: "/conta",
    label: "Conta",
    key: "account",
    match: (p) => p.startsWith("/conta"),
  },
];

function NavIcon({ itemKey, active }: { itemKey: NavItem["key"]; active: boolean }) {
  if (itemKey === "home") return <SketchNavHome active={active} className="h-6 w-6 shrink-0" />;
  if (itemKey === "study") return <SketchNavStudy active={active} className="h-6 w-6 shrink-0" />;
  return <SketchNavAccount active={active} className="h-6 w-6 shrink-0" />;
}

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
    window.addEventListener("studenow:state", syncStreak);
    return () => {
      window.removeEventListener("storage", syncStreak);
      window.removeEventListener("studenow:state", syncStreak);
    };
  }, [pathname]);

  const suppressAutoOnboarding = pathname.startsWith("/t/");

  return (
    <div className="flex min-h-dvh w-full text-[var(--ink)]">
      {!suppressAutoOnboarding && <OnboardingModal />}

      {/* Desktop Sidebar */}
      <aside className="hidden w-[224px] shrink-0 border-r-2 border-[var(--line)] bg-[var(--surface)]/90 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:justify-between lg:px-4 lg:py-6">
        <div className="space-y-7">
          <Link
            href="/"
            className="flex min-h-[44px] items-center gap-2.5 px-2 font-serif text-2xl font-semibold tracking-tight text-[var(--ink)]"
          >
            <SketchBrandIcon className="h-8 w-8 shrink-0" />
            <span>stude.now</span>
          </Link>

          <nav className="space-y-2" aria-label="Navegação principal">
            {NAV_ITEMS.map(({ href, label, key, match }) => {
              const active = match(pathname);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-[48px] items-center gap-3 rounded-2xl border-2 px-3.5 text-sm font-bold transition-colors ${
                    active
                      ? "border-[var(--emerald)] bg-[var(--emerald-soft)] text-[var(--emerald-ink)]"
                      : "border-transparent text-[var(--ink-soft)] hover:border-[var(--line)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
                  }`}
                >
                  <NavIcon itemKey={key} active={active} />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t-2 border-[var(--line)] pt-4">
          <div className="flex items-center justify-between px-1">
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
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b-2 border-[var(--line)] bg-[var(--surface)]/95 px-4 py-2.5 backdrop-blur-sm lg:hidden">
          <Link
            href="/"
            className="flex min-h-[44px] items-center gap-2 truncate font-serif text-xl font-semibold tracking-tight text-[var(--ink)]"
          >
            <SketchBrandIcon className="h-7 w-7 shrink-0" />
            <span>stude.now</span>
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

        <main className="min-w-0 flex-1 overflow-x-hidden px-4 py-5 pb-24 sm:px-6 lg:px-10 lg:py-8 lg:pb-12">
          {children}
        </main>

        {/* Mobile Bottom Tab Bar — Strictly 3 Tabs */}
        <nav
          aria-label="Navegação inferior"
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t-2 border-[var(--line)] bg-[var(--surface)]/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm lg:hidden"
        >
          {NAV_ITEMS.map(({ href, label, key, match }) => {
            const active = match(pathname);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-2xl px-2 py-1.5 text-xs font-bold transition-colors ${
                  active
                    ? "text-[var(--emerald-ink)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                <span
                  className={`flex items-center justify-center rounded-xl px-4 py-1 transition-colors ${
                    active ? "bg-[var(--emerald-soft)]" : ""
                  }`}
                >
                  <NavIcon itemKey={key} active={active} />
                </span>
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
