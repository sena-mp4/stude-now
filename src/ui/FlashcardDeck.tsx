"use client";

import { useEffect, useState } from "react";
import {
  deserializeCard,
  newCard,
  previewDue,
  serializeCard,
  type FsrsRatingKey,
} from "@/domain/fsrs";
import type { StoredQuestion } from "@/domain/question";
import { useI18n } from "@/i18n/context";
import type { Locale } from "@/i18n/types";
import { loadLocalState, saveLocalState } from "@/services/local-store";
import { playSfx } from "@/services/sfx";
import { FsrsButtons } from "./FsrsButtons";
import { MathText } from "./MathText";
import { PixelArrowLeftIcon, PixelArrowRightIcon, PixelFlipIcon } from "./PixelIcons";
import { SourceExcerpt } from "./SourceExcerpt";

interface FlashcardDeckProps {
  questions: StoredQuestion[];
  onExit?: () => void;
  exitLabel?: string;
  prevLabel?: string;
  nextLabel?: string;
}

const RATINGS: readonly FsrsRatingKey[] = ["errei", "dificil", "bom", "facil"];

const CARD_NAV_LABELS: Record<Locale, { prev: string; next: string }> = {
  "pt-BR": { prev: "Carta anterior", next: "Próxima carta" },
  en: { prev: "Previous card", next: "Next card" },
  es: { prev: "Tarjeta anterior", next: "Siguiente tarjeta" },
  fr: { prev: "Carte précédente", next: "Carte suivante" },
  de: { prev: "Vorherige Karte", next: "Nächste Karte" },
  it: { prev: "Carta precedente", next: "Prossima carta" },
  ja: { prev: "前のカード", next: "次のカード" },
  ko: { prev: "이전 카드", next: "다음 카드" },
  "zh-CN": { prev: "上一张卡片", next: "下一张卡片" },
  hi: { prev: "पिछला कार्ड", next: "अगला कार्ड" },
};

