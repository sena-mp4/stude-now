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

const SIZE_MAP = {
  sm: 40,
  md: 56,
  lg: 80,
};

/**
 * "Brio" — original pixel-art companion for stude.now.
 * Crisp 16x16 pixel grid with no third-party mascot elements.
 */
export function MascotCompanion({
  mood = "idle",
  speech,
  size = "md",
  compact = false,
  className = "",
}: MascotCompanionProps) {
  const px = SIZE_MAP[size];
  const isCheering = mood === "cheering" || mood === "celebrate";
  const isStreak = mood === "streak";
  const isThinking = mood === "thinking";
  const isEncouraging = mood === "encouraging";

  const animClass =
    mood === "celebrate" || isCheering
      ? "animate-mascot-celebrate"
      : "";

  const bodyFill = isStreak
    ? "#FDE68A"
    : mood === "celebrate"
      ? "#DCFCE7"
      : "var(--surface)";

  const accentBar = isStreak
    ? "var(--amber)"
    : isEncouraging
      ? "var(--coral)"
      : isThinking
        ? "var(--cobalt-accent)"
        : "var(--emerald-bright)";

  return (
    <div
      className={`inline-flex items-center gap-3 ${compact ? "flex-row" : "flex-col sm:flex-row"} ${className}`}
      data-testid="mascot-companion"
      data-mood={mood}
    >
      <div className={`relative shrink-0 ${animClass}`} style={{ width: px, height: px }}>
        <svg
          width={px}
          height={px}
          viewBox="0 0 16 16"
          fill="none"
          shapeRendering="crispEdges"
          aria-hidden="true"
        >
          {/* Antenna / spark */}
          <rect x="7" y="1" width="2" height="2" fill={isStreak ? "var(--coral)" : "var(--amber)"} />
          <rect x="7" y="3" width="2" height="1" fill="var(--ink)" />

          {/* Outer pixel outline */}
          <rect x="3" y="4" width="10" height="10" fill="var(--ink)" />
          <rect x="2" y="5" width="12" height="8" fill="var(--ink)" />

          {/* Inner card face */}
          <rect x="3" y="5" width="10" height="8" fill={bodyFill} />
          <rect x="4" y="4" width="8" height="10" fill={bodyFill} />

          {/* Top accent headband */}
          <rect x="3" y="5" width="10" height="2" fill={accentBar} />

          {/* Pixel arms when cheering or celebrating */}
          {isCheering && (
            <>
              <rect x="0" y="6" width="2" height="2" fill={accentBar} />
              <rect x="14" y="6" width="2" height="2" fill={accentBar} />
              <rect x="1" y="8" width="1" height="1" fill="var(--ink)" />
              <rect x="14" y="8" width="1" height="1" fill="var(--ink)" />
            </>
          )}

          {/* Side sparkles for celebrate/streak */}
          {(mood === "celebrate" || isStreak) && (
            <>
              <rect x="1" y="1" width="2" height="1" fill="var(--amber)" />
              <rect x="13" y="2" width="2" height="1" fill="var(--amber)" />
              <rect x="14" y="1" width="1" height="2" fill="var(--coral)" />
            </>
          )}

          {/* Cheeks */}
          <rect x="4" y="10" width="2" height="1" fill="var(--coral)" opacity="0.4" />
          <rect x="10" y="10" width="2" height="1" fill="var(--coral)" opacity="0.4" />

          {/* Eyes by mood */}
          {isCheering ? (
            <>
              <rect x="5" y="8" width="2" height="1" fill="var(--ink)" />
              <rect x="9" y="8" width="2" height="1" fill="var(--ink)" />
              <rect x="4" y="9" width="1" height="1" fill="var(--ink)" />
              <rect x="11" y="9" width="1" height="1" fill="var(--ink)" />
            </>
          ) : isThinking ? (
            <>
              <rect x="5" y="8" width="2" height="2" fill="var(--ink)" />
              <rect x="9" y="7" width="2" height="2" fill="var(--ink)" />
              <rect x="6" y="8" width="1" height="1" fill="#FFFFFF" />
              <rect x="10" y="7" width="1" height="1" fill="#FFFFFF" />
            </>
          ) : (
            <>
              <rect x="5" y="8" width="2" height="2" fill="var(--ink)" />
              <rect x="9" y="8" width="2" height="2" fill="var(--ink)" />
              <rect x="5" y="8" width="1" height="1" fill="#FFFFFF" />
              <rect x="9" y="8" width="1" height="1" fill="#FFFFFF" />
            </>
          )}

          {/* Mouth by mood */}
          {isCheering ? (
            <>
              <rect x="6" y="11" width="4" height="1" fill="var(--emerald-dark)" />
              <rect x="7" y="12" width="2" height="1" fill="var(--coral)" />
            </>
          ) : isEncouraging ? (
            <rect x="6" y="11" width="4" height="1" fill="var(--ink)" />
          ) : isThinking ? (
            <rect x="7" y="11" width="3" height="1" fill="var(--ink)" />
          ) : (
            <>
              <rect x="6" y="11" width="1" height="1" fill="var(--ink)" />
              <rect x="7" y="12" width="2" height="1" fill="var(--ink)" />
              <rect x="9" y="11" width="1" height="1" fill="var(--ink)" />
            </>
          )}

          {/* Feet */}
          <rect x="4" y="14" width="3" height="2" fill="var(--ink)" />
          <rect x="9" y="14" width="3" height="2" fill="var(--ink)" />
        </svg>
      </div>

      {speech && (
        <div
          className="relative rounded-2xl border-2 border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold leading-snug text-[var(--ink)] shadow-[var(--shadow-paper)] sm:text-sm"
          role="status"
        >
          {speech}
        </div>
      )}
    </div>
  );
}
