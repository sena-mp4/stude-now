"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/context";
import { loadLocalState } from "@/services/local-store";
import { playSfx } from "@/services/sfx";
import { MascotCompanion } from "./MascotCompanion";
import { SketchCheckIcon, SketchFlameIcon } from "./SketchIcons";

const ONBOARDING_KEY = "studenow:onboarded:v1";

interface OnboardingModalProps {
  forceOpen?: boolean;
  onCloseExternal?: () => void;
}

const STEP_STYLES = [
  { accent: "var(--emerald-soft)", icon: "mascot" as const },
  { accent: "var(--cobalt-soft)", icon: "check" as const },
  { accent: "var(--amber-soft)", icon: "flame" as const },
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
      className="fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-black/50 p-3 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      data-testid="onboarding-modal"
    >
      <div className="animate-drawer-up max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl border-2 border-[var(--line-strong)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] sm:p-7">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {t.onboarding.steps.map((_, i) => (
              <span
                key={i}
                className={`h-2.5 rounded-full transition-all ${
                  i === step
                    ? "w-7 bg-[var(--emerald-bright)]"
                    : "w-2.5 bg-[var(--line-strong)]"
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={finish}
            className="tactile-btn min-h-[44px] rounded-xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--paper)] px-3.5 text-xs font-extrabold text-[var(--ink-soft)] hover:text-[var(--ink)]"
          >
            {t.onboarding.skip}
          </button>
        </div>

        <div
          className="mx-auto mt-4 flex h-20 w-20 items-center justify-center rounded-3xl border-2 border-[var(--line)] sm:mt-5 sm:h-24 sm:w-24"
          style={{ backgroundColor: currentStyle.accent }}
        >
          {currentStyle.icon === "mascot" && <MascotCompanion mood="cheering" size="lg" />}
          {currentStyle.icon === "check" && (
            <SketchCheckIcon className="h-10 w-10 text-[var(--cobalt-ink)] sm:h-11 sm:w-11" />
          )}
          {currentStyle.icon === "flame" && <SketchFlameIcon active className="h-11 w-11 sm:h-12 sm:w-12" />}
        </div>

        <div className="mt-4 space-y-2 text-center sm:mt-5">
          <h2 id="onboarding-title" className="text-xl font-extrabold text-[var(--ink)] sm:text-2xl">
            {currentStep.title}
          </h2>
          <p className="text-sm font-medium leading-relaxed text-[var(--ink-soft)]">
            {currentStep.body}
          </p>
        </div>

        <div className="mt-5 flex gap-2.5 sm:mt-6">
          {step > 0 && (
            <button
              type="button"
              onClick={() => {
                playSfx("tap", loadLocalState().soundEnabled);
                setStep((s) => s - 1);
              }}
              className="tactile-btn min-h-[48px] flex-1 rounded-2xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--paper)] px-4 text-sm font-extrabold text-[var(--ink)]"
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
            className="tactile-btn min-h-[48px] flex-1 rounded-2xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-4 text-sm font-extrabold text-white"
          >
            {isLast ? t.onboarding.start : t.onboarding.next}
          </button>
        </div>
      </div>
    </div>
  );
}
