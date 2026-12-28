import { de } from "./locales/de";
import { en } from "./locales/en";
import { es } from "./locales/es";
import { fr } from "./locales/fr";
import { hi } from "./locales/hi";
import { it } from "./locales/it";
import { ja } from "./locales/ja";
import { ko } from "./locales/ko";
import { ptBR } from "./locales/pt-BR";
import { zhCN } from "./locales/zh-CN";
import {
  LOCALE_META,
  SUPPORTED_LOCALES,
  type Locale,
  type LocaleMeta,
  type PlanTranslation,
  type TranslationDict,
} from "./types";

export {
  LOCALE_META,
  SUPPORTED_LOCALES,
  type Locale,
  type LocaleMeta,
  type PlanTranslation,
  type TranslationDict,
};

export const DEFAULT_LOCALE: Locale = "pt-BR";

export const DICTIONARIES: Record<Locale, TranslationDict> = {
  "pt-BR": ptBR,
  en,
  es,
  fr,
  de,
  it,
  ja,
  ko,
  "zh-CN": zhCN,
  hi,
};

export function isValidLocale(value: unknown): value is Locale {
  return (
    typeof value === "string" &&
    (SUPPORTED_LOCALES as readonly string[]).includes(value)
  );
}

export function normalizeLocale(value?: string | null): Locale {
  if (!value || typeof value !== "string") return DEFAULT_LOCALE;
  const trimmed = value.trim();
  if (isValidLocale(trimmed)) return trimmed;

  const lower = trimmed.toLowerCase().replace(/_/g, "-");
  if (lower.startsWith("pt")) return "pt-BR";
  if (lower.startsWith("zh")) return "zh-CN";
  if (lower.startsWith("en")) return "en";
  if (lower.startsWith("es")) return "es";
  if (lower.startsWith("fr")) return "fr";
  if (lower.startsWith("de")) return "de";
  if (lower.startsWith("it")) return "it";
  if (lower.startsWith("ja")) return "ja";
  if (lower.startsWith("ko")) return "ko";
  if (lower.startsWith("hi")) return "hi";

  return DEFAULT_LOCALE;
}

export function getDictionary(locale: Locale = DEFAULT_LOCALE): TranslationDict {
  return DICTIONARIES[locale] ?? DICTIONARIES[DEFAULT_LOCALE];
}

export function interpolate(
  template: string,
  vars?: Record<string, string | number>,
): string {
  if (!vars) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key) => {
    const val = vars[key];
    return val === undefined ? match : String(val);
  });
}

export function formatLocaleDate(
  isoOrDate: string | Date,
  locale: Locale = DEFAULT_LOCALE,
  timeZone?: string,
): string {
  const date = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) {
    return typeof isoOrDate === "string" ? isoOrDate : "";
  }
  const intl = LOCALE_META[locale]?.intlLocale ?? "pt-BR";
  try {
    return new Intl.DateTimeFormat(intl, {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      ...(timeZone ? { timeZone } : {}),
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function formatLocaleNumber(
  value: number,
  locale: Locale = DEFAULT_LOCALE,
  options?: Intl.NumberFormatOptions,
): string {
  const intl = LOCALE_META[locale]?.intlLocale ?? "pt-BR";
  try {
    return new Intl.NumberFormat(intl, options).format(value);
  } catch {
    return String(value);
  }
}
