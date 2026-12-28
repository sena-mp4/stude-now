"use client";

import { ArrowLeft, FileText, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { useI18n } from "@/i18n/context";

interface LegalPageViewProps {
  doc: "privacy" | "terms";
}

export function LegalPageView({ doc }: LegalPageViewProps) {
  const { t } = useI18n();
  const isPrivacy = doc === "privacy";

  const badge = isPrivacy ? t.legal.privacyBadge : t.legal.termsBadge;
  const title = isPrivacy ? t.legal.privacyTitle : t.legal.termsTitle;
  const subtitle = isPrivacy ? t.legal.privacySubtitle : t.legal.termsSubtitle;
  const sections = isPrivacy ? t.legal.privacySections : t.legal.termsSections;

  const siblingHref = isPrivacy ? "/termos" : "/privacidade";
  const siblingLabel = isPrivacy ? t.legal.readTerms : t.legal.readPrivacy;

  return (
    <article
      className="mx-auto w-full max-w-3xl space-y-6"
      data-testid={isPrivacy ? "legal-privacy-page" : "legal-terms-page"}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[var(--line)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)]"
        >
          <ArrowLeft className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
          <span>{t.legal.backHome}</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={siblingHref}
            className="tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[var(--line)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)]"
          >
            {isPrivacy ? (
              <FileText className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
            )}
            <span>{siblingLabel}</span>
          </Link>

          <Link
            href="/conta"
            className="tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[var(--line)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)]"
          >
            <UserRound className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
            <span>{t.legal.goAccount}</span>
          </Link>
        </div>
      </div>

      <header className="notebook-card space-y-3 rounded-2xl p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--emerald-ink)]">
            {isPrivacy ? (
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{badge}</span>
          </span>

          <span className="font-mono text-xs text-[var(--ink-muted)]">
            {t.legal.lastUpdatedLabel}: {t.legal.lastUpdatedDate}
          </span>
        </div>

        <h1 className="font-serif text-3xl font-medium tracking-[-0.02em] text-[var(--ink)] sm:text-4xl">
          {title}
        </h1>
        <p className="text-sm leading-relaxed text-[var(--ink-soft)] sm:text-base">
          {subtitle}
        </p>
      </header>

      <div className="space-y-3">
        {sections.map((section) => (
          <section
            key={section.title}
            className="notebook-card space-y-2 rounded-2xl p-5"
          >
            <h2 className="text-base font-medium text-[var(--ink)] sm:text-lg">
              {section.title}
            </h2>
            <p className="text-sm leading-relaxed text-[var(--ink-soft)]">
              {section.body}
            </p>
          </section>
        ))}
      </div>
    </article>
  );
}
