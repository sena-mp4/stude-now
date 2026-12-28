"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { loadLocalState, saveLocalState } from "@/services/local-store";
import {
  DEFAULT_LOCALE,
  formatLocaleDate,
  formatLocaleNumber,
  getDictionary,
  interpolate,
  isValidLocale,
  LOCALE_META,
  type Locale,
  type LocaleMeta,
  type TranslationDict,
} from "./index";

export interface I18nContextValue {
  locale: Locale;
  meta: LocaleMeta;
  t: TranslationDict;
  dict: TranslationDict;
  setLocale: (next: Locale) => void;
  tr: (template: string, vars?: Record<string, string | number>) => string;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
  formatDate: (isoOrDate: string | Date) => string;
}

const I18nContext = createContext<I18nContextValue>({
  locale: DEFAULT_LOCALE,
  meta: LOCALE_META[DEFAULT_LOCALE],
  t: getDictionary(DEFAULT_LOCALE),
  dict: getDictionary(DEFAULT_LOCALE),
  setLocale: () => {},
  tr: interpolate,
  formatNumber: (v, opts) => formatLocaleNumber(v, DEFAULT_LOCALE, opts),
  formatDate: (d) => formatLocaleDate(d, DEFAULT_LOCALE),
});

export function I18nProvider({ children }: { children: ReactNode }) {
  // Always start in pt-BR for SSR/first client render to guarantee zero hydration mismatch.
  const [locale, setLocaleState] = useState<Locale>(DEFAULT_LOCALE);

  useEffect(() => {
    const syncFromStore = () => {
      const state = loadLocalState();
      if (isValidLocale(state.locale)) {
        setLocaleState((prev) => (prev === state.locale ? prev : state.locale));
      }
    };

    syncFromStore();
    window.addEventListener("storage", syncFromStore);
    window.addEventListener("studenow:state", syncFromStore);
    return () => {
      window.removeEventListener("storage", syncFromStore);
      window.removeEventListener("studenow:state", syncFromStore);
    };
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = LOCALE_META[locale].htmlLang;
    }
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    if (!isValidLocale(next)) return;
    setLocaleState(next);
    if (typeof document !== "undefined") {
      document.documentElement.lang = LOCALE_META[next].htmlLang;
    }
    const current = loadLocalState();
    saveLocalState({ ...current, locale: next });
  }, []);

  const value = useMemo<I18nContextValue>(() => {
    const dict = getDictionary(locale);
    return {
      locale,
      meta: LOCALE_META[locale],
      t: dict,
      dict,
      setLocale,
      tr: interpolate,
      formatNumber: (val, options) => formatLocaleNumber(val, locale, options),
      formatDate: (isoOrDate) => formatLocaleDate(isoOrDate, locale),
    };
  }, [locale, setLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
