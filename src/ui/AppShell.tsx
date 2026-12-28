"use client";

import { Volume2, VolumeX, Zap } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useI18n } from "@/i18n/context";
import { loadLocalState, saveLocalState } from "@/services/local-store";
import { playSfx } from "@/services/sfx";
import { LanguageSelector } from "./LanguageSelector";
import { MascotCompanion } from "./MascotCompanion";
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
  key: "home" | "study" | "account";
  match: (pathname: string) => boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  {
    href: "/",
    key: "home",
    match: (p) => p === "/",
  },
  {
    href: "/estudar",
    key: "study",
    match: (p) => p.startsWith("/estudar") || p.startsWith("/painel") || p.startsWith("/t/"),
  },
  {
    href: "/conta",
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
  const { t } = useI18n();
  const [hud, setHud] = useState({
    count: 0,
    freezeAvailable: true,
    xp: 0,
    soundEnabled: true,
  });

  useEffect(() => {
    const syncHud = () => {
      const state = loadLocalState();
      setHud({
        count: state.streak.count,
        freezeAvailable: state.streak.freezeAvailable,
        xp: state.xp,
        soundEnabled: state.soundEnabled,
      });
    };

    syncHud();
    window.addEventListener("storage", syncHud);
    window.addEventListener("studenow:state", syncHud);
    return () => {
      window.removeEventListener("storage", syncHud);
      window.removeEventListener("studenow:state", syncHud);
    };
  }, [pathname]);

  function toggleSound() {
    const current = loadLocalState();
    const nextSound = !current.soundEnabled;
    saveLocalState({ ...current, soundEnabled: nextSound });
    if (nextSound) {
      playSfx("tap", true);
    }
  }

  const suppressAutoOnboarding =
    pathname.startsWith("/t/") ||
    pathname.startsWith("/privacidade") ||
    pathname.startsWith("/termos");

  return (
    <div className="flex min-h-dvh w-full text-[var(--ink)]">
      {!suppressAutoOnboarding && <OnboardingModal />}

      {/* Desktop Sidebar (left navigation rail with strictly 3 nav tabs) */}
      <aside className="hidden w-[244px] shrink-0 border-r-2 border-[var(--line)] bg-[var(--surface)]/95 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:justify-between lg:px-4 lg:py-5">
        <div className="space-y-6">
          <Link
            href="/"
            className="flex min-h-[44px] items-center justify-between gap-2 px-2 font-serif text-2xl font-bold tracking-tight text-[var(--ink)]"
          >
            <span className="flex items-center gap-2.5">
              <SketchBrandIcon className="h-8 w-8 shrink-0" />
              <span>{t.common.brandName}</span>
            </span>
            <MascotCompanion mood="idle" size="sm" />
          </Link>

          <nav className="space-y-2" aria-label={t.nav.primaryAria}>
            {NAV_ITEMS.map(({ href, key, match }) => {
              const active = match(pathname);
              const label = t.nav[key];
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => playSfx("tap", hud.soundEnabled)}
                  className={`flex min-h-[48px] items-center gap-3 rounded-2xl border-2 px-3.5 text-sm font-extrabold transition-colors ${
                    active
                      ? "border-[var(--cobalt-accent)] bg-[var(--cobalt-soft)] text-[var(--cobalt-ink)]"
                      : "border-transparent text-[var(--ink-soft)] hover:border-[var(--line)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
                  }`}
                >
                  <NavIcon itemKey={key} active={active} />
                  <span className="truncate">{label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2.5 border-t-2 border-[var(--line)] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-1.5 px-1">
            <StreakBadge
              compact
              count={hud.count}
              freezeAvailable={hud.freezeAvailable}
            />
            <span className="inline-flex min-h-[34px] items-center gap-1 rounded-full border-2 border-[var(--amber)] bg-[var(--amber-soft)] px-2.5 py-0.5 font-mono text-xs font-extrabold text-[var(--amber-ink)]">
              <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {hud.xp} {t.common.xpUnit}
              </span>
            </span>
          </div>

          <LanguageSelector compact />

          <button
            type="button"
            onClick={toggleSound}
            aria-label={t.common.soundToggleAria}
            className="tactile-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--ink)]"
          >
            {hud.soundEnabled ? (
              <Volume2 className="h-4 w-4 shrink-0 text-[var(--emerald-ink)]" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
            )}
            <span className="truncate">
              {hud.soundEnabled ? t.common.soundOn : t.common.soundOff}
            </span>
          </button>

          <ThemeToggle showLabel />
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        {/* Mobile Slim Sticky Top Bar (Strictly compact for 320px/390px viewports) */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b-2 border-[var(--line)] bg-[var(--surface)]/95 px-3 py-2 backdrop-blur-sm sm:px-4 lg:hidden">
          <Link
            href="/"
            className="flex min-h-[44px] min-w-0 items-center gap-2 font-serif text-lg font-bold tracking-tight text-[var(--ink)] sm:text-xl"
          >
            <SketchBrandIcon className="h-6 w-6 shrink-0 sm:h-7 sm:w-7" />
            <span className="truncate">{t.common.brandName}</span>
          </Link>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <StreakBadge
              compact
              count={hud.count}
              freezeAvailable={hud.freezeAvailable}
            />
            <span className="hidden items-center gap-1 rounded-full border-2 border-[var(--amber)] bg-[var(--amber-soft)] px-2.5 py-0.5 font-mono text-xs font-extrabold text-[var(--amber-ink)] min-[360px]:inline-flex">
              <Zap className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{hud.xp}</span>
            </span>
            <ThemeToggle />
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-x-clip px-3 py-5 pb-6 sm:px-6 lg:px-10 lg:py-8 lg:pb-8">
          {children}
        </main>

        <footer className="border-t border-[var(--line)]/80 px-3 pt-3 pb-24 text-xs text-[var(--ink-muted)] sm:px-6 lg:px-10 lg:pb-8">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <span>{t.common.brandName}</span>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/privacidade"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-2 font-bold underline-offset-4 hover:text-[var(--ink)] hover:underline"
              >
                {t.legal.footerPrivacy}
              </Link>
              <Link
                href="/termos"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-2 font-bold underline-offset-4 hover:text-[var(--ink)] hover:underline"
              >
                {t.legal.footerTerms}
              </Link>
            </div>
          </div>
        </footer>

        {/* Mobile Bottom Tab Bar — Strictly 3 Tabs */}
        <nav
          aria-label={t.nav.bottomAria}
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t-2 border-[var(--line)] bg-[var(--surface)]/95 px-1.5 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm lg:hidden"
        >
          {NAV_ITEMS.map(({ href, key, match }) => {
            const active = match(pathname);
            const label = t.nav[key];
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                onClick={() => playSfx("tap", hud.soundEnabled)}
                className={`relative flex min-h-[60px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 text-xs font-extrabold transition-colors ${
                  active
                    ? "text-[var(--cobalt-ink)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                <span
                  className={`flex items-center justify-center rounded-xl px-3.5 py-1 transition-colors ${
                    active ? "bg-[var(--cobalt-soft)]" : ""
                  }`}
                >
                  <NavIcon itemKey={key} active={active} />
                </span>
                <span className="max-w-full truncate leading-snug">{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
