"use client";

import {
  PixelCameraIcon,
  PixelMicIcon,
  PixelNoteIcon,
  PixelPdfIcon,
  PixelStopIcon,
} from "./PixelIcons";
import { useEffect, useRef, useState } from "react";
import type { AreaId } from "@/config/areas";
import type { StoredQuestion } from "@/domain/question";
import { useI18n } from "@/i18n/context";
import { startAudioRecorder } from "@/services/audio";
import { sha256Hex } from "@/services/hash";
import { compressImageToWebP } from "@/services/image";
import { loadLocalState, type LocalMaterial, type PendingMaterial } from "@/services/local-store";
import {
  MAX_CAPTURE_TEXT_CHARS,
  saveMaterialSource,
  splitTextIntoChunks,
} from "@/services/material-source-cache";
import { extractPdfText, MIN_PDF_TEXT_CHARS } from "@/services/pdf";
import { safeFetchJson } from "@/services/safe-fetch";
import { playSfx } from "@/services/sfx";
import {
  isTurnstileEnabled,
  obtainTurnstileToken,
  resetTurnstile,
  teardownTurnstile,
  warmTurnstile,
} from "@/services/turnstile-client";

type CaptureMode = "nota" | "pdf" | "foto" | "audio";

interface CaptureBoxProps {
  area?: AreaId;
  classId?: string;
  audioLocked?: boolean;
  onMaterialReady: (material: LocalMaterial, questions: StoredQuestion[]) => void;
  onWave2Appended?: (material: LocalMaterial, newQuestions: StoredQuestion[]) => void;
  onPendingSaved: (material: LocalMaterial, pendingLegacy: PendingMaterial) => void;
  getWave2Signal?: () => AbortSignal | undefined;
}