export function FlashcardDeck({
  questions,
  onExit,
  exitLabel,
  prevLabel,
  nextLabel,
}: FlashcardDeckProps) {
  const { locale, t } = useI18n();
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [previewDates, setPreviewDates] = useState<Record<FsrsRatingKey, Date> | null>(null);

  const current = questions[index];

  useEffect(() => {
    setSoundEnabled(loadLocalState().soundEnabled);
  }, []);

  useEffect(() => {
    if (!current) {
      setPreviewDates(null);
      return;
    }
    let active = true;
    const state = loadLocalState();
    const raw = state.cards[current.id];
    const card = raw ? deserializeCard(raw) : newCard(new Date(), current.id);
    void previewDue(card, new Date()).then((dates) => {
      if (active) setPreviewDates(dates);
    });
    return () => {
      active = false;
    };
  }, [current]);

  function goPrev() {
    if (index <= 0) return;
    playSfx("tap", soundEnabled);
    setIndex((i) => Math.max(0, i - 1));
    setFlipped(false);
  }

  function goNext() {
    playSfx("tap", soundEnabled);
    if (index + 1 >= questions.length) {
      setDone(true);
      playSfx("complete", soundEnabled);
    } else {
      setIndex((i) => i + 1);
      setFlipped(false);
    }
  }

  function handleRate(rating: FsrsRatingKey) {
    if (!current || !previewDates) return;
    const state = loadLocalState();
    const raw = state.cards[current.id];
    const base = raw ? deserializeCard(raw) : newCard(new Date(), current.id);
    const updated = serializeCard({
      ...base,
      dueAt: previewDates[rating],
      lastReviewAt: new Date(),
      reps: base.reps + 1,
      lapses: rating === "errei" ? base.lapses + 1 : base.lapses,
    });
    saveLocalState({
      ...state,
      cards: {
        ...state.cards,
        [current.id]: updated,
      },
    });
    playSfx(rating === "errei" ? "incorrect" : "correct", soundEnabled);
    goNext();
  }

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "BUTTON" ||
          target.tagName === "A" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (done || !current) return;

      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        playSfx("tap", soundEnabled);
        setFlipped((v) => !v);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (flipped && previewDates && e.key >= "1" && e.key <= "4") {
        e.preventDefault();
        const key = RATINGS[Number(e.key) - 1];
        if (key) handleRate(key);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  if (questions.length === 0) {
    return (
      <div className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 text-center">
        <p className="text-sm font-medium text-[var(--ink-soft)]">
          {t.capture.noQuestionsGenerated}
        </p>
        {onExit && (
          <button
            type="button"
            onClick={onExit}
            className="tactile-btn inline-flex min-h-[44px] items-center justify-center rounded-xl border-[var(--line)] bg-[var(--paper)] px-5 py-2 text-xs font-medium text-[var(--ink)]"
          >
            {exitLabel ?? t.common.back}
          </button>
        )}
      </div>
    );
  }

  if (done) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-[var(--emerald)]/40 bg-[var(--surface)] p-6 text-center">
        <h2 className="text-xl font-semibold text-[var(--ink)]">{t.gamification.quests.doneBadge}</h2>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setIndex(0);
              setFlipped(false);
              setDone(false);
            }}
            className="tactile-btn inline-flex min-h-[44px] items-center justify-center rounded-xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-5 py-2 text-sm font-semibold text-white"
          >
            {t.quiz.doAnotherBatch}
          </button>
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="tactile-btn inline-flex min-h-[44px] items-center justify-center rounded-xl border-[var(--line)] bg-[var(--paper)] px-5 py-2 text-sm font-medium text-[var(--ink)]"
            >
              {exitLabel ?? t.common.back}
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!current) return null;
  const answerText = current.options[current.correct_index] ?? "";
  const isLastCard = index + 1 >= questions.length;
  const navLabels = CARD_NAV_LABELS[locale] ?? CARD_NAV_LABELS.en;
  const prevAriaLabel = prevLabel ?? navLabels.prev;
  const nextAriaLabel = isLastCard
    ? t.gamification.quests.doneBadge
    : (nextLabel ?? navLabels.next);

  return (
    <div className="mx-auto max-w-2xl space-y-4" data-testid="flashcard-deck">
      <div className="flex items-center justify-between gap-2">
        {onExit ? (
          <button
            type="button"
            onClick={() => {
              playSfx("tap", soundEnabled);
              onExit();
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 text-xs font-medium text-[var(--ink-soft)] hover:text-[var(--ink)]"
          >
            <PixelArrowLeftIcon className="h-4 w-4 shrink-0" />
            <span>{exitLabel ?? t.common.back}</span>
          </button>
        ) : (
          <span />
        )}
        <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
          {index + 1} / {questions.length}
        </span>
      </div>

      {/* Flip card */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => {
          playSfx("tap", soundEnabled);
          setFlipped((v) => !v);
        }}
        onKeyDown={(e) => {
          if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
            playSfx("tap", soundEnabled);
            setFlipped((v) => !v);
          }
        }}
        data-testid="flashcard-surface"
        aria-pressed={flipped}
        className="notebook-card relative flex min-h-[260px] w-full cursor-pointer flex-col justify-between overflow-hidden rounded-2xl p-6 text-left transition-colors hover:border-[var(--line-strong)] sm:min-h-[300px]"
      >
        {flipped && (
          <span
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[var(--emerald)]/70"
            aria-hidden="true"
          />
        )}
        <div className="flex w-full items-center justify-between gap-2">
          <span className="max-w-[75%] truncate font-mono text-xs text-[var(--ink-muted)]">
            {flipped ? t.quiz.correctFeedback : current.title_tag}
          </span>
          <PixelFlipIcon className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
        </div>

        <div className="my-4 w-full overflow-x-auto">
          {!flipped ? (
            <p className="font-serif text-2xl font-normal leading-[1.38] tracking-[-0.01em] text-[var(--ink)]">
              <MathText text={current.stem} enableLatex={current.has_latex} />
            </p>
          ) : (
            <div className="space-y-3">
              <p className="text-base font-medium leading-snug text-[var(--emerald-ink)] sm:text-lg">
                <MathText text={answerText} enableLatex={current.has_latex} />
              </p>
              <p className="text-sm leading-relaxed text-[var(--ink-soft)]">
                <MathText text={current.explanation} enableLatex={current.has_latex} />
              </p>
              {current.source_excerpt && (
                <SourceExcerpt
                  excerpt={current.source_excerpt}
                  sourceLabel={current.sourceLabel}
                  hasLatex={current.has_latex}
                />
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end">
          <kbd className="kbd-cap hidden sm:inline-flex" aria-hidden="true">
            Space
          </kbd>
        </div>
      </div>

      {/* Reuse FsrsButtons when flipped */}
      {flipped && previewDates && (
        <FsrsButtons previewDates={previewDates} onRate={handleRate} />
      )}

      {/* Prev / Next navigation */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={goPrev}
          disabled={index === 0}
          aria-label={prevAriaLabel}
          className="tactile-btn inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] disabled:opacity-40"
        >
          <PixelArrowLeftIcon className="h-4 w-4" />
          <span>{t.common.back}</span>
        </button>
        <button
          type="button"
          onClick={goNext}
          aria-label={nextAriaLabel}
          className="tactile-btn inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-4 py-2 text-sm font-semibold text-white"
        >
          <span>{isLastCard ? t.gamification.quests.doneBadge : "→"}</span>
          <PixelArrowRightIcon className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
