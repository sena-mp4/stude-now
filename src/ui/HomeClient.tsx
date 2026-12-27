"use client";

import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { TRIAL_DAYS } from "@/config/plans";
import type { StoredQuestion } from "@/domain/question";
import { getEntitlements } from "@/domain/trial";
import {
  loadLocalState,
  mergeRemoteStudyData,
  saveLocalState,
  upsertLocalMaterial,
  type LocalAppState,
  type LocalMaterial,
  type PendingMaterial,
} from "@/services/local-store";
import { fetchRemoteStudyData, syncMaterialAndQuestions } from "@/services/sync";
import { CaptureBox } from "./CaptureBox";
import { QuizSession } from "./QuizSession";

const MS_PER_DAY = 86_400_000;

function appendUniqueQuestions(
  existing: StoredQuestion[],
  incoming: StoredQuestion[],
  prepend = false,
): StoredQuestion[] {
  const seenIds = new Set(existing.map((q) => q.id));
  const seenStems = new Set(
    existing.map((q) => q.stem.trim().toLowerCase().replace(/\s+/g, " ")),
  );
  const fresh = incoming.filter((q) => {
    const stemKey = q.stem.trim().toLowerCase().replace(/\s+/g, " ");
    if (seenIds.has(q.id) || seenStems.has(stemKey)) return false;
    seenIds.add(q.id);
    seenStems.add(stemKey);
    return true;
  });
  return prepend ? [...fresh, ...existing] : [...existing, ...fresh];
}