export function CaptureBox({
  area = "psicologia",
  classId = "local-psico-1",
  audioLocked = false,
  onMaterialReady,
  onWave2Appended,
  onPendingSaved,
  getWave2Signal,
}: CaptureBoxProps) {
  const { locale, t, tr } = useI18n();
  const [mode, setMode] = useState<CaptureMode>("nota");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaderStep, setLoaderStep] = useState<0 | 1>(0);
  const [recording, setRecording] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [canRetryNote, setCanRetryNote] = useState(false);
  const submittingRef = useRef(false);
  const recorderRef = useRef<{
    stop: () => Promise<{ mime: string; base64: string; blob: Blob }>;
    cancel: () => void;
  } | null>(null);

  const turnstileHostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!busy) {
      setLoaderStep(0);
      return;
    }
    const timer = window.setTimeout(() => {
      setLoaderStep(1);
    }, 1250);
    return () => window.clearTimeout(timer);
  }, [busy]);

  useEffect(() => {
    const host = turnstileHostRef.current;
    warmTurnstile(host);
    return () => {
      teardownTurnstile(host);
      recorderRef.current?.cancel();
      recorderRef.current = null;
    };
  }, []);

  async function dispatchWaves(payload: {
    contentHash: string;
    label: string;
    kind: CaptureMode;
    text?: string;
    chunks?: string[];
    inline?: { mime: string; base64: string };
  }) {
    if (submittingRef.current) return false;
    submittingRef.current = true;
    setBusy(true);
    setLoaderStep(0);
    setCanRetryNote(false);
    setStatus(t.capture.preparingStatus);

    const materialId = crypto.randomUUID();
    const generationId = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const excerpt = payload.text ? payload.text.trim().slice(0, 240) : undefined;
    const chunks =
      payload.chunks ??
      (payload.text ? splitTextIntoChunks(payload.text, MAX_CAPTURE_TEXT_CHARS) : []);
    const baseBody = {
      generationId,
      contentHash: payload.contentHash,
      area,
      locale,
      classId,
      text: payload.text,
      inline: payload.inline,
    };

    const savePendingLocally = (reason: string, statusMessage: string) => {
      const pendingMaterial: LocalMaterial = {
        id: materialId,
        classId,
        kind: payload.kind,
        label: payload.label,
        contentHash: payload.contentHash,
        excerpt,
        questionIds: [],
        status: "pending",
        pendingReason: reason,
        createdAt,
      };
      const pendingLegacy: PendingMaterial = {
        id: materialId,
        classId,
        area,
        kind: payload.kind,
        label: payload.label,
        contentHash: payload.contentHash,
        text: payload.text?.slice(0, 4000),
        reason,
        createdAt,
      };
      if (chunks.length > 0 || payload.inline) {
        saveMaterialSource({
          materialId,
          contentHash: payload.contentHash,
          kind: payload.kind,
          label: payload.label,
          area,
          classId,
          chunks,
          inline: payload.inline,
          nextBatchIndex: 1,
        });
      }
      onPendingSaved(pendingMaterial, pendingLegacy);
      setStatus(statusMessage);
    };

    try {
      const turnstileToken1 = await obtainTurnstileToken(turnstileHostRef.current);
      if (
        isTurnstileEnabled() &&
        (typeof navigator === "undefined" || navigator.onLine !== false) &&
        !turnstileToken1
      ) {
        setStatus(
          "Não foi possível validar a verificação anti-bot. Recarregue a página ou desative o bloqueador de anúncios.",
        );
        setCanRetryNote(payload.kind === "nota");
        return false;
      }

      type GeneratePayload = {
        mode?: string;
        questions?: Array<Omit<StoredQuestion, "id" | "area">>;
        error?: string;
        reason?: string;
      };

      const fetch1 = await safeFetchJson<GeneratePayload>("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        timeoutMs: 35_000,
        body: JSON.stringify({
          ...baseBody,
          wave: 1,
          ...(turnstileToken1 ? { turnstileToken: turnstileToken1 } : {}),
        }),
      });

      if (!fetch1.ok) {
        if (fetch1.kind === "captive_portal") {
          setStatus(t.resilience.captivePortalError);
          setCanRetryNote(payload.kind === "nota");
          return false;
        }
        if (fetch1.kind === "timeout") {
          setStatus(t.resilience.timeoutError);
          setCanRetryNote(payload.kind === "nota");
          return false;
        }
        if (fetch1.kind === "offline") {
          savePendingLocally(t.capture.offlineReason, t.capture.offlineSavedStatus);
          setCanRetryNote(payload.kind === "nota");
          return false;
        }
        if (fetch1.kind === "network" || fetch1.kind === "invalid_json") {
          setStatus(t.resilience.networkError);
          setCanRetryNote(payload.kind === "nota");
          return false;
        }

        const statusCode = fetch1.status ?? 0;
        const serverErr = fetch1.data?.error || fetch1.message;

        if (statusCode === 401) {
          setStatus(t.resilience.sessionExpiredNoteKept);
          return false;
        }
        if (statusCode === 400 || statusCode === 403 || statusCode === 422) {
          setStatus(serverErr || t.capture.tempFailReason);
          return false;
        }
        if (statusCode === 503) {
          savePendingLocally(t.resilience.aiOutageError, t.resilience.aiOutageError);
          setCanRetryNote(payload.kind === "nota");
          return false;
        }

        const reason =
          statusCode === 402
            ? t.capture.limitReachedReason
            : serverErr || t.capture.tempFailReason;
        savePendingLocally(reason, tr(t.capture.savedLocallyStatus, { reason }));
        setCanRetryNote(payload.kind === "nota" && statusCode >= 500);
        return false;
      }

      const data1 = fetch1.data;

      if (data1.mode === "demo") {
        savePendingLocally(
          t.capture.demoModeReason,
          tr(t.capture.savedLocallyStatus, { reason: t.capture.demoModeReason }),
        );
        return;
      }

      const firstBatch: StoredQuestion[] = (data1.questions ?? []).map((q) => ({
        ...q,
        id: crypto.randomUUID(),
        area,
        classId,
        materialId,
        contentHash: payload.contentHash,
        sourceLabel: payload.label,
      }));

      if (firstBatch.length === 0) {
        setStatus(t.capture.noQuestionsGenerated);
        return;
      }

      const wave1Material: LocalMaterial = {
        id: materialId,
        classId,
        kind: payload.kind,
        label: payload.label,
        contentHash: payload.contentHash,
        excerpt,
        questionIds: firstBatch.map((q) => q.id),
        status: "partial",
        createdAt,
      };

      saveMaterialSource({
        materialId,
        contentHash: payload.contentHash,
        kind: payload.kind,
        label: payload.label,
        area,
        classId,
        chunks,
        inline: payload.inline,
        nextBatchIndex: 1,
      });

      onMaterialReady(wave1Material, firstBatch);
      setStatus(tr(t.capture.wave1ReadyStatus, { count: firstBatch.length }));

      const wave2Signal = getWave2Signal?.();
      if (wave2Signal?.aborted) {
        return;
      }

      const fetch2 = await safeFetchJson<GeneratePayload>("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: wave2Signal,
        timeoutMs: 35_000,
        body: JSON.stringify({
          ...baseBody,
          wave: 2,
        }),
      });
      if (wave2Signal?.aborted) {
        return;
      }
      if (fetch2.ok) {
        const secondBatch: StoredQuestion[] = (fetch2.data.questions ?? []).map((q) => ({
          ...q,
          id: crypto.randomUUID(),
          area,
          classId,
          materialId,
          contentHash: payload.contentHash,
          sourceLabel: payload.label,
        }));
        const readyMaterial: LocalMaterial = {
          ...wave1Material,
          questionIds: [...firstBatch, ...secondBatch].map((q) => q.id),
          status: "ready",
        };
        onWave2Appended?.(readyMaterial, secondBatch);
        setStatus(
          tr(t.capture.wave2AddedStatus, {
            count: firstBatch.length + secondBatch.length,
          }),
        );
      } else {
        setStatus(
          tr(t.capture.wave2UnavailableStatus, { count: firstBatch.length }),
        );
      }
    } catch {
      savePendingLocally(t.capture.offlineReason, t.capture.offlineSavedStatus);
      setCanRetryNote(payload.kind === "nota");
      return false;
    } finally {
      resetTurnstile();
      submittingRef.current = false;
      setBusy(false);
    }
  }

  async function handleNoteSubmit() {
    if (submittingRef.current || busy) return;
    const trimmed = note.trim();
    if (!trimmed) return;
    playSfx("tap", loadLocalState().soundEnabled);
    const chunks = splitTextIntoChunks(trimmed, MAX_CAPTURE_TEXT_CHARS);
    if (chunks.length === 0) return;
    const hash = await sha256Hex(trimmed);
    const ok = await dispatchWaves({
      contentHash: hash,
      label: tr(t.capture.noteLabelPrefix, { snippet: trimmed.slice(0, 28) }),
      kind: "nota",
      text: chunks[0],
      chunks,
    });
    if (ok !== false) {
      setNote("");
      setCanRetryNote(false);
    }
  }

  async function handlePdfFile(file: File | undefined) {
    if (!file) return;
    playSfx("tap", loadLocalState().soundEnabled);
    setBusy(true);
    setLoaderStep(0);
    setStatus(t.capture.readingPdfStatus);
    try {
      const rawText = await extractPdfText(file);
      const trimmed = rawText.trim();
      if (!trimmed || trimmed.length < MIN_PDF_TEXT_CHARS) {
        setStatus(t.capture.scannedPdfError);
        setBusy(false);
        return;
      }
      const chunks = splitTextIntoChunks(trimmed, MAX_CAPTURE_TEXT_CHARS);
      if (chunks.length === 0) {
        setStatus(t.capture.scannedPdfError);
        setBusy(false);
        return;
      }
      const hash = await sha256Hex(trimmed);
      await dispatchWaves({
        contentHash: hash,
        label: file.name,
        kind: "pdf",
        text: chunks[0],
        chunks,
      });
    } catch {
      setStatus(t.capture.pdfReadError);
      setBusy(false);
    }
  }

  async function handleImageFile(file: File | undefined) {
    if (!file) return;
    playSfx("tap", loadLocalState().soundEnabled);
    setBusy(true);
    setLoaderStep(0);
    setStatus(t.capture.preparingPhotoStatus);
    try {
      const compressed = await compressImageToWebP(file, 1280, 0.8);
      const buf = await compressed.blob.arrayBuffer();
      const hash = await sha256Hex(buf);
      await dispatchWaves({
        contentHash: hash,
        label: file.name,
        kind: "foto",
        inline: { mime: compressed.mime, base64: compressed.base64 },
      });
    } catch {
      setStatus(t.capture.photoReadError);
      setBusy(false);
    }
  }

  async function handleAudioToggle() {
    if (audioLocked) return;
    playSfx("tap", loadLocalState().soundEnabled);
    if (recording && recorderRef.current) {
      setRecording(false);
      try {
        const result = await recorderRef.current.stop();
        recorderRef.current = null;
        const buf = await result.blob.arrayBuffer();
        const hash = await sha256Hex(buf);
        await dispatchWaves({
          contentHash: hash,
          label: t.capture.audioMaterialLabel,
          kind: "audio",
          inline: { mime: result.mime, base64: result.base64 },
        });
      } catch {
        recorderRef.current = null;
        setStatus(t.capture.tempFailReason);
      }
      return;
    }

    try {
      const handle = await startAudioRecorder(async (result) => {
        setRecording(false);
        recorderRef.current = null;
        const buf = await result.blob.arrayBuffer();
        const hash = await sha256Hex(buf);
        await dispatchWaves({
          contentHash: hash,
          label: t.capture.audioMaterialLabel,
          kind: "audio",
          inline: { mime: result.mime, base64: result.base64 },
        });
      });
      recorderRef.current = handle;
      setRecording(true);
      setStatus(t.capture.recordingStatus);
    } catch {
      setStatus(t.capture.noMicError);
    }
  }

  const loaderTitle = loaderStep === 0 ? t.capture.loaderReading : t.capture.loaderBuilding;
  const noteLength = note.trim().length;
  const noteReady = noteLength >= 25;
  const noteProgress = Math.min(100, Math.round((noteLength / 25) * 100));

  return (
    <section
      onFocus={() => warmTurnstile(turnstileHostRef.current)}
      className="notebook-card relative isolate z-0 overflow-hidden space-y-4 rounded-2xl p-5 sm:p-6"
    >
      <span
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[var(--emerald)]/60"
        aria-hidden="true"
      />
      <div
        className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--line)] bg-[var(--paper)] p-1 sm:grid-cols-4"
        role="tablist"
        aria-label={t.capture.materialTypeAria}
      >
        {(
          [
            { id: "nota", label: t.capture.tabs.nota, Icon: PixelNoteIcon },
            { id: "pdf", label: t.capture.tabs.pdf, Icon: PixelPdfIcon },
            { id: "foto", label: t.capture.tabs.foto, Icon: PixelCameraIcon },
            { id: "audio", label: t.capture.tabs.audio, Icon: PixelMicIcon },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = mode === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={busy}
              onClick={() => {
                playSfx("tap", loadLocalState().soundEnabled);
                if (mode !== id) {
                  setStatus(null);
                  setDragging(false);
                }
                setMode(id);
              }}
              className={`flex min-h-[44px] min-w-0 items-center justify-center gap-2 rounded-lg border px-2 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                active
                  ? "border-[var(--line)] bg-[var(--surface-raised)] font-medium text-[var(--ink)] shadow-[var(--shadow-paper)]"
                  : "border-transparent font-normal text-[var(--ink-muted)] hover:text-[var(--ink)]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {busy ? (
        <div
          data-testid="capture-loader"
          role="status"
          aria-live="polite"
          className="flex flex-col items-center justify-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-4 py-8 text-center"
        >
          <span
            className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--line-strong)] border-t-[var(--emerald)]"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="text-sm font-medium text-[var(--ink)]">{loaderTitle}</p>
            <p className="text-xs text-[var(--ink-soft)]">{t.capture.loaderHint}</p>
          </div>
        </div>
      ) : (
        <>
          {mode === "nota" && (
            <div className="space-y-3">
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !busy && noteReady) {
                    e.preventDefault();
                    void handleNoteSubmit();
                  }
                }}
                rows={5}
                placeholder={t.capture.notePlaceholder}
                className="min-h-[132px] w-full rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 text-[15px] leading-relaxed text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--emerald)] focus:outline-none sm:min-h-[184px]"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
                    {noteLength > 0
                      ? tr(t.capture.charCount, { count: noteLength })
                      : t.capture.minChars}
                  </span>
                  {noteLength > 0 && !noteReady && (
                    <span
                      className="h-1 w-14 overflow-hidden rounded-full bg-[var(--paper-elevated)]"
                      aria-hidden="true"
                    >
                      <span
                        className="block h-full rounded-full bg-[var(--emerald)] transition-[width] duration-150"
                        style={{ width: `${noteProgress}%` }}
                      />
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  disabled={busy || !noteReady}
                  onClick={handleNoteSubmit}
                  aria-label={t.capture.createQuestions}
                  className={`tactile-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-5 py-2 text-sm font-medium sm:w-auto ${
                    noteReady
                      ? "btn-primary-sheen border-[var(--emerald-dark)] bg-[var(--emerald)] text-white hover:opacity-95"
                      : "cursor-not-allowed border-[var(--line)] bg-[var(--paper-elevated)] text-[var(--ink-muted)]"
                  }`}
                >
                  <span>{t.capture.createQuestions}</span>
                  {noteReady && (
                    <kbd
                      aria-hidden="true"
                      className="kbd-cap hidden border-white/25 bg-white/10 text-white/90 shadow-none sm:inline-flex"
                    >
                      Ctrl↵
                    </kbd>
                  )}
                </button>
              </div>
            </div>
          )}

          {mode === "pdf" && (
            <label
              onClick={() => playSfx("tap", loadLocalState().soundEnabled)}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) void handlePdfFile(file);
              }}
              className={`group flex min-h-[148px] cursor-pointer flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed px-4 py-7 text-center transition-colors focus-within:border-[var(--emerald)] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--emerald)] ${
                dragging
                  ? "border-[var(--emerald)] bg-[var(--emerald-soft)]/50"
                  : "border-[var(--line-strong)] bg-[var(--paper)] hover:border-[var(--emerald)] hover:bg-[var(--emerald-soft)]/30"
              }`}
            >
              <PixelPdfIcon className="h-7 w-7 text-[var(--ink-soft)] transition-colors group-hover:text-[var(--emerald-ink)]" />
              <span className="text-sm font-medium text-[var(--ink)]">{t.capture.choosePdf}</span>
              <input
                type="file"
                accept="application/pdf"
                className="sr-only"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.currentTarget.value = "";
                  void handlePdfFile(file);
                }}
              />
            </label>
          )}

          {mode === "foto" && (
            <label
              onClick={() => playSfx("tap", loadLocalState().soundEnabled)}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) void handleImageFile(file);
              }}
              className={`group flex min-h-[148px] cursor-pointer flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed px-4 py-7 text-center transition-colors focus-within:border-[var(--emerald)] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--emerald)] ${
                dragging
                  ? "border-[var(--emerald)] bg-[var(--emerald-soft)]/50"
                  : "border-[var(--line-strong)] bg-[var(--paper)] hover:border-[var(--emerald)] hover:bg-[var(--emerald-soft)]/30"
              }`}
            >
              <PixelCameraIcon className="h-7 w-7 text-[var(--ink-soft)] transition-colors group-hover:text-[var(--emerald-ink)]" />
              <span className="text-sm font-medium text-[var(--ink)]">{t.capture.photoPrompt}</span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.currentTarget.value = "";
                  void handleImageFile(file);
                }}
              />
            </label>
          )}

          {mode === "audio" && (
            <div className="space-y-2">
              {audioLocked ? (
                <a
                  href="/conta#plans"
                  className="flex min-h-[52px] w-full items-center justify-center rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--paper)] px-4 py-3 text-center text-xs font-medium text-[var(--ink-soft)] hover:border-[var(--emerald)] hover:text-[var(--ink)]"
                >
                  {t.capture.audioLocked}
                </a>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleAudioToggle}
                  className={`tactile-btn flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium ${
                    recording
                      ? "border-[var(--coral)] bg-[var(--coral-soft)] text-[var(--coral-ink)]"
                      : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)]"
                  }`}
                >
                  {recording ? (
                    <>
                      <span
                        className="h-2 w-2 rounded-full bg-[var(--coral)]"
                        aria-hidden="true"
                      />
                      <PixelStopIcon className="h-4 w-4" />
                      <span>{t.capture.stopRecording}</span>
                    </>
                  ) : (
                    <>
                      <PixelMicIcon className="h-5 w-5 text-[var(--coral-ink)]" />
                      <span>{t.capture.recordAudio}</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </>
      )}

      {isTurnstileEnabled() && (
        <div
          ref={turnstileHostRef}
          data-testid="turnstile-host"
          className="relative z-0 flex w-full max-w-full justify-center overflow-hidden empty:hidden"
        />
      )}

      {status && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5 text-xs font-medium text-[var(--ink-soft)]"
          data-testid="capture-status"
        >
          <p className="min-w-0 flex-1">{status}</p>
          {canRetryNote && mode === "nota" && !busy && noteReady && (
            <button
              type="button"
              onClick={() => void handleNoteSubmit()}
              data-testid="capture-retry-btn"
              className="tactile-btn inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-raised)]"
            >
              {t.resilience.retryButton}
            </button>
          )}
        </div>
      )}

      <p className="text-center text-xs text-[var(--ink-muted)]">
        {t.capture.privacyWarning}
      </p>
    </section>
  );
}
