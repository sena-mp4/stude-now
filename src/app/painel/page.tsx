"use client";

import Link from "next/link";
import { CalendarDays, Inbox, Plus, Share2, Sparkles, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AREAS, getAreaConfig, type AreaId } from "@/config/areas";
import type { StoredQuestion } from "@/domain/question";
import { computeReadiness } from "@/domain/readiness";
import { getEntitlements } from "@/domain/trial";
import {
  buildShareSlug,
  loadLocalState,
  saveLocalState,
  type LocalAppState,
  type LocalClass,
  type PendingMaterial,
} from "@/services/local-store";
import { AppShell } from "@/ui/AppShell";
import { CaptureBox } from "@/ui/CaptureBox";
import { ReadinessRing } from "@/ui/ReadinessRing";
import { StreakBadge } from "@/ui/StreakBadge";

type PainelSection = "capturar" | "turmas" | "pendentes";

export default function PainelPage() {
  const [state, setState] = useState<LocalAppState | null>(null);
  const [section, setSection] = useState<PainelSection>("capturar");
  const [newTitle, setNewTitle] = useState("");
  const [newArea, setNewArea] = useState<AreaId>("psicologia");
  const [newExamDate, setNewExamDate] = useState("");
  const [selectedClassId, setSelectedClassId] = useState<string>("");

  useEffect(() => {
    const loaded = loadLocalState();
    setState(loaded);
    setSelectedClassId(loaded.classes[0]?.id ?? "");
  }, []);

  const entitlements = useMemo(() => {
    if (!state) return null;
    return getEntitlements({ trialStartedAt: state.trialStartedAt });
  }, [state]);

  const activeClass =
    state?.classes.find((c) => c.id === selectedClassId) ?? state?.classes[0] ?? null;

  const pendingCount = useMemo(() => {
    if (!state) return 5;
    const now = Date.now();
    const dueCards = Object.values(state.cards).filter(
      (c) => new Date(c.due).getTime() <= now,
    ).length;
    return Math.max(5, dueCards || state.questions.length || 5);
  }, [state]);

  const readiness = computeReadiness({
    examDate: activeClass?.examDate,
    examLabel: activeClass?.examLabel ?? "P1",
    pendingCount,
    doneToday: state?.answeredToday.count ?? 0,
  });

  function updateState(updater: (prev: LocalAppState) => LocalAppState) {
    setState((prev) => {
      const base = prev ?? loadLocalState();
      const next = updater(base);
      saveLocalState(next);
      return next;
    });
  }

  function handleCreateClass(ev: React.FormEvent) {
    ev.preventDefault();
    const title = newTitle.trim();
    if (!title) return;

    const created: LocalClass = {
      id: `local-${Date.now()}`,
      title,
      area: newArea,
      examDate: newExamDate || null,
      examLabel: "P1",
      shareSlug: buildShareSlug(title),
      isPublicLink: true,
    };

    updateState((prev) => ({
      ...prev,
      classes: [created, ...prev.classes],
    }));
    setSelectedClassId(created.id);
    setNewTitle("");
    setNewExamDate("");
  }

  function handleExamDateChange(classId: string, examDate: string) {
    updateState((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === classId ? { ...c, examDate: examDate || null } : c,
      ),
    }));
  }

  function handleQuestionsGenerated(questions: StoredQuestion[]) {
    updateState((prev) => {
      const seenIds = new Set(prev.questions.map((q) => q.id));
      const seenStems = new Set(
        prev.questions.map((q) => q.stem.trim().toLowerCase().replace(/\s+/g, " ")),
      );
      const fresh = questions.filter((q) => {
        const stemKey = q.stem.trim().toLowerCase().replace(/\s+/g, " ");
        if (seenIds.has(q.id) || seenStems.has(stemKey)) return false;
        seenIds.add(q.id);
        seenStems.add(stemKey);
        return true;
      });
      return {
        ...prev,
        questions: [...fresh, ...prev.questions],
      };
    });
  }

  function handlePendingSaved(material: PendingMaterial) {
    updateState((prev) => ({
      ...prev,
      pendingMaterials: [material, ...prev.pendingMaterials],
    }));
  }

  const classCount = state?.classes.length ?? 0;
  const pendingMaterialsCount = state?.pendingMaterials.length ?? 0;

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="space-y-1">
          <h1 className="font-serif text-3xl tracking-tight text-[var(--ink)]">
            Cadernos e disciplinas
          </h1>
          <p className="text-sm text-[var(--ink-muted)]">
            Envie material da aula, acompanhe a prova e compartilhe a revisão com a turma.
          </p>
        </header>

        {/* KPI / Action Strip */}
        <section className="grid gap-3 md:grid-cols-2">
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-paper)]">
            <ReadinessRing percent={readiness.percent} label={readiness.label} />
            {activeClass && (
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/estudar?area=${activeClass.area}`}
                  className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[var(--ink)] px-4 text-sm font-medium text-[var(--paper)] transition-opacity hover:opacity-90"
                >
                  Estudar agora
                </Link>
                {entitlements?.errorMode && (state?.wrongQuestionIds.length ?? 0) > 0 && (
                  <Link
                    href={`/estudar?area=${activeClass.area}&modo=erradas`}
                    className="flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--terracotta)] bg-[var(--terracotta-soft)] px-3.5 text-xs font-medium text-[var(--terracotta)]"
                  >
                    Só erradas ({state?.wrongQuestionIds.length})
                  </Link>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-paper)]">
            <StreakBadge
              count={state?.streak.count ?? 0}
              freezeAvailable={state?.streak.freezeAvailable ?? true}
            />
            {activeClass && (state?.classes.length ?? 0) > 1 && (
              <label className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                <span>Disciplina ativa</span>
                <select
                  value={activeClass.id}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 text-xs font-medium text-[var(--ink)]"
                >
                  {(state?.classes ?? []).map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </section>

        {/* Contextual Navigation Buttons (not role="tab" to avoid collision with CaptureBox tabs) */}
        <nav
          aria-label="Seções do painel"
          className="flex flex-wrap gap-2 border-b border-[var(--line)] pb-3"
        >
          <button
            type="button"
            aria-pressed={section === "capturar"}
            onClick={() => setSection("capturar")}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-sm font-medium transition-colors ${
              section === "capturar"
                ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]"
                : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink-soft)] hover:text-[var(--ink)]"
            }`}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Capturar material
          </button>

          <button
            type="button"
            aria-pressed={section === "turmas"}
            onClick={() => setSection("turmas")}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-sm font-medium transition-colors ${
              section === "turmas"
                ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]"
                : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink-soft)] hover:text-[var(--ink)]"
            }`}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            Disciplinas e turmas ({classCount})
          </button>

          <button
            type="button"
            aria-pressed={section === "pendentes"}
            onClick={() => setSection("pendentes")}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-sm font-medium transition-colors ${
              section === "pendentes"
                ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]"
                : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink-soft)] hover:text-[var(--ink)]"
            }`}
          >
            <Inbox className="h-4 w-4" aria-hidden="true" />
            Fila pendente{pendingMaterialsCount > 0 ? ` (${pendingMaterialsCount})` : ""}
          </button>
        </nav>

        {/* Section 1: Capture */}
        {section === "capturar" && activeClass && (
          <div className="space-y-4">
            <CaptureBox
              area={activeClass.area}
              classId={activeClass.id}
              audioLocked={entitlements ? !entitlements.audio : false}
              onQuestionsGenerated={handleQuestionsGenerated}
              onPendingSaved={handlePendingSaved}
            />

            {pendingMaterialsCount > 0 && (
              <div className="rounded-xl border border-dashed border-[var(--terracotta)] bg-[var(--terracotta-soft)] px-4 py-3 text-xs text-[var(--ink)]">
                Você tem{" "}
                <button
                  type="button"
                  onClick={() => setSection("pendentes")}
                  className="font-semibold underline underline-offset-2"
                >
                  {pendingMaterialsCount} material(is) na fila local
                </button>
                .
              </div>
            )}
          </div>
        )}

        {/* Section 2: Classes */}
        {section === "turmas" && (
          <section className="space-y-5 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-paper)]">
            <div className="grid gap-3 sm:grid-cols-2">
              {(state?.classes ?? []).map((cls) => {
                const area = getAreaConfig(cls.area);
                const selected = cls.id === activeClass?.id;
                return (
                  <div
                    key={cls.id}
                    className={`rounded-xl border p-4 transition-colors ${
                      selected
                        ? "border-[var(--sage)] bg-[var(--paper)]"
                        : "border-[var(--line)] bg-[var(--paper)]/50"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedClassId(cls.id)}
                        className="min-h-[44px] text-left"
                      >
                        <p className="text-sm font-medium text-[var(--ink)]">{cls.title}</p>
                        <p className="text-xs text-[var(--ink-muted)]">{area.label}</p>
                      </button>

                      <Link
                        href={`/t/${cls.shareSlug}`}
                        className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--slate)] bg-[var(--slate-soft)] px-3 text-xs font-medium text-[var(--slate)]"
                      >
                        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                        /t/{cls.shareSlug}
                      </Link>
                    </div>

                    <label className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
                      <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Data da prova ({cls.examLabel}):</span>
                      <input
                        type="date"
                        value={cls.examDate ?? ""}
                        onChange={(e) => handleExamDateChange(cls.id, e.target.value)}
                        className="min-h-[44px] rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--ink)]"
                      />
                    </label>
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={handleCreateClass}
              className="space-y-3 border-t border-[var(--line)] pt-5"
            >
              <p className="text-xs font-medium text-[var(--ink-muted)]">Nova disciplina</p>
              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Ex.: Neuropsicologia"
                  className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 text-sm text-[var(--ink)]"
                />
                <select
                  value={newArea}
                  onChange={(e) => setNewArea(e.target.value as AreaId)}
                  className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 text-sm text-[var(--ink)]"
                >
                  {AREAS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={newExamDate}
                  onChange={(e) => setNewExamDate(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 text-sm text-[var(--ink)]"
                />
              </div>
              <button
                type="submit"
                className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-4 text-sm font-medium text-[var(--ink)] hover:border-[var(--ink-soft)] sm:w-auto"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Adicionar disciplina
              </button>
            </form>
          </section>
        )}

        {/* Section 3: Pending queue */}
        {section === "pendentes" && (
          <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-paper)]">
            {pendingMaterialsCount === 0 ? (
              <div className="py-6 text-center text-sm text-[var(--ink-muted)]">
                Nenhum material pendente na fila local. Envie um PDF, foto ou anotação na aba{" "}
                <button
                  type="button"
                  onClick={() => setSection("capturar")}
                  className="font-medium text-[var(--ink)] underline underline-offset-2"
                >
                  Capturar material
                </button>
                .
              </div>
            ) : (
              <div className="space-y-2.5">
                {state?.pendingMaterials.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-dashed border-[var(--terracotta)] bg-[var(--terracotta-soft)] px-4 py-3 text-xs"
                  >
                    <p className="font-medium text-[var(--ink)]">{item.label}</p>
                    <p className="mt-0.5 text-[var(--ink-soft)]">{item.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
}
