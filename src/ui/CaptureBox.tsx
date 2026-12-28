"use client";

import {
  PixelCameraIcon,
  PixelMicIcon,
  PixelNoteIcon,
  PixelPdfIcon,
  PixelStopIcon,
} from "./PixelIcons";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AreaId } from "@/config/areas";
import type { StoredQuestion } from "@/domain/question";
import { useI18n } from "@/i18n/context";
import { startAudioRecorder } from "@/services/audio";
import { sha256Hex } from "@/services/hash";
import { compressImageToWebP } from "@/services/image";
import { loadLocalState, type LocalMaterial, type PendingMaterial } from "@/services/local-store";
import { extractPdfText, MIN_PDF_TEXT_CHARS } from "@/services/pdf";
import { playSfx } from "@/services/sfx";
import { MascotCompanion } from "./MascotCompanion";

type CaptureMode = "nota" | "pdf" | "foto" | "audio";

interface TurnstileInstance {
  render: (container: HTMLElement, options: Record<string, unknown>) => string;
  execute: (widgetId: string) => void;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileInstance;
  }
}

const TURNSTILE_SITE_KEY = (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "").trim();
const TURNSTILE_SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const TURNSTILE_TIMEOUT_MS = 1200;

interface CaptureBoxProps {
  area?: AreaId;
  classId?: string;
  audioLocked?: boolean;
  onMaterialReady: (material: LocalMaterial, questions: StoredQuestion[]) => void;
  onWave2Appended?: (material: LocalMaterial, newQuestions: StoredQuestion[]) => void;
  onPendingSaved: (material: LocalMaterial, pendingLegacy: PendingMaterial) => void;
}

