"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/context";
import { loadLocalState } from "@/services/local-store";
import { playSfx } from "@/services/sfx";
import { PixelMoonIcon, PixelSunIcon } from "./PixelIcons";

const THEME_STORAGE_KEY = "caderno:theme";

interface ThemeToggleProps {
  showLabel?: boolean;
}

export function ThemeToggle({ showLabel = false }: ThemeToggleProps) {
  const { t } = useI18n();
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light") {
      setTheme(saved);
      document.documentElement.setAttribute("data-theme", saved);
      return;
    }

    const current = document.documentElement.getAttribute("data-theme");
    if (current === "dark" || current === "light") {
      setTheme(current);
      return;
    }

    const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
    setTheme(prefersDark ? "dark" : "light");
  }, []);

  function toggle() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    playSfx("tap", loadLocalState().soundEnabled);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore storage errors in restricted contexts
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={theme === "light" ? t.theme.activateDark : t.theme.activateLight}
      className={`tactile-btn flex min-h-[44px] items-center justify-center rounded-xl border-[var(--line)] bg-[var(--surface)]/70 text-[var(--ink-soft)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)] hover:text-[var(--ink)] ${
        showLabel ? "w-full gap-2 px-3 text-xs font-normal" : "min-w-[44px] px-2"
      }`}
    >
      {theme === "light" ? (
        <PixelMoonIcon className="h-5 w-5 shrink-0" />
      ) : (
        <PixelSunIcon className="h-5 w-5 shrink-0" />
      )}
      {showLabel && (
        <span className="truncate">
          {theme === "light" ? t.theme.darkMode : t.theme.lightMode}
        </span>
      )}
    </button>
  );
}
