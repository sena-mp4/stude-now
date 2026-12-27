"use client";

interface ReadinessRingProps {
  percent: number;
  label: string;
  size?: number;
}

export function ReadinessRing({ percent, label, size = 72 }: ReadinessRingProps) {
  const stroke = size >= 64 ? 6.5 : 5;
  const radius = (size - stroke - 4) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(1, Math.max(0, percent));
  const offset = circumference * (1 - clamped);
  const displayPercent = Math.round(clamped * 100);

  return (
    <div className="flex items-center gap-3.5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          aria-hidden="true"
        >
          {/* Subtle hand-drawn outer guide */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="var(--paper)"
            stroke="var(--line)"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--emerald)"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-300"
          />
        </svg>
        <span
          className={`pointer-events-none absolute inset-0 flex items-center justify-center font-mono font-bold text-[var(--ink)] ${
            size >= 64 ? "text-base" : "text-xs"
          }`}
        >
          {displayPercent}%
        </span>
      </div>

      <div className="min-w-0">
        <p className="text-sm font-bold leading-snug text-[var(--ink)]">{label}</p>
      </div>
    </div>
  );
}
