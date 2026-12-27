"use client";

interface ReadinessRingProps {
  percent: number;
  label: string;
  size?: number;
}

export function ReadinessRing({ percent, label, size = 44 }: ReadinessRingProps) {
  const stroke = 4;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(1, Math.max(0, percent));
  const offset = circumference * (1 - clamped);

  return (
    <div className="flex items-center gap-3">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="shrink-0 -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--line)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--sage)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-wider text-[var(--ink-muted)]">
          Anel de prontidão
        </p>
        <p className="text-sm font-medium text-[var(--ink)]">{label}</p>
      </div>
    </div>
  );
}
