export type SfxKind = "tap" | "correct" | "incorrect" | "xp" | "complete" | "streak";

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;

  try {
    if (!sharedAudioCtx) {
      sharedAudioCtx = new Ctor();
    }
    if (sharedAudioCtx.state === "suspended") {
      void sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function scheduleTone(
  ctx: AudioContext,
  startOffsetSec: number,
  freqHz: number,
  durationSec: number,
  type: OscillatorType,
  peakGain: number,
  endFreqHz?: number,
) {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freqHz, now);
  if (endFreqHz !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreqHz), now + durationSec);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

/**
 * Procedural Web Audio synthesizer for tactile UI feedback.
 * Zero external audio assets, zero copyrighted sound files, safe SSR no-op.
 */
export function playSfx(kind: SfxKind, enabled = true): void {
  if (!enabled) return;
  if (typeof window === "undefined") return;
  if (prefersReducedMotion()) return;

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    switch (kind) {
      case "tap":
        scheduleTone(ctx, 0, 520, 0.045, "triangle", 0.05, 620);
        break;
      case "correct":
        scheduleTone(ctx, 0, 523.25, 0.11, "triangle", 0.09);
        scheduleTone(ctx, 0.085, 659.25, 0.16, "triangle", 0.1);
        break;
      case "incorrect":
        scheduleTone(ctx, 0, 260, 0.14, "sine", 0.08, 195);
        scheduleTone(ctx, 0.11, 195, 0.16, "sine", 0.07, 165);
        break;
      case "xp":
        scheduleTone(ctx, 0, 659.25, 0.08, "sine", 0.07);
        scheduleTone(ctx, 0.06, 880, 0.14, "sine", 0.08);
        break;
      case "complete":
        scheduleTone(ctx, 0, 523.25, 0.1, "triangle", 0.08);
        scheduleTone(ctx, 0.09, 659.25, 0.1, "triangle", 0.08);
        scheduleTone(ctx, 0.18, 783.99, 0.12, "triangle", 0.09);
        scheduleTone(ctx, 0.28, 1046.5, 0.24, "triangle", 0.1);
        break;
      case "streak":
        scheduleTone(ctx, 0, 587.33, 0.09, "triangle", 0.08);
        scheduleTone(ctx, 0.08, 783.99, 0.09, "triangle", 0.08);
        scheduleTone(ctx, 0.16, 1174.66, 0.2, "triangle", 0.09);
        break;
    }
  } catch {
    // Ignore Web Audio errors in locked browser contexts
  }
}
