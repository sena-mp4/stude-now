"use client";

import { PixelGlobeIcon } from "./PixelIcons";
import { LOCALE_META, SUPPORTED_LOCALES, type Locale } from "@/i18n";
import { useI18n } from "@/i18n/context";
import { loadLocalState } from "@/services/local-store";
import { playSfx } from "@/services/sfx";

interface LanguageSelectorProps {
  compact?: boolean;
  className?: string;
}

export function LanguageSelector({ compact = false, className = "" }: LanguageSelectorProps) {
  const { locale, setLocale, t } = useI18n();

  function handleChange(nextLocale: Locale) {
    const state = loadLocalState();
    playSfx("tap", state.soundEnabled);
    setLocale(nextLocale);
  }

  return (
    <label
      className={`tactile-btn flex min-h-[44px] min-w-0 items-center gap-2 rounded-xl border-[var(--line)] bg-[var(--surface)]/70 px-3 text-xs font-normal text-[var(--ink-soft)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)] hover:text-[var(--ink)] ${
        compact ? "w-full" : ""
      } ${className}`}
    >
      <PixelGlobeIcon className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
      {!compact && (
        <span className="sr-only">{t.common.languageLabel}</span>
      )}
      <select
        aria-label={t.common.languageLabel}
        value={locale}
        onChange={(e) => handleChange(e.target.value as Locale)}
        data-testid="language-selector"
        className="min-h-[40px] min-w-0 flex-1 cursor-pointer bg-transparent pr-1 text-xs font-normal text-[var(--ink)] focus:outline-none"
      >
        {SUPPORTED_LOCALES.map((code) => (
          <option key={code} value={code} className="bg-[var(--surface)] text-[var(--ink)]">
            {LOCALE_META[code].nativeName}
          </option>
        ))}
      </select>
    </label>
  );
}
