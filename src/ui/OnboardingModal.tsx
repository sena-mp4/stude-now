"use client";

import { useEffect, useState } from "react";
import { SketchBrandIcon, SketchCheckIcon, SketchFlameIcon } from "./SketchIcons";

const ONBOARDING_KEY = "studenow:onboarded:v1";
const LEGACY_ONBOARDING_KEY = "rascunho:onboarded:v1";

interface OnboardingModalProps {
  forceOpen?: boolean;
  onCloseExternal?: () => void;
}

const STEPS = [
  {
    title: "Envie seu material",
    body: "Cole uma anotação, suba um PDF, tire foto do caderno ou grave um áudio curto. A gente transforma tudo em questões na hora.",
    accent: "var(--emerald-soft)",
    icon: "brand" as const,
  },
  {
    title: "Responda e receba sua nota",
    body: "Faça lotes curtos de 5 questões, veja a explicação no trecho exato do seu texto e acompanhe sua nota no fim.",
    accent: "var(--cobalt-soft)",
    icon: "check" as const,
  },
  {
    title: "17 dias tudo liberado",
    body: "Teste o app completo sem cartão e sem pressa. Depois dos 17 dias, seus materiais continuam salvos e você escolhe se quer assinar.",
    accent: "var(--amber-soft)",
    icon: "flame" as const,
  },
] as const;

export function OnboardingModal({ forceOpen = false, onCloseExternal }: OnboardingModalProps) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (forceOpen) {
      setStep(0);
      setOpen(true);
      return;
    }
    try {
      const seen =
        window.localStorage.getItem(ONBOARDING_KEY) ||
        window.localStorage.getItem(LEGACY_ONBOARDING_KEY);
      if (!seen) {
        setOpen(true);
      }
    } catch {
      // ignore storage restrictions
    }
  }, [forceOpen]);

  function finish() {
    try {
      window.localStorage.setItem(ONBOARDING_KEY, "1");
    } catch {
      // ignore
    }
    setOpen(false);
    onCloseExternal?.();
  }

  useEffect(() => {
    if (!open) return;
    function onKeyDown(ev: KeyboardEvent) {
      if (ev.key === "Escape") {
        finish();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (!open) return null;

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      data-testid="onboarding-modal"
    >
      <div className="w-full max-w-md rounded-3xl border-2 border-[var(--line-strong)] bg-[var(--surface)] p-6 shadow-[var(--shadow-card)] sm:p-7">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {STEPS.map((_, i) => (
              <span
                key={i}
                className={`h-2 rounded-full transition-all ${
                  i === step
                    ? "w-7 bg-[var(--emerald)]"
                    : "w-2 bg-[var(--line-strong)]"
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={finish}
            className="min-h-[44px] rounded-xl px-3 text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)]"
          >
            Pular
          </button>
        </div>

        <div
          className="mx-auto mt-5 flex h-20 w-20 items-center justify-center rounded-3xl border-2 border-[var(--line)]"
          style={{ backgroundColor: current.accent }}
        >
          {current.icon === "brand" && <SketchBrandIcon className="h-12 w-12" />}
          {current.icon === "check" && (
            <SketchCheckIcon className="h-10 w-10 text-[var(--cobalt-ink)]" />
          )}
          {current.icon === "flame" && <SketchFlameIcon active className="h-12 w-12" />}
        </div>

        <div className="mt-5 space-y-2 text-center">
          <h2 id="onboarding-title" className="font-serif text-2xl font-medium text-[var(--ink)]">
            {current.title}
          </h2>
          <p className="text-sm leading-relaxed text-[var(--ink-soft)]">{current.body}</p>
        </div>

        <div className="mt-6 flex gap-2.5">
          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="tactile-btn min-h-[48px] flex-1 rounded-2xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--paper)] px-4 text-sm font-bold text-[var(--ink)]"
            >
              Voltar
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (isLast) {
                finish();
              } else {
                setStep((s) => s + 1);
              }
            }}
            data-testid="onboarding-next"
            className="tactile-btn min-h-[48px] flex-1 rounded-2xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-4 text-sm font-bold text-white"
          >
            {isLast ? "Começar" : "Próximo"}
          </button>
        </div>
      </div>
    </div>
  );
}