export function CaptureBox({
  area = "psicologia",
  classId = "local-psico-1",
  audioLocked = false,
  onMaterialReady,
  onWave2Appended,
  onPendingSaved,
}: CaptureBoxProps) {
  const { locale, t, tr } = useI18n();
  const [mode, setMode] = useState<CaptureMode>("nota");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaderStep, setLoaderStep] = useState<0 | 1>(0);
  const [recording, setRecording] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const recorderRef = useRef<{
    stop: () => Promise<{ mime: string; base64: string; blob: Blob }>;
    cancel: () => void;
  } | null>(null);

  const turnstileHostRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);
  const turnstileCallbacksRef = useRef<{
    resolve: (token: string | undefined) => void;
  } | null>(null);
  const turnstileWarmAttemptedRef = useRef(false);
  const turnstileScriptFailedRef = useRef(false);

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
    return () => {
      const widgetId = turnstileWidgetIdRef.current;
      if (widgetId && typeof window !== "undefined" && window.turnstile) {
        try {
          window.turnstile.remove(widgetId);
        } catch {
          // ignore cleanup error
        }
      }
      turnstileWidgetIdRef.current = null;
      if (turnstileCallbacksRef.current) {
        turnstileCallbacksRef.current.resolve(undefined);
        turnstileCallbacksRef.current = null;
      }
    };
  }, []);

  const ensureTurnstileScript = useCallback(async (): Promise<TurnstileInstance | null> => {
    if (typeof window === "undefined" || !TURNSTILE_SITE_KEY) return null;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return null;
    if (window.turnstile) {
      turnstileScriptFailedRef.current = false;
      return window.turnstile;
    }
    if (turnstileScriptFailedRef.current) return null;

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${TURNSTILE_SCRIPT_SRC}"]`,
    );
    if (existing?.dataset.turnstileFailed === "1") {
      turnstileScriptFailedRef.current = true;
      return null;
    }
    if (existing?.dataset.turnstileLoaded === "1") {
      return window.turnstile ?? null;
    }

    return await new Promise<TurnstileInstance | null>((resolve) => {
      let settled = false;
      const finish = (api: TurnstileInstance | null) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve(api);
      };

      const timer = window.setTimeout(() => {
        if (!window.turnstile) {
          turnstileScriptFailedRef.current = true;
        }
        finish(window.turnstile ?? null);
      }, TURNSTILE_TIMEOUT_MS);

      if (existing) {
        existing.addEventListener(
          "load",
          () => {
            existing.dataset.turnstileLoaded = "1";
            delete existing.dataset.turnstileFailed;
            turnstileScriptFailedRef.current = false;
            finish(window.turnstile ?? null);
          },
          { once: true },
        );
        existing.addEventListener(
          "error",
          () => {
            existing.dataset.turnstileFailed = "1";
            turnstileScriptFailedRef.current = true;
            finish(null);
          },
          { once: true },
        );
        return;
      }

      const script = document.createElement("script");
      script.src = TURNSTILE_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () => {
        script.dataset.turnstileLoaded = "1";
        delete script.dataset.turnstileFailed;
        turnstileScriptFailedRef.current = false;
        finish(window.turnstile ?? null);
      };
      script.onerror = () => {
        script.dataset.turnstileFailed = "1";
        turnstileScriptFailedRef.current = true;
        finish(null);
      };
      document.head.appendChild(script);
    });
  }, []);

  const warmTurnstile = useCallback(() => {
    if (
      turnstileWarmAttemptedRef.current ||
      !TURNSTILE_SITE_KEY ||
      (typeof navigator !== "undefined" && navigator.onLine === false)
    ) {
      return;
    }
    turnstileWarmAttemptedRef.current = true;
    void ensureTurnstileScript();
  }, [ensureTurnstileScript]);

  const obtainTurnstileToken = useCallback(async (): Promise<string | undefined> => {
    if (!TURNSTILE_SITE_KEY) return undefined;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return undefined;

    const api = await ensureTurnstileScript();
    const host = turnstileHostRef.current;
    if (!api || !host) return undefined;

    return await new Promise<string | undefined>((resolve) => {
      let settled = false;
      const finish = (token: string | undefined) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        turnstileCallbacksRef.current = null;
        resolve(token);
      };

      const timer = window.setTimeout(() => finish(undefined), TURNSTILE_TIMEOUT_MS);
      turnstileCallbacksRef.current = { resolve: finish };

      try {
        if (!turnstileWidgetIdRef.current) {
          turnstileWidgetIdRef.current = api.render(host, {
            sitekey: TURNSTILE_SITE_KEY,
            execution: "execute",
            appearance: "execute",
            callback: (token: string) => {
              turnstileCallbacksRef.current?.resolve(token || undefined);
            },
            "error-callback": () => {
              turnstileCallbacksRef.current?.resolve(undefined);
            },
            "expired-callback": () => {
              turnstileCallbacksRef.current?.resolve(undefined);
            },
          });
        } else {
          api.reset(turnstileWidgetIdRef.current);
        }
        api.execute(turnstileWidgetIdRef.current);
      } catch {
        finish(undefined);
      }
    });
  }, [ensureTurnstileScript]);

  async function dispatchWaves(payload: {
    contentHash: string;
    label: string;
    kind: CaptureMode;
    text?: string;
    inline?: { mime: string; base64: string };
  }) {
    setBusy(true);
    setLoaderStep(0);
    setStatus(t.capture.preparingStatus);

    const materialId = crypto.randomUUID();
    const generationId = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const excerpt = payload.text ? payload.text.trim().slice(0, 240) : undefined;
    const baseBody = {
      generationId,
      contentHash: payload.contentHash,
      area,
      locale,
      classId,
      text: payload.text,
      inline: payload.inline,
    };

    try {
      const turnstileToken1 = await obtainTurnstileToken();
      const res1 = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...baseBody,
          wave: 1,
          ...(turnstileToken1 ? { turnstileToken: turnstileToken1 } : {}),
        }),
      });
      const data1 = (await res1.json().catch(() => ({}))) as {
        mode?: string;
        questions?: Array<Omit<StoredQuestion, "id" | "area">>;
        error?: string;
        reason?: string;
      };

      if (res1.status === 400 || res1.status === 401 || res1.status === 403 || res1.status === 422) {
        setStatus(data1.error || t.capture.tempFailReason);
        return false;
      }

      if (data1.mode === "demo" || res1.status === 402 || !res1.ok) {
        const reason =
          data1.mode === "demo"
            ? t.capture.demoModeReason
            : res1.status === 402
              ? t.capture.limitReachedReason
              : data1.error || t.capture.tempFailReason;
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
        onPendingSaved(pendingMaterial, pendingLegacy);
        setStatus(tr(t.capture.savedLocallyStatus, { reason }));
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

      onMaterialReady(wave1Material, firstBatch);
      setStatus(tr(t.capture.wave1ReadyStatus, { count: firstBatch.length }));

      const turnstileToken2 = await obtainTurnstileToken();
      const res2 = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...baseBody,
          wave: 2,
          ...(turnstileToken2 ? { turnstileToken: turnstileToken2 } : {}),
        }),
      });
      if (res2.ok) {
        const data2 = (await res2.json().catch(() => ({}))) as {
          questions?: Array<Omit<StoredQuestion, "id" | "area">>;
        };
        const secondBatch: StoredQuestion[] = (data2.questions ?? []).map((q) => ({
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
      const pendingMaterial: LocalMaterial = {
        id: materialId,
        classId,
        kind: payload.kind,
        label: payload.label,
        contentHash: payload.contentHash,
        excerpt,
        questionIds: [],
        status: "pending",
        pendingReason: t.capture.offlineReason,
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
        reason: t.capture.offlineReason,
        createdAt,
      };
      onPendingSaved(pendingMaterial, pendingLegacy);
      setStatus(t.capture.offlineSavedStatus);
    } finally {
      setBusy(false);
    }
  }

  async function handleNoteSubmit() {
    const trimmed = note.trim();
    if (!trimmed) return;
    playSfx("tap", loadLocalState().soundEnabled);
    const hash = await sha256Hex(trimmed);
    const ok = await dispatchWaves({
      contentHash: hash,
      label: tr(t.capture.noteLabelPrefix, { snippet: trimmed.slice(0, 28) }),
      kind: "nota",
      text: trimmed,
    });
    if (ok !== false) {
      setNote("");
    }
  }

  async function handlePdfFile(file: File | undefined) {
    if (!file) return;
    playSfx("tap", loadLocalState().soundEnabled);
    setBusy(true);
    setLoaderStep(0);
    setStatus(t.capture.readingPdfStatus);
    try {
      const text = await extractPdfText(file);
      if (!text || text.length < MIN_PDF_TEXT_CHARS) {
        setStatus(t.capture.scannedPdfError);
        setBusy(false);
        return;
      }
      const hash = await sha256Hex(text);
      await dispatchWaves({
        contentHash: hash,
        label: file.name,
        kind: "pdf",
        text,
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

  return (
    <section
      onFocus={warmTurnstile}
      className="space-y-4 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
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
                setMode(id);
              }}
              className={`tactile-btn flex min-h-[58px] min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1.5 py-2 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-70 ${
                active
                  ? "border-[var(--cobalt-accent)] border-b-[var(--cobalt-dark)] bg-[var(--cobalt-soft)] text-[var(--cobalt-ink)]"
                  : "border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink-soft)] hover:text-[var(--ink)]"
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="max-w-full truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {busy ? (
        <div
          data-testid="capture-loader"
          role="status"
          aria-live="polite"
          className="animate-drawer-up flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-[var(--cobalt-accent)]/60 bg-[var(--paper)] px-4 py-6 text-center sm:flex-row sm:gap-5 sm:px-6 sm:text-left"
        >
          <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
            <svg
              viewBox="0 0 80 80"
              className="pointer-events-none absolute inset-0 h-20 w-20"
              aria-hidden="true"
            >
              <circle
                cx="40"
                cy="40"
                r="32"
                fill="none"
                stroke="var(--line)"
                strokeWidth="4.5"
              />
              <circle
                cx="40"
                cy="40"
                r="32"
                fill="none"
                stroke="var(--emerald-bright)"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray="201"
                strokeDashoffset="92"
                transform="rotate(-90 40 40)"
                className="animate-loader-dash"
              />
              <g className="animate-comet-orbit">
                <circle
                  cx="40"
                  cy="8"
                  r="4"
                  fill="var(--cobalt-accent)"
                  stroke="var(--surface)"
                  strokeWidth="1.5"
                />
              </g>
            </svg>
            <MascotCompanion mood="thinking" size="md" />
          </div>

          <div className="min-w-0 space-y-1">
            <p className="text-sm font-black text-[var(--ink)] sm:text-base">
              {loaderTitle}
            </p>
            <p className="text-xs font-semibold text-[var(--ink-soft)]">
              {t.capture.loaderHint}
            </p>
          </div>
        </div>
      ) : (
        <>
          {mode === "nota" && (
            <div className="space-y-3">
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={5}
                placeholder={t.capture.notePlaceholder}
                className="w-full rounded-2xl border-2 border-[var(--line)] bg-[var(--paper)] p-4 text-[15px] leading-relaxed text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--cobalt-accent)] focus:outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--ink-muted)]">
                  {note.trim().length > 0
                    ? tr(t.capture.charCount, { count: note.trim().length })
                    : t.capture.minChars}
                </span>
                <button
                  type="button"
                  disabled={busy || note.trim().length < 25}
                  onClick={handleNoteSubmit}
                  className="tactile-btn flex min-h-[48px] w-full items-center justify-center rounded-2xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-6 py-2 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:border-[var(--line)] disabled:bg-[var(--paper-elevated)] disabled:text-[var(--ink-muted)] sm:w-auto"
                >
                  {t.capture.createQuestions}
                </button>
              </div>
            </div>
          )}

          {mode === "pdf" && (
            <label
              onClick={() => playSfx("tap", loadLocalState().soundEnabled)}
              className="tactile-btn flex min-h-[124px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-dashed border-[var(--line-strong)] border-b-[var(--line-strong)] bg-[var(--paper)] px-4 py-6 text-center hover:border-[var(--cobalt-accent)] focus-within:border-[var(--cobalt-accent)] focus-within:outline focus-within:outline-2 focus-within:outline-[var(--cobalt-accent)]"
            >
              <PixelPdfIcon className="h-8 w-8 text-[var(--emerald-ink)]" />
              <span className="text-sm font-extrabold text-[var(--ink)]">{t.capture.choosePdf}</span>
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
              className="tactile-btn flex min-h-[124px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-dashed border-[var(--line-strong)] border-b-[var(--line-strong)] bg-[var(--paper)] px-4 py-6 text-center hover:border-[var(--cobalt-accent)] focus-within:border-[var(--cobalt-accent)] focus-within:outline focus-within:outline-2 focus-within:outline-[var(--cobalt-accent)]"
            >
              <PixelCameraIcon className="h-8 w-8 text-[var(--cobalt-ink)]" />
              <span className="text-sm font-extrabold text-[var(--ink)]">{t.capture.photoPrompt}</span>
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
                  className="tactile-btn flex min-h-[52px] w-full items-center justify-center rounded-2xl border-2 border-dashed border-[var(--line-strong)] bg-[var(--paper)] px-4 py-3 text-center text-xs font-extrabold text-[var(--cobalt-ink)] hover:border-[var(--cobalt-accent)]"
                >
                  {t.capture.audioLocked}
                </a>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleAudioToggle}
                  className={`tactile-btn flex min-h-[60px] w-full items-center justify-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-extrabold ${
                    recording
                      ? "border-[var(--coral)] border-b-[var(--coral-dark)] bg-[var(--coral-soft)] text-[var(--coral-ink)]"
                      : "border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink)]"
                  }`}
                >
                  {recording ? (
                    <>
                      <PixelStopIcon className="h-5 w-5" />
                      <span>{t.capture.stopRecording}</span>
                    </>
                  ) : (
                    <>
                      <PixelMicIcon className="h-5 w-5 text-[var(--coral)]" />
                      <span>{t.capture.recordAudio}</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </>
      )}

      {TURNSTILE_SITE_KEY && (
        <div ref={turnstileHostRef} className="sr-only" aria-hidden="true" />
      )}

      {status && (
        <p
          className="rounded-xl bg-[var(--paper-elevated)] px-3.5 py-2.5 text-xs font-semibold text-[var(--ink-soft)]"
          data-testid="capture-status"
        >
          {status}
        </p>
      )}

      <p className="text-center text-[11px] font-medium text-[var(--ink-muted)]">
        {t.capture.privacyWarning}
      </p>
    </section>
  );
}
