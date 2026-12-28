"use client";

export type MascotMood =
  | "idle"
  | "thinking"
  | "cheering"
  | "encouraging"
  | "streak"
  | "celebrate";

interface MascotCompanionProps {
  mood?: MascotMood;
  speech?: string;
  size?: "sm" | "md" | "lg";
  compact?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<MascotCompanionProps["size"]>, string> = {
  sm: "h-10 w-10",
  md: "h-14 w-14",
  lg: "h-20 w-20",
};

/**
 * "Brio" — Original geometric stationery companion (rounded notepad + nib-spark cap).
 * Zero bird/owl anatomy and zero third-party mascot traits.
 */
export function MascotCompanion({
  mood = "idle",
  speech,
  size = "md",
  compact = false,
  className = "",
}: MascotCompanionProps) {
  const isHappy = mood === "cheering" || mood === "celebrate" || mood === "streak";
  const isThinking = mood === "thinking";
  const isEncouraging = mood === "encouraging";

  const bodyFill =
    mood === "streak"
      ? "var(--amber-soft)"
      : mood === "encouraging"
        ? "var(--cobalt-soft)"
        : "var(--emerald-soft)";
  const accentStroke =
    mood === "streak"
      ? "var(--amber-dark)"
      : mood === "encouraging"
        ? "var(--cobalt)"
        : "var(--emerald-dark)";
  const sparkColor =
    mood === "streak" || mood === "celebrate" ? "var(--amber)" : "var(--emerald-bright)";

  const avatar = (
    <div
      className={`relative shrink-0 select-none ${
        mood === "celebrate" ? "animate-mascot-celebrate" : ""
      }`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" fill="none" className={SIZE_CLASSES[size]}>
        {/* Top pencil-spark antenna */}
        <path
          d="M32 6V12"
          stroke={accentStroke}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="32" cy="5.5" r="3.5" fill={sparkColor} stroke="var(--ink)" strokeWidth="1.8" />

        {/* Rounded stationery notepad body */}
        <rect
          x="11"
          y="13"
          width="42"
          height="42"
          rx="14"
          fill={bodyFill}
          stroke="var(--ink)"
          strokeWidth="2.8"
        />

        {/* Spiral notebook top tabs (original stationery detail) */}
        <path
          d="M21 11V16M32 11V16M43 11V16"
          stroke="var(--ink)"
          strokeWidth="2.6"
          strokeLinecap="round"
        />

        {/* Inner rounded visor */}
        <rect
          x="17"
          y="22"
          width="30"
          height="24"
          rx="9"
          fill="var(--surface)"
          stroke="var(--line-strong)"
          strokeWidth="2"
        />

        {/* Expressive geometric eyes */}
        {isHappy ? (
          <>
            <path
              d="M22.5 32.5C23.5 29.8 26.5 29.8 27.5 32.5"
              stroke="var(--ink)"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <path
              d="M36.5 32.5C37.5 29.8 40.5 29.8 41.5 32.5"
              stroke="var(--ink)"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </>
        ) : isThinking ? (
          <>
            <circle cx="25" cy="31.5" r="2.4" fill="var(--ink)" />
            <path
              d="M36.5 31.5H41.5"
              stroke="var(--ink)"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <circle cx="25" cy="31.5" r="2.5" fill="var(--ink)" />
            <circle cx="39" cy="31.5" r="2.5" fill="var(--ink)" />
            <circle cx="25.8" cy="30.6" r="0.8" fill="var(--surface)" />
            <circle cx="39.8" cy="30.6" r="0.8" fill="var(--surface)" />
          </>
        )}

        {/* Mouth expression */}
        {isHappy && (
          <path
            d="M27.5 37.5C29.5 40.2 34.5 40.2 36.5 37.5"
            stroke={accentStroke}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        )}
        {mood === "idle" && (
          <path
            d="M28.5 38C30.5 39.6 33.5 39.6 35.5 38"
            stroke="var(--ink)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        )}
        {isThinking && (
          <circle cx="32" cy="38.5" r="2" fill="var(--amber)" />
        )}
        {isEncouraging && (
          <path
            d="M28.5 38.8C30.5 37.8 33.5 37.8 35.5 38.8"
            stroke="var(--cobalt)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        )}

        {/* Side spark accents on celebrate/streak */}
        {(mood === "celebrate" || mood === "streak") && (
          <>
            <path
              d="M5.5 23L8.5 24.5M6.5 31L9 30.5"
              stroke="var(--amber)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M58.5 23L55.5 24.5M57.5 31L55 30.5"
              stroke="var(--emerald-bright)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </>
        )}
      </svg>
    </div>
  );

  if (!speech) {
    return <div className={`inline-flex items-center ${className}`}>{avatar}</div>;
  }

  return (
    <div
      className={`flex items-center gap-3 ${compact ? "" : "rounded-2xl border-2 border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 shadow-[var(--shadow-paper)]"} ${className}`}
    >
      {avatar}
      <div className="min-w-0 flex-1 rounded-2xl border-2 border-[var(--line)] bg-[var(--paper)] px-3.5 py-2 text-xs font-bold leading-snug text-[var(--ink-soft)] sm:text-sm">
        {speech}
      </div>
    </div>
  );
}
