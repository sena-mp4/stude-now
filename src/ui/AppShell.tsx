"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useI18n } from "@/i18n/context";
import { loadLocalState, saveLocalState } from "@/services/local-store";
import { playSfx } from "@/services/sfx";
import { LanguageSelector } from "./LanguageSelector";
import { OnboardingModal } from "./OnboardingModal";
import {
  PixelAccountIcon,
  PixelBoltIcon,
  PixelBrandIcon,
  PixelFlameIcon,
  PixelHomeIcon,
  PixelStudyIcon,
  PixelVolumeOffIcon,
  PixelVolumeOnIcon,
} from "./PixelIcons";
import { ThemeToggle } from "./ThemeToggle";
import { showToast, ToastViewport } from "./Toast";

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
  if (itemKey === "home") return <PixelHomeIcon active={active} className="h-6 w-6 shrink-0" />;
  if (itemKey === "study") return <PixelStudyIcon active={active} className="h-6 w-6 shrink-0" />;
  return <PixelAccountIcon active={active} className="h-6 w-6 shrink-0" />;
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

  useEffect(() => {
    const handleOffline = () => {
      showToast({ message: t.resilience.offlineToast, tone: "warning" });
    };
    const handleOnline = () => {
      showToast({ message: t.resilience.backOnlineToast, tone: "success" });
    };
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [t.resilience.backOnlineToast, t.resilience.offlineToast]);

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
    <div className="flex min-h-svh w-full text-[var(--ink)]">
      {!suppressAutoOnboarding && <OnboardingModal />}

      {/* Desktop Sidebar (left navigation rail with strictly 3 nav tabs) */}
      <aside className="hidden w-[244px] shrink-0 border-r border-[var(--line)] bg-[var(--sidebar)] lg:sticky lg:top-0 lg:flex lg:h-svh lg:flex-col lg:justify-between lg:px-4 lg:py-5">
        <div className="space-y-6">
          <Link
            href="/"
            className="flex min-h-[44px] items-center gap-2.5 px-2 font-serif text-[19px] font-medium tracking-[-0.015em] text-[var(--ink)]"
          >
            <PixelBrandIcon className="h-7 w-7 shrink-0" />
            <span>{t.common.brandName}</span>
          </Link>

          <nav className="space-y-1" aria-label={t.nav.primaryAria}>
            {NAV_ITEMS.map(({ href, key, match }) => {
              const active = match(pathname);
              const label = t.nav[key];
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => playSfx("tap", hud.soundEnabled)}
                  className={`relative flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm transition-colors ${
                    active
                      ? "border border-[var(--line)] bg-[var(--surface-raised)] font-medium text-[var(--ink)]"
                      : "border border-transparent font-normal text-[var(--ink-soft)] hover:bg-[var(--surface)] hover:text-[var(--ink)]"
                  }`}
                >
                  {active && (
                    <span
                      className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-[var(--emerald-bright)]"
                      aria-hidden="true"
                    />
                  )}
                  <NavIcon itemKey={key} active={active} />
                  <span className="truncate">{label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-[var(--line)] pt-4">
          <div className="flex items-center justify-between px-2 font-mono text-xs tabular-nums text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <PixelFlameIcon active={hud.count > 0} className="h-4 w-4 shrink-0" />
              <span>{hud.count}d</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <PixelBoltIcon className="h-4 w-4 shrink-0 text-[var(--amber-ink)]" />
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
            className="tactile-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-[var(--line)] bg-[var(--surface)]/70 px-3 text-xs font-normal text-[var(--ink-soft)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)] hover:text-[var(--ink)]"
          >
            {hud.soundEnabled ? (
              <PixelVolumeOnIcon className="h-4 w-4 shrink-0 text-[var(--emerald-ink)]" />
            ) : (
              <PixelVolumeOffIcon className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
            )}
            <span className="truncate">
              {hud.soundEnabled ? t.common.soundOn : t.common.soundOff}
            </span>
          </button>

          <ThemeToggle showLabel />
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-h-svh min-w-0 flex-1 flex-col">
        {/* Mobile Slim Sticky Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--sidebar)] px-3 py-2 sm:px-4 lg:hidden">
          <Link
            href="/"
            className="flex min-h-[44px] min-w-0 items-center gap-2 font-serif text-lg font-medium tracking-[-0.015em] text-[var(--ink)]"
          >
            <PixelBrandIcon className="h-6 w-6 shrink-0" />
            <span className="truncate">{t.common.brandName}</span>
          </Link>

          <div className="flex shrink-0 items-center gap-3 font-mono text-xs tabular-nums text-[var(--ink-soft)]">
            <span
              className="inline-flex items-center gap-1"
              aria-label={`${hud.count} ${hud.count === 1 ? t.common.streakDaySingular : t.common.streakDayPlural}`}
            >
              <PixelFlameIcon active={hud.count > 0} className="h-4 w-4 shrink-0" />
              <span>{hud.count}</span>
            </span>
            <span
              className="hidden items-center gap-1 min-[360px]:inline-flex"
              aria-label={`${hud.xp} ${t.common.xpUnit}`}
            >
              <PixelBoltIcon className="h-4 w-4 shrink-0 text-[var(--amber-ink)]" />
              <span>{hud.xp}</span>
            </span>
            <ThemeToggle />
          </div>
        </header>

        <main className="relative z-0 isolate min-w-0 flex-1 overflow-x-clip px-4 py-6 pb-8 sm:px-6 lg:px-10 lg:py-8">
          {children}
        </main>

        <footer className="border-t border-[var(--line)] px-4 pt-3 pb-24 text-xs text-[var(--ink-muted)] sm:px-6 lg:px-10 lg:pb-8">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <span>{t.common.brandName}</span>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/privacidade"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-2 font-medium underline-offset-4 hover:text-[var(--ink)] hover:underline"
              >
                {t.legal.footerPrivacy}
              </Link>
              <Link
                href="/termos"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-2 font-medium underline-offset-4 hover:text-[var(--ink)] hover:underline"
              >
                {t.legal.footerTerms}
              </Link>
            </div>
          </div>
        </footer>

        {/* Mobile Bottom Tab Bar — Strictly 3 Tabs */}
        <nav
          aria-label={t.nav.bottomAria}
          className="fixed inset-x-0 bottom-0 z-40 isolate [transform:translateZ(0)] grid grid-cols-3 border-t border-[var(--line)] bg-[var(--sidebar)] px-2 pb-[env(safe-area-inset-bottom)] lg:hidden"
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
                className={`relative flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-1 px-1 py-2 text-xs transition-colors ${
                  active
                    ? "font-medium text-[var(--ink)]"
                    : "font-normal text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {active && (
                  <span
                    className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-[var(--emerald-bright)]"
                    aria-hidden="true"
                  />
                )}
                <NavIcon itemKey={key} active={active} />
                <span className="max-w-full truncate leading-none">{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <ToastViewport />
    </div>
  );
}
