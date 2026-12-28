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
const TURNSTILE_SCRIPT_TIMEOUT_MS = 8000;
const TURNSTILE_EXECUTE_TIMEOUT_MS = 10000;
const MAX_CAPTURE_TEXT_CHARS = 38000;

function trimCaptureText(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length <= MAX_CAPTURE_TEXT_CHARS) return trimmed;
  const cut = trimmed.slice(0, MAX_CAPTURE_TEXT_CHARS);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > MAX_CAPTURE_TEXT_CHARS - 200 ? cut.slice(0, lastSpace) : cut).trim();
}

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
        finish(window.turnstile ?? null);
      }, TURNSTILE_SCRIPT_TIMEOUT_MS);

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
    turnstileScriptFailedRef.current = false;
    void ensureTurnstileScript();
  }, [ensureTurnstileScript]);

  useEffect(() => {
    warmTurnstile();
    return () => {
      recorderRef.current?.cancel();
      recorderRef.current = null;
    };
  }, [warmTurnstile]);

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

      const timer = window.setTimeout(() => finish(undefined), TURNSTILE_EXECUTE_TIMEOUT_MS);
      turnstileCallbacksRef.current = { resolve: finish };

      try {
        if (!turnstileWidgetIdRef.current) {
          turnstileWidgetIdRef.current = api.render(host, {
            sitekey: TURNSTILE_SITE_KEY,
            action: "generate",
            execution: "execute",
            appearance: "interaction-only",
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
      if (
        TURNSTILE_SITE_KEY &&
        (typeof navigator === "undefined" || navigator.onLine !== false) &&
        !turnstileToken1
      ) {
        setStatus(
          "Não foi possível validar a verificação anti-bot. Recarregue a página ou desative o bloqueador de anúncios.",
        );
        return false;
      }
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

      try {
        const res2 = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...baseBody,
            wave: 2,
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
      if (
        turnstileWidgetIdRef.current &&
        typeof window !== "undefined" &&
        window.turnstile
      ) {
        try {
          window.turnstile.reset(turnstileWidgetIdRef.current);
        } catch {
          // ignore reset error
        }
      }
      setBusy(false);
    }
  }

  async function handleNoteSubmit() {
    const trimmed = trimCaptureText(note);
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
      const rawText = await extractPdfText(file);
      const text = trimCaptureText(rawText);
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
      className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-6"
    >
      <div
        className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--paper-elevated)] p-1 sm:grid-cols-4"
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
              className={`flex min-h-[44px] min-w-0 items-center justify-center gap-2 rounded-lg px-2 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                active
                  ? "bg-[var(--surface)] font-semibold text-[var(--ink)] shadow-[var(--shadow-paper)]"
                  : "font-medium text-[var(--ink-soft)] hover:text-[var(--ink)]"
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
            <p className="text-sm font-semibold text-[var(--ink)]">{loaderTitle}</p>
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
                rows={6}
                placeholder={t.capture.notePlaceholder}
                className="w-full rounded-xl border border-[var(--line)] bg-[var(--paper)] p-3.5 text-[15px] leading-relaxed text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--emerald)] focus:outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
                  {note.trim().length > 0
                    ? tr(t.capture.charCount, { count: note.trim().length })
                    : t.capture.minChars}
                </span>
                <button
                  type="button"
                  disabled={busy || note.trim().length < 25}
                  onClick={handleNoteSubmit}
                  className="tactile-btn flex min-h-[44px] w-full items-center justify-center rounded-xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-5 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:border-[var(--line)] disabled:bg-[var(--paper-elevated)] disabled:text-[var(--ink-muted)] sm:w-auto"
                >
                  {t.capture.createQuestions}
                </button>
              </div>
            </div>
          )}

          {mode === "pdf" && (
            <label
              onClick={() => playSfx("tap", loadLocalState().soundEnabled)}
              className="flex min-h-[132px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--paper)] px-4 py-6 text-center transition-colors hover:border-[var(--emerald)] focus-within:border-[var(--emerald)] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--emerald)]"
            >
              <PixelPdfIcon className="h-7 w-7 text-[var(--emerald-ink)]" />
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
              className="flex min-h-[132px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--paper)] px-4 py-6 text-center transition-colors hover:border-[var(--cobalt)] focus-within:border-[var(--cobalt)] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--cobalt)]"
            >
              <PixelCameraIcon className="h-7 w-7 text-[var(--cobalt-ink)]" />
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
                  className="flex min-h-[52px] w-full items-center justify-center rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--paper)] px-4 py-3 text-center text-xs font-medium text-[var(--cobalt-ink)] hover:border-[var(--cobalt)]"
                >
                  {t.capture.audioLocked}
                </a>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleAudioToggle}
                  className={`tactile-btn flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-xl px-4 py-3 text-sm font-semibold ${
                    recording
                      ? "border-[var(--coral)] bg-[var(--coral-soft)] text-[var(--coral-ink)]"
                      : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--paper-elevated)]"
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
        <div ref={turnstileHostRef} className="flex justify-center empty:hidden" />
      )}

      {status && (
        <p
          className="rounded-xl bg-[var(--paper-elevated)] px-3.5 py-2.5 text-xs font-medium text-[var(--ink-soft)]"
          data-testid="capture-status"
        >
          {status}
        </p>
      )}

      <p className="text-center text-xs text-[var(--ink-muted)]">
        {t.capture.privacyWarning}
      </p>
    </section>
  );
}