export function HomeClient() {
  const [state, setState] = useState<LocalAppState | null>(null);
  const [activeMaterialId, setActiveMaterialId] = useState<string | null>(null);
  const [activeQuestionIds, setActiveQuestionIds] = useState<string[]>([]);
  const [pendingNotice, setPendingNotice] = useState<LocalMaterial | null>(null);

  useEffect(() => {
    setState(loadLocalState());
    let active = true;
    fetchRemoteStudyData().then((remote) => {
      if (!active || !remote) return;
      setState((prev) => {
        const base = prev ?? loadLocalState();
        const next = mergeRemoteStudyData(base, remote);
        saveLocalState(next);
        return next;
      });
    });
    return () => {
      active = false;
    };
  }, []);

  const updateState = useCallback((updater: (prev: LocalAppState) => LocalAppState) => {
    setState((prev) => {
      const base = prev ?? loadLocalState();
      const next = updater(base);
      saveLocalState(next);
      return next;
    });
  }, []);

  const entitlements = useMemo(() => {
    if (!state) return null;
    const remote = state.remoteProfile;
    if (remote) {
      const derivedTrialStart = new Date(
        new Date(remote.trialEndsAt).getTime() - TRIAL_DAYS * MS_PER_DAY,
      ).toISOString();
      return getEntitlements({
        plan: remote.plan,
        trialStartedAt: derivedTrialStart,
        planEndsAt: remote.planEndsAt,
        creditsUsed: remote.creditsUsed,
      });
    }
    return getEntitlements({ trialStartedAt: state.trialStartedAt });
  }, [state]);

  function handleMaterialReady(material: LocalMaterial, questions: StoredQuestion[]) {
    setPendingNotice(null);
    updateState((prev) => ({
      ...prev,
      materials: upsertLocalMaterial(prev.materials, material),
      questions: appendUniqueQuestions(prev.questions, questions, true),
      pendingMaterials: prev.pendingMaterials.filter(
        (p) =>
          p.id !== material.id &&
          !(material.contentHash && p.contentHash === material.contentHash && p.kind === material.kind),
      ),
    }));
    setActiveMaterialId(material.id);
    setActiveQuestionIds(questions.map((q) => q.id));
    void syncMaterialAndQuestions(material, questions);
  }

  function handleWave2Appended(material: LocalMaterial, newQuestions: StoredQuestion[]) {
    updateState((prev) => ({
      ...prev,
      materials: upsertLocalMaterial(prev.materials, material),
      questions: appendUniqueQuestions(prev.questions, newQuestions, false),
    }));
    if (newQuestions.length > 0) {
      setActiveQuestionIds((prev) => {
        const seen = new Set(prev);
        const extra = newQuestions.map((q) => q.id).filter((id) => !seen.has(id));
        return [...prev, ...extra];
      });
    }
    void syncMaterialAndQuestions(material, newQuestions);
  }

  function handlePendingSaved(material: LocalMaterial, pendingLegacy: PendingMaterial) {
    updateState((prev) => ({
      ...prev,
      materials: upsertLocalMaterial(prev.materials, material),
      pendingMaterials: [pendingLegacy, ...prev.pendingMaterials],
    }));
    setPendingNotice(material);
    void syncMaterialAndQuestions(material, []);
  }

  const activeQueue = useMemo(() => {
    if (!state || !activeMaterialId) return [];
    const byId = new Map(state.questions.map((q) => [q.id, q]));
    const fromIds = activeQuestionIds
      .map((id) => byId.get(id))
      .filter((q): q is StoredQuestion => Boolean(q));
    if (fromIds.length > 0) return fromIds;
    return state.questions.filter((q) => q.materialId === activeMaterialId);
  }, [activeMaterialId, activeQuestionIds, state]);

  const savedMaterialsCount = state?.materials.length ?? 0;

  if (state && activeMaterialId && activeQueue.length > 0) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveMaterialId(null);
              setActiveQuestionIds([]);
            }}
            className="tactile-btn inline-flex min-h-[44px] items-center rounded-2xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] px-4 text-xs font-bold text-[var(--ink)]"
          >
            Enviar outro material
          </button>
          <Link
            href="/estudar"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl px-3 text-xs font-bold text-[var(--emerald-ink)] hover:underline"
          >
            <span>Ver tudo em Estudar</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <QuizSession
          queue={activeQueue}
          state={state}
          onStateChange={updateState}
          sessionKey={activeMaterialId}
          hintsLocked={entitlements ? !entitlements.hints : false}
          onExit={() => {
            setActiveMaterialId(null);
            setActiveQuestionIds([]);
          }}
          exitLabel="Enviar outro material"
          extraCompleteAction={
            <Link
              href="/estudar"
              className="tactile-btn flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] px-4 py-2 text-sm font-bold text-[var(--ink)]"
            >
              <span>Abrir Estudar</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5">
      <header className="space-y-1.5">
        <h1 className="font-serif text-2xl font-semibold text-[var(--ink)] sm:text-3xl">
          Envie seu material
        </h1>
        <p className="text-sm text-[var(--ink-soft)]">
          Cole uma anotação, suba um PDF, tire foto do caderno ou grave um áudio para gerar questões na hora.
        </p>
      </header>

      <CaptureBox
        audioLocked={entitlements ? !entitlements.audio : false}
        onMaterialReady={handleMaterialReady}
        onWave2Appended={handleWave2Appended}
        onPendingSaved={handlePendingSaved}
      />

      {pendingNotice && (
        <section
          className="space-y-3 rounded-3xl border-2 border-[var(--amber)] bg-[var(--amber-soft)]/70 p-4 sm:p-5"
          data-testid="home-pending-card"
        >
          <p className="text-sm font-bold text-[var(--ink)]">
            Material salvo: {pendingNotice.label}
          </p>
          <p className="text-xs text-[var(--ink-soft)]">
            Você pode revisar seus materiais salvos ou testar questões de exemplo agora em Estudar.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/estudar"
              data-testid="home-go-estudar"
              className="tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-4 text-xs font-bold text-white"
            >
              <span>Ir para Estudar</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/estudar?praticar=1"
              className="tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] px-4 text-xs font-bold text-[var(--ink)]"
            >
              <span>Praticar questões de exemplo</span>
            </Link>
          </div>
        </section>
      )}

      {savedMaterialsCount > 0 && !pendingNotice && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-[var(--line)] bg-[var(--surface)] px-4 py-3">
          <span className="flex items-center gap-2 text-xs font-semibold text-[var(--ink-soft)]">
            <BookOpen className="h-4 w-4 text-[var(--emerald-ink)]" aria-hidden="true" />
            {savedMaterialsCount} material(is) salvo(s) em Estudar
          </span>
          <Link
            href="/estudar"
            className="inline-flex min-h-[44px] items-center gap-1 text-xs font-bold text-[var(--emerald-ink)] hover:underline"
          >
            <span>Abrir</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}
