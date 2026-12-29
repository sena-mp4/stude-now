"use client";

import Link from "next/link";
import { MessageCircle, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/context";
import { loadLocalState } from "@/services/local-store";
import { safeFetchJson } from "@/services/safe-fetch";
import { playSfx } from "@/services/sfx";

interface ClassJoinClientProps {
  shareSlug: string;
  serverClass: {
    id: string;
    title: string;
    memberCount: number;
  } | null;
  appUrl: string;
}

export function ClassJoinClient({ shareSlug, serverClass, appUrl }: ClassJoinClientProps) {
  const { t, tr } = useI18n();
  const [localMatch, setLocalMatch] = useState<{ title: string } | null>(null);
  const [joinStatus, setJoinStatus] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    if (serverClass) return;
    const state = loadLocalState();
    const found = state.classes.find((c) => c.shareSlug === shareSlug);
    if (found) {
      setLocalMatch({ title: found.title });
    }
  }, [serverClass, shareSlug]);

  const title = serverClass?.title ?? localMatch?.title ?? null;
  const shareUrl = `${appUrl.replace(/\/$/, "")}/t/${shareSlug}`;
  const whatsappText = title
    ? tr(t.classJoin.whatsappText, { title, url: shareUrl })
    : tr(t.classJoin.whatsappFallbackText, { url: shareUrl });
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

  async function handleJoin() {
    playSfx("tap", loadLocalState().soundEnabled);
    if (!serverClass) {
      setJoinStatus(t.classJoin.demoLocalJoinMsg);
      return;
    }

    setJoining(true);
    setJoinStatus(null);
    try {
      const result = await safeFetchJson<{ error?: string; message?: string }>(
        "/api/classes/join",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ shareSlug }),
          timeoutMs: 15_000,
        },
      );
      if (result.ok) {
        setJoinStatus(result.data.message || t.classJoin.joinedSuccess);
      } else if (result.kind === "captive_portal") {
        setJoinStatus(t.resilience.captivePortalError);
      } else if (result.kind === "timeout") {
        setJoinStatus(t.resilience.timeoutError);
      } else if (result.kind === "offline") {
        setJoinStatus(t.classJoin.offlineJoinError);
      } else if (result.status === 404) {
        setJoinStatus(t.resilience.classNotFoundError);
      } else if (result.status === 401) {
        setJoinStatus(result.message || t.classJoin.loginToJoin);
      } else {
        setJoinStatus(result.message || t.resilience.networkError);
      }
    } finally {
      setJoining(false);
    }
  }

  if (!title) {
    return (
      <section className="notebook-card space-y-4 rounded-2xl p-6 text-center">
        <h1 className="font-serif text-2xl font-medium tracking-[-0.015em] text-[var(--ink)]">
          {t.classJoin.notFoundTitle}
        </h1>
        <p className="code-slashed text-sm text-[var(--ink-muted)]">
          {tr(t.classJoin.notFoundDesc, { slug: `/t/${shareSlug}` })}
        </p>
        <Link
          href="/"
          className="tactile-btn btn-primary-sheen inline-flex min-h-[44px] items-center justify-center rounded-xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-5 text-sm font-medium text-white hover:opacity-95"
        >
          {t.classJoin.backHome}
        </Link>
      </section>
    );
  }

  return (
    <section className="notebook-card space-y-5 rounded-2xl p-6">
      <div className="space-y-1.5">
        <span className="code-slashed inline-flex items-center gap-1.5 font-mono text-xs text-[var(--ink-muted)]">
          <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{tr(t.classJoin.classLinkLabel, { slug: shareSlug })}</span>
        </span>
        <h1 className="font-serif text-3xl font-medium tracking-[-0.02em] text-[var(--ink)]">{title}</h1>
        <p className="text-sm text-[var(--ink-muted)]">
          {serverClass
            ? tr(t.classJoin.membersParticipating, { count: serverClass.memberCount })
            : t.classJoin.localClassView}
        </p>
      </div>

      <div className="space-y-2.5">
        <button
          type="button"
          disabled={joining}
          onClick={handleJoin}
          className="tactile-btn btn-primary-sheen flex min-h-[48px] w-full items-center justify-center rounded-xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-4 text-sm font-medium text-white hover:opacity-95 disabled:opacity-50"
        >
          {joining ? t.classJoin.joiningClass : t.classJoin.joinClass}
        </button>

        <a
          href={whatsappHref}
          target="_blank"
          rel="noreferrer"
          className="tactile-btn flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-[var(--line)] bg-[var(--paper)] px-4 text-sm font-medium text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)]"
        >
          <MessageCircle className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
          <span>{t.classJoin.shareWhatsapp}</span>
        </a>

        <Link
          href="/estudar"
          className="tactile-btn flex min-h-[44px] w-full items-center justify-center rounded-xl border-[var(--line)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--ink-soft)] hover:border-[var(--line-strong)] hover:text-[var(--ink)]"
        >
          {t.classJoin.doTwoMinReview}
        </Link>
      </div>

      {joinStatus && (
        <p className="rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5 text-xs font-medium text-[var(--ink-soft)]">
          {joinStatus}
        </p>
      )}
    </section>
  );
}
