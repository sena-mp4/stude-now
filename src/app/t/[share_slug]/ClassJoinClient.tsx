"use client";

import Link from "next/link";
import { MessageCircle, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/context";
import { loadLocalState } from "@/services/local-store";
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
      const res = await fetch("/api/classes/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shareSlug }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!res.ok) {
        setJoinStatus(data.error || t.classJoin.loginToJoin);
      } else {
        setJoinStatus(data.message || t.classJoin.joinedSuccess);
      }
    } catch {
      setJoinStatus(t.classJoin.offlineJoinError);
    } finally {
      setJoining(false);
    }
  }

  if (!title) {
    return (
      <section className="space-y-4 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] p-6 text-center shadow-[var(--shadow-card)]">
        <h1 className="text-2xl font-extrabold text-[var(--ink)]">
          {t.classJoin.notFoundTitle}
        </h1>
        <p className="text-sm font-medium text-[var(--ink-muted)]">
          {tr(t.classJoin.notFoundDesc, { slug: `/t/${shareSlug}` })}
        </p>
        <Link
          href="/"
          className="tactile-btn inline-flex min-h-[46px] items-center justify-center rounded-2xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-5 text-sm font-extrabold text-white"
        >
          {t.classJoin.backHome}
        </Link>
      </section>
    );
  }

  return (
    <section className="space-y-5 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] p-6 shadow-[var(--shadow-card)]">
      <div className="space-y-1.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--cobalt-ink)]">
          <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{tr(t.classJoin.classLinkLabel, { slug: shareSlug })}</span>
        </span>
        <h1 className="text-3xl font-black text-[var(--ink)]">{title}</h1>
        <p className="text-sm font-medium text-[var(--ink-muted)]">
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
          className="tactile-btn flex min-h-[48px] w-full items-center justify-center rounded-2xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-4 text-sm font-extrabold text-white disabled:opacity-50"
        >
          {joining ? t.classJoin.joiningClass : t.classJoin.joinClass}
        </button>

        <a
          href={whatsappHref}
          target="_blank"
          rel="noreferrer"
          className="tactile-btn flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-[var(--cobalt)] border-b-[var(--cobalt-dark)] bg-[var(--cobalt-soft)] px-4 text-sm font-extrabold text-[var(--cobalt-ink)]"
        >
          <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t.classJoin.shareWhatsapp}</span>
        </a>

        <Link
          href="/estudar"
          className="tactile-btn flex min-h-[44px] w-full items-center justify-center rounded-2xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--paper)] px-4 text-sm font-extrabold text-[var(--ink)]"
        >
          {t.classJoin.doTwoMinReview}
        </Link>
      </div>

      {joinStatus && (
        <p className="rounded-2xl bg-[var(--paper)] px-3.5 py-2.5 text-xs font-semibold text-[var(--ink-muted)]">
          {joinStatus}
        </p>
      )}
    </section>
  );
}
