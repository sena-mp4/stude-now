"use client";

import { useEffect, useState } from "react";
import { SketchMoonIcon, SketchSunIcon } from "./SketchIcons";

const THEME_STORAGE_KEY = "caderno:theme";

interface ThemeToggleProps {
  showLabel?: boolean;
}

export function ThemeToggle({ showLabel = false }: ThemeToggleProps) {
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
      aria-label={theme === "light" ? "Ativar modo escuro" : "Ativar modo claro"}
      className={`tactile-btn flex min-h-[44px] items-center justify-center rounded-xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--ink-soft)] ${
        showLabel ? "w-full gap-2.5 px-3 text-xs font-semibold" : "min-w-[44px] px-2"
      }`}
    >
      {theme === "light" ? (
        <SketchMoonIcon className="h-5 w-5 shrink-0" />
      ) : (
        <SketchSunIcon className="h-5 w-5 shrink-0" />
      )}
      {showLabel && <span>{theme === "light" ? "Modo escuro" : "Modo claro"}</span>}
    </button>
  );
}
