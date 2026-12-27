"use client";

import { useId } from "react";

interface ProgressBarProps {
  answered: number;
  total: number;
}

/**
 * Barra de progresso com estética desenhada à mão / lápis.
 * Começa visivelmente preenchida (18%) no primeiro passo para dar impulso.
 */
export function ProgressBar({ answered, total }: ProgressBarProps) {
  const uid = useId().replace(/:/g, "");
  const safeTotal = Math.max(1, total);
  const ratio = Math.min(1, Math.max(0, answered / safeTotal));
  const percent = Math.round(18 + 82 * ratio);
  const currentStep = Math.min(answered + 1, safeTotal);

  return (
    <div className="space-y-1.5" aria-label={`Progresso: ${percent}%`}>
      <div className="flex items-center justify-between text-xs font-semibold text-[var(--ink-soft)]">
        <span>
          {currentStep} de {safeTotal} questões
        </span>
        <span className="font-mono text-[var(--emerald-ink)]">{percent}%</span>
      </div>

      <div className="relative h-6 w-full select-none">
        <svg
          viewBox="0 0 400 26"
          preserveAspectRatio="none"
          className="h-full w-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <pattern
              id={`pencil-hatch-${uid}`}
              width="10"
              height="10"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(24)"
            >
              <rect width="10" height="10" fill="var(--emerald)" />
              <line
                x1="0"
                y1="3"
                x2="10"
                y2="3"
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="2"
              />
              <line
                x1="0"
                y1="8"
                x2="10"
                y2="8"
                stroke="rgba(0,0,0,0.08)"
                strokeWidth="1.2"
              />
            </pattern>
            <clipPath id={`track-clip-${uid}`}>
              <rect x="4" y="5" width="392" height="16" rx="8" />
            </clipPath>
          </defs>

          {/* Base sketchbook track */}
          <rect
            x="4"
            y="5"
            width="392"
            height="16"
            rx="8"
            fill="var(--surface)"
          />

          {/* Hand-colored pencil fill */}
          <g clipPath={`url(#track-clip-${uid})`}>
            <rect
              x="4"
              y="5"
              width={`${(392 * percent) / 100}`}
              height="16"
              rx="8"
              fill={`url(#pencil-hatch-${uid})`}
              className="transition-all duration-300 ease-out"
            />
            <line
              x1="10"
              y1="9"
              x2={`${Math.max(12, (392 * percent) / 100 - 4)}`}
              y2="9"
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </g>

          {/* Hand-drawn sketchy ink border */}
          <path
            d="M12 5.2 C 95 4.3, 210 5.8, 388 5.1 C 394.5 5.1, 396.5 8.5, 396.2 13 C 396 17.8, 394 21.1, 388 21 C 270 21.7, 130 20.4, 12 21.1 C 5.8 21.1, 3.8 17.5, 4 13 C 4.2 8.2, 6.2 5.2, 12 5.2 Z"
            fill="none"
            stroke="var(--ink)"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        {/* Little drawn pencil tip riding at the end of the fill */}
        <span
          className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ease-out"
          style={{ left: `calc(${Math.min(96, Math.max(8, percent))}%)` }}
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5 drop-shadow-xs" fill="none">
            <path
              d="M15.5 3.5L20.5 8.5L9.5 19.5L4 21L5.5 15.5L15.5 3.5Z"
              fill="var(--amber)"
              stroke="var(--ink)"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path d="M4 21L6.5 18.5" stroke="var(--coral)" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </span>
      </div>
    </div>
  );
}
