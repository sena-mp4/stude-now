"use client";

import Link from "next/link";
import { CalendarDays, Plus, Share2, Users } from "lucide-react";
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
import { CaptureBox } from "@/ui/CaptureBox";
import { ReadinessRing } from "@/ui/ReadinessRing";
import { StreakBadge } from "@/ui/StreakBadge";
import { ThemeToggle } from "@/ui/ThemeToggle";

export default function PainelPage() {
  const [state, setState] = useState<LocalAppState | null>(null);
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
      const seenStems = new Set(prev.questions.map((q) => q.stem.trim().toLowerCase().replace(/\s+/g, " ")));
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

  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl space-y-6 px-5 py-6">
      <header className="flex items-center justify-between gap-2">
        <Link href="/" className="font-serif text-lg font-medium text-[var(--ink)]">
          Caderno Cobrador
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/conta"
            className="flex min-h-[44px] items-center rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--ink)]"
          >
            Conta
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <ReadinessRing percent={readiness.percent} label={readiness.label} />
          {activeClass && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                href={`/estudar?area=${activeClass.area}`}
                className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[var(--ink)] px-3 text-xs font-medium text-[var(--paper)]"
              >
                Estudar agora
              </Link>
              {entitlements?.errorMode && (state?.wrongQuestionIds.length ?? 0) > 0 && (
                <Link
                  href={`/estudar?area=${activeClass.area}&modo=erradas`}
                  className="flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--terracotta)] bg-[var(--terracotta-soft)] px-3 text-xs font-medium text-[var(--terracotta)]"
                >
                  Só erradas ({state?.wrongQuestionIds.length})
                </Link>
              )}
            </div>
          )}
        </div>

        <StreakBadge
          count={state?.streak.count ?? 0}
          freezeAvailable={state?.streak.freezeAvailable ?? true}
        />
      </section>

      {activeClass && (
        <CaptureBox
          area={activeClass.area}
          classId={activeClass.id}
          audioLocked={entitlements ? !entitlements.audio : false}
          onQuestionsGenerated={handleQuestionsGenerated}
          onPendingSaved={handlePendingSaved}
        />
      )}

      <section className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl text-[var(--ink)]">Disciplinas e turmas</h2>
          <Users className="h-4 w-4 text-[var(--slate)]" aria-hidden="true" />
        </div>

        <div className="space-y-2.5">
          {(state?.classes ?? []).map((cls) => {
            const area = getAreaConfig(cls.area);
            const selected = cls.id === activeClass?.id;
            return (
              <div
                key={cls.id}
                className={`rounded-xl border p-3.5 ${
                  selected ? "border-[var(--sage)] bg-[var(--paper)]" : "border-[var(--line)]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedClassId(cls.id)}
                    className="text-left"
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

                <label className="mt-3 flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Data da prova ({cls.examLabel}):</span>
                  <input
                    type="date"
                    value={cls.examDate ?? ""}
                    onChange={(e) => handleExamDateChange(cls.id, e.target.value)}
                    className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--ink)]"
                  />
                </label>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleCreateClass} className="space-y-2.5 border-t border-[var(--line)] pt-4">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--ink-muted)]">
            Nova disciplina
          </p>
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
            className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-4 text-sm font-medium text-[var(--ink)] hover:border-[var(--ink-soft)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Adicionar disciplina
          </button>
        </form>
      </section>

      {(state?.pendingMaterials.length ?? 0) > 0 && (
        <section className="space-y-2.5 rounded-2xl border border-dashed border-[var(--terracotta)] bg-[var(--terracotta-soft)] p-5">
          <h2 className="text-sm font-medium text-[var(--ink)]">
            Fila de materiais pendentes ({state?.pendingMaterials.length})
          </h2>
          {state?.pendingMaterials.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 text-xs"
            >
              <p className="font-medium text-[var(--ink)]">{item.label}</p>
              <p className="text-[var(--ink-muted)]">{item.reason}</p>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
