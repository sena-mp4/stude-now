"use client";

import { useEffect, useState } from "react";
import {
  deserializeCard,
  formatDueDelta,
  newCard,
  previewDue,
  serializeCard,
  type FsrsRatingKey,
} from "@/domain/fsrs";
import type { StoredQuestion } from "@/domain/question";
import { useI18n } from "@/i18n/context";
import { loadLocalState, saveLocalState } from "@/services/local-store";
import { playSfx } from "@/services/sfx";
import { MathText } from "./MathText";
import { PixelArrowLeftIcon, PixelArrowRightIcon, PixelFlipIcon } from "./PixelIcons";
import { SourceExcerpt } from "./SourceExcerpt";

interface FlashcardDeckProps {
  questions: StoredQuestion[];
  onExit?: () => void;
  exitLabel?: string;
}

const RATINGS: readonly FsrsRatingKey[] = ["errei", "dificil", "bom", "facil"];

export function FlashcardDeck({ questions, onExit, exitLabel }: FlashcardDeckProps) {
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
      <div className="space-y-3 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] p-6 text-center shadow-[var(--shadow-paper)]">
        <p className="text-sm font-extrabold text-[var(--ink-soft)]">
          {t.capture.noQuestionsGenerated}
        </p>
        {onExit && (
          <button
            type="button"
            onClick={onExit}
            className="tactile-btn inline-flex min-h-[44px] items-center justify-center rounded-2xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--paper)] px-5 py-2 text-xs font-extrabold text-[var(--ink)]"
          >
            {exitLabel ?? t.common.back}
          </button>
        )}
      </div>
    );
  }

  if (done) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 rounded-3xl border-2 border-[var(--emerald-bright)] bg-[var(--surface)] p-6 text-center shadow-[var(--shadow-card)]">
        <h2 className="text-xl font-extrabold text-[var(--ink)]">{t.gamification.quests.doneBadge}</h2>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setIndex(0);
              setFlipped(false);
              setDone(false);
            }}
            className="tactile-btn inline-flex min-h-[48px] items-center justify-center rounded-2xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-6 py-2 text-sm font-extrabold text-white"
          >
            {t.quiz.doAnotherBatch}
          </button>
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="tactile-btn inline-flex min-h-[48px] items-center justify-center rounded-2xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--paper)] px-6 py-2 text-sm font-extrabold text-[var(--ink)]"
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
  const now = new Date();

  return (
    <div className="mx-auto max-w-2xl space-y-4" data-testid="flashcard-deck">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] px-4 py-2.5 shadow-[var(--shadow-paper)]">
        {onExit && (
          <button
            type="button"
            onClick={() => {
              playSfx("tap", soundEnabled);
              onExit();
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-extrabold text-[var(--ink-soft)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
          >
            <PixelArrowLeftIcon className="h-4 w-4 shrink-0" />
            <span>{exitLabel ?? t.common.back}</span>
          </button>
        )}
        <span className="font-mono text-xs font-extrabold text-[var(--ink-soft)]">
          {index + 1} / {questions.length}
        </span>
      </div>

      {/* Quizlet-style tactile flip card */}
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
        className="tactile-btn flex min-h-[260px] w-full cursor-pointer flex-col justify-between rounded-3xl border-2 border-[var(--line)] border-b-4 border-b-[var(--line-strong)] bg-[var(--surface)] p-5 text-left shadow-[var(--shadow-card)] sm:min-h-[300px] sm:p-7"
      >
        <div className="flex w-full items-center justify-between gap-2">
          <span
            className={`max-w-[75%] break-words rounded-xl px-2.5 py-1 text-[11px] font-extrabold ${
              flipped
                ? "bg-[var(--emerald-soft)] text-[var(--emerald-ink)]"
                : "bg-[var(--cobalt-soft)] text-[var(--cobalt-ink)]"
            }`}
          >
            {flipped ? t.quiz.correctFeedback : current.title_tag}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-[var(--ink-muted)]">
            <PixelFlipIcon className="h-4 w-4" />
            <span className="hidden sm:inline">Space</span>
          </span>
        </div>

        <div className="my-4 w-full overflow-x-auto">
          {!flipped ? (
            <p className="font-serif text-lg font-medium leading-relaxed text-[var(--ink)] sm:text-xl">
              <MathText text={current.stem} enableLatex={current.has_latex} />
            </p>
          ) : (
            <div className="space-y-3">
              <p className="text-base font-extrabold leading-snug text-[var(--emerald-ink)] sm:text-lg">
                <MathText text={answerText} enableLatex={current.has_latex} />
              </p>
              <p className="text-xs leading-relaxed text-[var(--ink-soft)] sm:text-sm">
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

        <div className="flex w-full items-center justify-center border-t border-dashed border-[var(--line)] pt-2.5 text-xs font-bold text-[var(--ink-muted)]">
          {flipped ? "← / → · 1–4" : "↻"}
        </div>
      </div>

      {/* FSRS quick rating when flipped */}
      {flipped && previewDates && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {RATINGS.map((rating, idx) => {
            const delta = formatDueDelta(previewDates[rating], now, locale);
            const style =
              rating === "errei"
                ? "border-[var(--coral)] border-b-[var(--coral-dark)] bg-[var(--coral-soft)] text-[var(--coral-ink)]"
                : rating === "dificil"
                  ? "border-[var(--amber)] border-b-[var(--amber-dark)] bg-[var(--amber-soft)] text-[var(--amber-ink)]"
                  : rating === "bom"
                    ? "border-[var(--emerald)] border-b-[var(--emerald-dark)] bg-[var(--emerald-soft)] text-[var(--emerald-ink)]"
                    : "border-[var(--cobalt)] border-b-[var(--cobalt-dark)] bg-[var(--cobalt-soft)] text-[var(--cobalt-ink)]";
            return (
              <button
                key={rating}
                type="button"
                onClick={() => handleRate(rating)}
                className={`tactile-btn flex min-h-[56px] flex-col items-center justify-center rounded-2xl px-2 py-2 text-xs font-extrabold ${style}`}
              >
                <span>
                  {idx + 1}. {t.quiz.fsrs[rating]}
                </span>
                <span className="font-mono text-[10px] opacity-85">{delta}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Prev / Next navigation */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={goPrev}
          disabled={index === 0}
          className="tactile-btn inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] px-4 py-2 text-sm font-extrabold text-[var(--ink)] disabled:opacity-40"
        >
          <PixelArrowLeftIcon className="h-4 w-4" />
          <span>{t.common.back}</span>
        </button>
        <button
          type="button"
          onClick={goNext}
          className="tactile-btn inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-4 py-2 text-sm font-extrabold text-white"
        >
          <span>{index + 1 >= questions.length ? t.gamification.quests.doneBadge : "→"}</span>
          <PixelArrowRightIcon className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
