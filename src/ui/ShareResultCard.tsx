"use client";

import { Check, Copy, Download } from "lucide-react";
import { useState } from "react";
import { useI18n } from "@/i18n/context";
import { playSfx } from "@/services/sfx";

interface ShareResultCardProps {
  gradeScore: string;
  correctCount: number;
  totalCount: number;
  xpEarned: number;
  streakCount: number;
  readinessPercent: number;
  soundEnabled?: boolean;
}

export function ShareResultCard({
  gradeScore,
  correctCount,
  totalCount,
  xpEarned,
  streakCount,
  readinessPercent,
  soundEnabled = true,
}: ShareResultCardProps) {
  const { t, tr } = useI18n();
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const dayWord =
    streakCount === 1 ? t.common.streakDaySingular : t.common.streakDayPlural;

  const summaryText = [
    `stude.now — ${t.quiz.yourGrade}: ${gradeScore}`,
    `${tr(t.quiz.correctOfTotal, { correct: correctCount, total: totalCount })} · +${xpEarned} ${t.common.xpUnit}`,
    `${streakCount} ${dayWord} · ${Math.round(readinessPercent * 100)}%`,
  ].join("\n");

  async function handleCopySummary() {
    playSfx("tap", soundEnabled);
    let copied = false;

    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(summaryText);
        copied = true;
      } catch {
        copied = false;
      }
    }

    if (!copied && typeof document !== "undefined") {
      const textarea = document.createElement("textarea");
      textarea.value = summaryText;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      textarea.style.top = "0";
      document.body.appendChild(textarea);
      try {
        textarea.select();
        copied = document.execCommand("copy");
      } catch {
        copied = false;
      } finally {
        document.body.removeChild(textarea);
      }
    }

    setCopiedSummary(copied);
    if (copied) {
      setFeedback(t.quiz.copiedSummary);
    }
  }

  function handleDownloadCard() {
    playSfx("tap", soundEnabled);
    if (typeof document === "undefined") return;

    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 420;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Warm paper background
    ctx.fillStyle = "#F7F4EE";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Outer card border
    ctx.strokeStyle = "#15803D";
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

    // Brand header
    ctx.fillStyle = "#1F1D1A";
    ctx.font = "bold 32px sans-serif";
    ctx.fillText("stude.now", 52, 76);

    // Grade block
    ctx.fillStyle = "#E9F9EE";
    ctx.fillRect(52, 108, 616, 150);
    ctx.fillStyle = "#116E35";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText(t.quiz.yourGrade.toUpperCase(), 80, 150);
    ctx.font = "bold 74px serif";
    ctx.fillText(gradeScore, 80, 228);

    // Metrics
    ctx.fillStyle = "#1F1D1A";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText(
      tr(t.quiz.correctOfTotal, { correct: correctCount, total: totalCount }),
      280,
      178,
    );
    ctx.fillStyle = "#B46200";
    ctx.font = "bold 24px monospace";
    ctx.fillText(`+${xpEarned} ${t.common.xpUnit}`, 280, 222);

    // Footer streak + readiness
    ctx.fillStyle = "#4B463F";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText(
      `${streakCount} ${dayWord}  ·  ${Math.round(readinessPercent * 100)}%`,
      52,
      328,
    );

    const url = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = url;
    link.download = "studenow-resumo.png";
    link.click();
    setCopiedSummary(false);
    setFeedback(t.quiz.downloadedCard);
  }

  return (
    <div className="mx-auto max-w-sm space-y-2 rounded-xl border border-[var(--line)] bg-[var(--paper)] p-3">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={handleCopySummary}
          data-testid="share-copy-btn"
          className="tactile-btn flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)]"
        >
          {copiedSummary ? (
            <Check className="h-3.5 w-3.5 text-[var(--emerald-ink)]" aria-hidden="true" />
          ) : (
            <Copy className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
          )}
          <span className="truncate">{t.quiz.shareResult}</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadCard}
          data-testid="share-download-btn"
          className="tactile-btn flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)]"
        >
          <Download className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
          <span className="truncate">PNG</span>
        </button>
      </div>

      {feedback && (
        <p className="text-center text-xs font-medium text-[var(--emerald-ink)]">
          {feedback}
        </p>
      )}
    </div>
  );
}
