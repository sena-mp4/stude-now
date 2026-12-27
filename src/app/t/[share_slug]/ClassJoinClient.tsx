"use client";

import Link from "next/link";
import { MessageCircle, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { loadLocalState } from "@/services/local-store";

interface ClassJoinClientProps {
  shareSlug: string;
  serverClass: {
    id: string;
    title: string;
    areaLabel: string;
    memberCount: number;
  } | null;
  appUrl: string;
}

export function ClassJoinClient({ shareSlug, serverClass, appUrl }: ClassJoinClientProps) {
  const [localMatch, setLocalMatch] = useState<{
    title: string;
    area: string;
  } | null>(null);
  const [joinStatus, setJoinStatus] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    if (serverClass) return;
    const state = loadLocalState();
    const found = state.classes.find((c) => c.shareSlug === shareSlug);
    if (found) {
      setLocalMatch({ title: found.title, area: found.area });
    }
  }, [serverClass, shareSlug]);

  const title = serverClass?.title ?? localMatch?.title ?? null;
  const shareUrl = `${appUrl.replace(/\/$/, "")}/t/${shareSlug}`;
  const whatsappText = title
    ? `Revisão de 2 minutos de ${title} (5 questões antes da prova): ${shareUrl}`
    : `Revisão de 2 minutos da turma (5 questões): ${shareUrl}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

  async function handleJoin() {
    if (!serverClass) {
      setJoinStatus("Modo demonstração local: turma salva apenas neste aparelho.");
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
        setJoinStatus(data.error || "Faça login com Google para entrar na turma.");
      } else {
        setJoinStatus(data.message || "Você entrou na turma.");
      }
    } catch {
      setJoinStatus("Sem conexão para entrar na turma agora.");
    } finally {
      setJoining(false);
    }
  }

  if (!title) {
    return (
      <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 text-center">
        <h1 className="font-serif text-2xl text-[var(--ink)]">Turma não encontrada neste aparelho</h1>
        <p className="text-sm text-[var(--ink-muted)]">
          Este link (<code className="font-mono text-xs">/t/{shareSlug}</code>) não está
          disponível localmente no modo demonstração.
        </p>
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--ink)] px-5 text-sm font-medium text-[var(--paper)]"
        >
          Voltar para o início
        </Link>
      </section>
    );
  }

  return (
    <section className="space-y-5 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6">
      <div className="space-y-1">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--slate)]">
          <Users className="h-4 w-4" aria-hidden="true" />
          Link da turma: /t/{shareSlug}
        </span>
        <h1 className="font-serif text-3xl text-[var(--ink)]">{title}</h1>
        <p className="text-sm text-[var(--ink-muted)]">
          {serverClass
            ? `${serverClass.memberCount} colega(s) participando da revisão · ${serverClass.areaLabel}`
            : "Visualização local da sua disciplina (sem servidor conectado)."}
        </p>
      </div>

      <div className="space-y-2.5">
        <button
          type="button"
          disabled={joining}
          onClick={handleJoin}
          className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--ink)] px-4 text-sm font-medium text-[var(--paper)] disabled:opacity-50"
        >
          {joining ? "Entrando…" : "Entrar na turma"}
        </button>

        <a
          href={whatsappHref}
          target="_blank"
          rel="noreferrer"
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--sage)] bg-[var(--sage-soft)] px-4 text-sm font-medium text-[var(--sage)]"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          Compartilhar no WhatsApp da sala
        </a>

        <Link
          href={`/estudar?area=${localMatch?.area ?? "psicologia"}`}
          className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--paper)] px-4 text-sm text-[var(--ink)]"
        >
          Fazer revisão de 2 minutos
        </Link>
      </div>

      {joinStatus && (
        <p className="rounded-xl bg-[var(--paper)] px-3.5 py-2.5 text-xs text-[var(--ink-muted)]">
          {joinStatus}
        </p>
      )}
    </section>
  );
}
