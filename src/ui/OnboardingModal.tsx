"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/context";
import { loadLocalState } from "@/services/local-store";
import { playSfx } from "@/services/sfx";
import { MascotCompanion } from "./MascotCompanion";
import { PixelCheckIcon, PixelFlameIcon } from "./PixelIcons";

const ONBOARDING_KEY = "studenow:onboarded:v1";

interface OnboardingModalProps {
  forceOpen?: boolean;
  onCloseExternal?: () => void;
}

const STEP_STYLES = [
  { icon: "mascot" as const },
  { icon: "check" as const },
  { icon: "flame" as const },
] as const;

export function OnboardingModal({ forceOpen = false, onCloseExternal }: OnboardingModalProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const nextButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (forceOpen) {
      setStep(0);
      setOpen(true);
      return;
    }
    try {
      const seen = window.localStorage.getItem(ONBOARDING_KEY);
      if (!seen) {
        setOpen(true);
      }
    } catch {
      // ignore storage restrictions
    }
  }, [forceOpen]);

  useEffect(() => {
    if (open) {
      nextButtonRef.current?.focus();
    }
  }, [open]);

  const finish = useCallback(() => {
    try {
      window.localStorage.setItem(ONBOARDING_KEY, "1");
    } catch {
      // ignore
    }
    playSfx("tap", loadLocalState().soundEnabled);
    setOpen(false);
    onCloseExternal?.();
  }, [onCloseExternal]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(ev: KeyboardEvent) {
      if (ev.key === "Escape") {
        finish();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [finish, open]);

  if (!open) return null;

  const currentStep = t.onboarding.steps[step] ?? t.onboarding.steps[0];
  const currentStyle = STEP_STYLES[step] ?? STEP_STYLES[0];
  const isLast = step === t.onboarding.steps.length - 1;

  return (
    <div
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) {
          finish();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      data-testid="onboarding-modal"
    >
      <div className="animate-drawer-up max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-[var(--shadow-card)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {t.onboarding.steps.map((_, i) => (
              <span
                key={i}
                className={`h-2 w-2 rounded-full transition-colors ${
                  i === step ? "bg-[var(--emerald)]" : "bg-[var(--line-strong)]"
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={finish}
            className="tactile-btn min-h-[44px] rounded-xl border-[var(--line)] bg-[var(--paper)] px-3.5 text-xs font-medium text-[var(--ink-soft)] hover:text-[var(--ink)]"
          >
            {t.onboarding.skip}
          </button>
        </div>

        <div className="mx-auto mt-6 flex h-16 w-16 items-center justify-center">
          {currentStyle.icon === "mascot" && <MascotCompanion mood="cheering" size="lg" />}
          {currentStyle.icon === "check" && (
            <PixelCheckIcon className="h-10 w-10 text-[var(--cobalt-ink)]" />
          )}
          {currentStyle.icon === "flame" && <PixelFlameIcon active className="h-10 w-10" />}
        </div>

        <div className="mt-4 space-y-2 text-center">
          <h2 id="onboarding-title" className="font-serif text-2xl font-medium tracking-[-0.015em] text-[var(--ink)]">
            {currentStep.title}
          </h2>
          <p className="text-sm leading-relaxed text-[var(--ink-soft)]">
            {currentStep.body}
          </p>
        </div>

        <div className="mt-6 flex gap-2.5">
          {step > 0 && (
            <button
              type="button"
              onClick={() => {
                playSfx("tap", loadLocalState().soundEnabled);
                setStep((s) => s - 1);
              }}
              className="tactile-btn min-h-[44px] flex-1 rounded-xl border-[var(--line)] bg-[var(--paper)] px-4 text-sm font-medium text-[var(--ink)] hover:border-[var(--line-strong)]"
            >
              {t.onboarding.back}
            </button>
          )}
          <button
            ref={nextButtonRef}
            type="button"
            onClick={() => {
              if (isLast) {
                finish();
              } else {
                playSfx("tap", loadLocalState().soundEnabled);
                setStep((s) => s + 1);
              }
            }}
            data-testid="onboarding-next"
            className="tactile-btn btn-primary-sheen min-h-[44px] flex-1 rounded-xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-4 text-sm font-medium text-white hover:opacity-95"
          >
            {isLast ? t.onboarding.start : t.onboarding.next}
          </button>
        </div>
      </div>
    </div>
  );
}
