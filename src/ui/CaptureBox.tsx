"use client";

import { Camera, FileText, Mic, ShieldAlert, Square, Type } from "lucide-react";
import { useRef, useState } from "react";
import type { AreaId } from "@/config/areas";
import type { StoredQuestion } from "@/domain/question";
import { sha256Hex } from "@/services/hash";
import { extractPdfText, MIN_PDF_TEXT_CHARS } from "@/services/pdf";
import { compressImageToWebP } from "@/services/image";
import { startAudioRecorder } from "@/services/audio";
import type { PendingMaterial } from "@/services/local-store";

type CaptureMode = "pdf" | "foto" | "nota" | "audio";

interface CaptureBoxProps {
  area: AreaId;
  classId: string;
  audioLocked?: boolean;
  onQuestionsGenerated: (questions: StoredQuestion[], label: string) => void;
  onPendingSaved: (material: PendingMaterial) => void;
}

export function CaptureBox({
  area,
  classId,
  audioLocked = false,
  onQuestionsGenerated,
  onPendingSaved,
}: CaptureBoxProps) {
  const [mode, setMode] = useState<CaptureMode>("nota");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const recorderRef = useRef<{ stop: () => Promise<{ mime: string; base64: string; blob: Blob }>; cancel: () => void } | null>(null);

  async function dispatchWaves(payload: {
    contentHash: string;
    label: string;
    kind: CaptureMode;
    text?: string;
    inline?: { mime: string; base64: string };
  }) {
    setBusy(true);
    setStatus("Gerando as 2 primeiras questões…");

    const generationId = crypto.randomUUID();
    const baseBody = {
      generationId,
      contentHash: payload.contentHash,
      area,
      classId,
      text: payload.text,
      inline: payload.inline,
    };

    try {
      const res1 = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...baseBody, wave: 1 }),
      });
      const data1 = (await res1.json().catch(() => ({}))) as {
        mode?: string;
        questions?: Array<Omit<StoredQuestion, "id" | "area">>;
        error?: string;
        reason?: string;
      };

      if (data1.mode === "demo" || res1.status === 402 || !res1.ok) {
        const reason =
          data1.mode === "demo"
            ? "Modo demonstração sem chaves externas"
            : res1.status === 402
              ? "Limite do período atingido"
              : data1.error || "Falha temporária na geração";
        onPendingSaved({
          id: `pend-${Date.now()}`,
          classId,
          area,
          kind: payload.kind,
          label: payload.label,
          contentHash: payload.contentHash,
          text: payload.text?.slice(0, 4000),
          reason,
          createdAt: new Date().toISOString(),
        });
        setStatus(`Material salvo na fila local (${reason}).`);
        return;
      }

      const firstBatch: StoredQuestion[] = (data1.questions ?? []).map((q, idx) => ({
        ...q,
        id: `${payload.contentHash.slice(0, 10)}-w1-${idx}`,
        area,
        classId,
        sourceLabel: payload.label,
      }));

      if (firstBatch.length > 0) {
        onQuestionsGenerated(firstBatch, payload.label);
        setStatus(`${firstBatch.length} questões prontas. Gerando as próximas em segundo plano…`);
      }

      const res2 = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...baseBody, wave: 2 }),
      });
      if (res2.ok) {
        const data2 = (await res2.json().catch(() => ({}))) as {
          questions?: Array<Omit<StoredQuestion, "id" | "area">>;
        };
        const secondBatch: StoredQuestion[] = (data2.questions ?? []).map((q, idx) => ({
          ...q,
          id: `${payload.contentHash.slice(0, 10)}-w2-${idx}`,
          area,
          classId,
          sourceLabel: payload.label,
        }));
        if (secondBatch.length > 0) {
          onQuestionsGenerated(secondBatch, payload.label);
          setStatus(`Total de ${firstBatch.length + secondBatch.length} questões adicionadas.`);
        }
      } else {
        setStatus(
          `${firstBatch.length} questões prontas. A segunda onda não concluiu agora — reenvie o material para tentar novamente.`,
        );
      }
    } catch {
      onPendingSaved({
        id: `pend-${Date.now()}`,
        classId,
        area,
        kind: payload.kind,
        label: payload.label,
        contentHash: payload.contentHash,
        text: payload.text?.slice(0, 4000),
        reason: "Sem conexão no momento",
        createdAt: new Date().toISOString(),
      });
      setStatus("Sem internet: material salvo localmente como pendente.");
    } finally {
      setBusy(false);
    }
  }

  async function handleNoteSubmit() {
    const trimmed = note.trim();
    if (!trimmed) return;
    const hash = await sha256Hex(trimmed);
    await dispatchWaves({
      contentHash: hash,
      label: `Nota: ${trimmed.slice(0, 28)}`,
      kind: "nota",
      text: trimmed,
    });
    setNote("");
  }

  async function handlePdfFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setStatus("Extraindo texto do PDF no navegador…");
    try {
      const text = await extractPdfText(file);
      if (!text || text.length < MIN_PDF_TEXT_CHARS) {
        setStatus(
          "Este PDF parece escaneado ou sem texto suficiente. Envie uma foto da página na aba Foto (nenhum crédito gasto).",
        );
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
      setStatus("Erro ao extrair o PDF no aparelho.");
      setBusy(false);
    }
  }

  async function handleImageFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setStatus("Comprimindo imagem para WebP (~1280 px)…");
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
      setStatus("Não foi possível comprimir a foto no navegador.");
      setBusy(false);
    }
  }

  async function handleAudioToggle() {
    if (audioLocked) return;
    if (recording && recorderRef.current) {
      setRecording(false);
      const result = await recorderRef.current.stop();
      recorderRef.current = null;
      const buf = await result.blob.arrayBuffer();
      const hash = await sha256Hex(buf);
      await dispatchWaves({
        contentHash: hash,
        label: "Áudio curto da aula",
        kind: "audio",
        inline: { mime: result.mime, base64: result.base64 },
      });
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
          label: "Áudio curto da aula",
          kind: "audio",
          inline: { mime: result.mime, base64: result.base64 },
        });
      });
      recorderRef.current = handle;
      setRecording(true);
      setStatus("Gravando (limite de 90s)…");
    } catch {
      setStatus("Não foi possível acessar o microfone.");
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
      <div className="flex items-start gap-2 rounded-xl border border-[var(--terracotta)] bg-[var(--terracotta-soft)] px-3.5 py-2.5 text-xs text-[var(--ink)]">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--terracotta)]" aria-hidden="true" />
        <p>
          Aviso LGPD: <strong>não envie dados pessoais reais de pacientes ou terceiros</strong>{" "}
          (nomes, prontuários, fotos identificáveis ou áudios clínicos).
        </p>
      </div>

      <div
        className="grid grid-cols-4 gap-1 rounded-xl border border-[var(--line)] bg-[var(--paper)] p-1"
        role="tablist"
        aria-label="Tipo de material"
      >
        {(
          [
            { id: "pdf", label: "PDF", Icon: FileText },
            { id: "foto", label: "Foto", Icon: Camera },
            { id: "nota", label: "Nota", Icon: Type },
            { id: "audio", label: "Áudio", Icon: Mic },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = mode === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMode(id)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-medium transition-colors ${
                active
                  ? "bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-paper)]"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? "text-[var(--sage)]" : ""}`} aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>

      {mode === "nota" && (
        <div className="space-y-2.5">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={4}
            placeholder="Cole um trecho de leitura ou anotação da aula…"
            className="w-full rounded-xl border border-[var(--line)] bg-[var(--paper)] p-3.5 text-sm leading-relaxed text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--ink)] focus:outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
            <span>{note.trim().length} caracteres (mín. 20)</span>
            <button
              type="button"
              disabled={busy || note.trim().length < 20}
              onClick={handleNoteSubmit}
              className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[var(--ink)] px-5 py-2 text-sm font-medium text-[var(--paper)] transition-opacity hover:opacity-90 disabled:opacity-40 sm:w-auto"
            >
              {busy ? "Processando…" : "Gerar questões da anotação"}
            </button>
          </div>
        </div>
      )}

      {mode === "pdf" && (
        <label className="flex min-h-[84px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[var(--line)] bg-[var(--paper)] px-4 py-4 text-center text-sm text-[var(--ink-muted)] hover:border-[var(--ink-soft)]">
          <span>Selecionar arquivo PDF (texto extraído no navegador)</span>
          <input
            type="file"
            accept="application/pdf"
            className="sr-only"
            disabled={busy}
            onChange={(e) => handlePdfFile(e.target.files?.[0])}
          />
        </label>
      )}

      {mode === "foto" && (
        <label className="flex min-h-[84px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[var(--line)] bg-[var(--paper)] px-4 py-4 text-center text-sm text-[var(--ink-muted)] hover:border-[var(--ink-soft)]">
          <span>Enviar foto de caderno ou lousa (WebP ~1280 px)</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            disabled={busy}
            onChange={(e) => handleImageFile(e.target.files?.[0])}
          />
        </label>
      )}

      {mode === "audio" && (
        <div className="space-y-2">
          {audioLocked ? (
            <p className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--paper)] px-4 py-3 text-xs text-[var(--ink-muted)]">
              Áudio curto fica bloqueado no Soft Wall (Dia 18).
            </p>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={handleAudioToggle}
              className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium ${
                recording
                  ? "border-[var(--terracotta)] bg-[var(--terracotta-soft)] text-[var(--ink)]"
                  : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)]"
              }`}
            >
              {recording ? (
                <>
                  <Square className="h-4 w-4 text-[var(--terracotta)]" aria-hidden="true" />
                  Parar e enviar áudio
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" aria-hidden="true" />
                  Gravar resumo curto (até 90s)
                </>
              )}
            </button>
          )}
        </div>
      )}

      {status && (
        <p className="rounded-lg bg-[var(--paper)] px-3 py-2 text-xs text-[var(--ink-muted)]">
          {status}
        </p>
      )}
    </section>
  );
}
