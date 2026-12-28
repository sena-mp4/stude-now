import React from "react";

interface PixelIconProps {
  className?: string;
}

const baseProps = (className?: string) => ({
  viewBox: "0 0 16 16",
  fill: "none",
  shapeRendering: "crispEdges" as const,
  className: className ?? "h-5 w-5",
  "aria-hidden": true as const,
});

export function PixelBrandIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-7 w-7")}>
      <rect x="2" y="2" width="12" height="12" fill="var(--emerald-bright)" />
      <rect x="3" y="3" width="10" height="10" fill="var(--surface)" />
      <rect x="5" y="5" width="2" height="2" fill="var(--ink)" />
      <rect x="9" y="5" width="2" height="2" fill="var(--ink)" />
      <rect x="5" y="9" width="6" height="2" fill="var(--emerald-bright)" />
      <rect x="7" y="0" width="2" height="2" fill="var(--amber)" />
      <rect x="6" y="1" width="4" height="1" fill="var(--emerald)" />
    </svg>
  );
}

export function PixelHomeIcon({ active, className }: PixelIconProps & { active?: boolean }) {
  const wall = active ? "var(--cobalt-soft)" : "var(--paper)";
  const roof = active ? "var(--cobalt-accent)" : "var(--ink-soft)";
  return (
    <svg {...baseProps(className ?? "h-6 w-6")}>
      <rect x="7" y="1" width="2" height="2" fill={roof} />
      <rect x="5" y="3" width="6" height="2" fill={roof} />
      <rect x="3" y="5" width="10" height="2" fill={roof} />
      <rect x="2" y="7" width="12" height="1" fill={roof} />
      <rect x="3" y="8" width="10" height="6" fill={wall} />
      <rect x="3" y="8" width="1" height="6" fill={roof} />
      <rect x="12" y="8" width="1" height="6" fill={roof} />
      <rect x="3" y="14" width="10" height="1" fill={roof} />
      <rect x="6" y="10" width="4" height="4" fill={active ? "var(--amber)" : "var(--line-strong)"} />
    </svg>
  );
}

export function PixelStudyIcon({ active, className }: PixelIconProps & { active?: boolean }) {
  const cover = active ? "var(--emerald-bright)" : "var(--ink-soft)";
  const page = active ? "var(--emerald-soft)" : "var(--paper)";
  return (
    <svg {...baseProps(className ?? "h-6 w-6")}>
      <rect x="2" y="3" width="12" height="11" fill={cover} />
      <rect x="3" y="4" width="4" height="9" fill={page} />
      <rect x="9" y="4" width="4" height="9" fill={page} />
      <rect x="7" y="3" width="2" height="11" fill={active ? "var(--emerald-dark)" : "var(--line-strong)"} />
      <rect x="4" y="6" width="2" height="1" fill={cover} />
      <rect x="4" y="8" width="2" height="1" fill={cover} />
      <rect x="10" y="6" width="2" height="1" fill={cover} />
      <rect x="10" y="8" width="2" height="1" fill={cover} />
    </svg>
  );
}

export function PixelAccountIcon({ active, className }: PixelIconProps & { active?: boolean }) {
  const stroke = active ? "var(--plum)" : "var(--ink-soft)";
  const fill = active ? "var(--plum-soft)" : "var(--paper)";
  return (
    <svg {...baseProps(className ?? "h-6 w-6")}>
      <rect x="6" y="2" width="4" height="4" fill={fill} />
      <rect x="5" y="2" width="1" height="4" fill={stroke} />
      <rect x="10" y="2" width="1" height="4" fill={stroke} />
      <rect x="6" y="1" width="4" height="1" fill={stroke} />
      <rect x="6" y="6" width="4" height="1" fill={stroke} />
      <rect x="4" y="8" width="8" height="2" fill={stroke} />
      <rect x="3" y="10" width="10" height="4" fill={stroke} />
      <rect x="4" y="10" width="8" height="3" fill={fill} />
    </svg>
  );
}

export function PixelFlameIcon({ active, className }: PixelIconProps & { active?: boolean }) {
  const outer = active ? "var(--coral)" : "var(--line-strong)";
  const mid = active ? "var(--amber)" : "var(--paper-elevated)";
  const core = active ? "#FFF4C2" : "var(--surface)";
  return (
    <svg {...baseProps(className ?? "h-5 w-5")}>
      <rect x="7" y="1" width="2" height="2" fill={outer} />
      <rect x="6" y="3" width="4" height="2" fill={outer} />
      <rect x="4" y="5" width="8" height="3" fill={outer} />
      <rect x="3" y="8" width="10" height="4" fill={outer} />
      <rect x="4" y="12" width="8" height="2" fill={outer} />
      <rect x="6" y="14" width="4" height="1" fill={outer} />
      <rect x="6" y="6" width="4" height="5" fill={mid} />
      <rect x="5" y="8" width="6" height="4" fill={mid} />
      <rect x="7" y="9" width="2" height="3" fill={core} />
    </svg>
  );
}

export function PixelHeartIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-4 w-4")}>
      <rect x="3" y="3" width="3" height="2" fill="currentColor" />
      <rect x="10" y="3" width="3" height="2" fill="currentColor" />
      <rect x="2" y="4" width="5" height="3" fill="currentColor" />
      <rect x="9" y="4" width="5" height="3" fill="currentColor" />
      <rect x="3" y="7" width="10" height="2" fill="currentColor" />
      <rect x="4" y="9" width="8" height="2" fill="currentColor" />
      <rect x="6" y="11" width="4" height="2" fill="currentColor" />
      <rect x="7" y="13" width="2" height="1" fill="currentColor" />
      <rect x="4" y="5" width="1" height="1" fill="#FFFFFF" opacity="0.55" />
    </svg>
  );
}

export function PixelBoltIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-4 w-4")}>
      <rect x="8" y="1" width="4" height="2" fill="currentColor" />
      <rect x="6" y="3" width="5" height="2" fill="currentColor" />
      <rect x="4" y="5" width="6" height="2" fill="currentColor" />
      <rect x="3" y="7" width="10" height="2" fill="currentColor" />
      <rect x="6" y="9" width="5" height="2" fill="currentColor" />
      <rect x="5" y="11" width="4" height="2" fill="currentColor" />
      <rect x="4" y="13" width="3" height="2" fill="currentColor" />
    </svg>
  );
}

export function PixelShieldIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-4 w-4")}>
      <rect x="3" y="2" width="10" height="2" fill="currentColor" />
      <rect x="2" y="4" width="12" height="5" fill="currentColor" />
      <rect x="3" y="9" width="10" height="2" fill="currentColor" />
      <rect x="5" y="11" width="6" height="2" fill="currentColor" />
      <rect x="7" y="13" width="2" height="1" fill="currentColor" />
      <rect x="6" y="6" width="1" height="2" fill="#FFFFFF" opacity="0.7" />
      <rect x="7" y="7" width="2" height="2" fill="#FFFFFF" opacity="0.7" />
      <rect x="9" y="5" width="1" height="2" fill="#FFFFFF" opacity="0.7" />
    </svg>
  );
}

export function PixelSnowflakeIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-4 w-4")}>
      <rect x="7" y="1" width="2" height="14" fill="currentColor" />
      <rect x="1" y="7" width="14" height="2" fill="currentColor" />
      <rect x="3" y="3" width="2" height="2" fill="currentColor" />
      <rect x="11" y="3" width="2" height="2" fill="currentColor" />
      <rect x="3" y="11" width="2" height="2" fill="currentColor" />
      <rect x="11" y="11" width="2" height="2" fill="currentColor" />
    </svg>
  );
}

export function PixelNoteIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-5 w-5")}>
      <rect x="2" y="2" width="12" height="2" fill="currentColor" />
      <rect x="7" y="4" width="2" height="10" fill="currentColor" />
      <rect x="5" y="13" width="6" height="1" fill="currentColor" />
      <rect x="2" y="4" width="2" height="2" fill="currentColor" />
      <rect x="12" y="4" width="2" height="2" fill="currentColor" />
    </svg>
  );
}

export function PixelPdfIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-5 w-5")}>
      <rect x="3" y="1" width="7" height="2" fill="currentColor" />
      <rect x="10" y="3" width="3" height="2" fill="currentColor" />
      <rect x="3" y="3" width="2" height="11" fill="currentColor" />
      <rect x="11" y="5" width="2" height="9" fill="currentColor" />
      <rect x="3" y="13" width="10" height="2" fill="currentColor" />
      <rect x="6" y="7" width="4" height="1" fill="currentColor" />
      <rect x="6" y="9" width="4" height="1" fill="currentColor" />
      <rect x="6" y="11" width="3" height="1" fill="currentColor" />
    </svg>
  );
}

export function PixelCameraIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-5 w-5")}>
      <rect x="5" y="2" width="6" height="2" fill="currentColor" />
      <rect x="1" y="4" width="14" height="9" fill="currentColor" />
      <rect x="6" y="6" width="4" height="4" fill="var(--surface)" />
      <rect x="7" y="7" width="2" height="2" fill="currentColor" />
      <rect x="11" y="5" width="2" height="1" fill="var(--amber)" />
    </svg>
  );
}

export function PixelMicIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-5 w-5")}>
      <rect x="6" y="1" width="4" height="7" fill="currentColor" />
      <rect x="4" y="6" width="1" height="3" fill="currentColor" />
      <rect x="11" y="6" width="1" height="3" fill="currentColor" />
      <rect x="5" y="9" width="6" height="1" fill="currentColor" />
      <rect x="7" y="10" width="2" height="3" fill="currentColor" />
      <rect x="5" y="13" width="6" height="1" fill="currentColor" />
    </svg>
  );
}

export function PixelStopIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-5 w-5")}>
      <rect x="3" y="3" width="10" height="10" fill="currentColor" />
    </svg>
  );
}

export function PixelHintIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-4 w-4")}>
      <rect x="5" y="1" width="6" height="2" fill="var(--amber)" />
      <rect x="4" y="3" width="8" height="4" fill="var(--amber)" />
      <rect x="5" y="7" width="6" height="2" fill="var(--amber)" />
      <rect x="6" y="3" width="2" height="2" fill="#FFF4C2" />
      <rect x="6" y="10" width="4" height="1" fill="var(--ink-soft)" />
      <rect x="6" y="12" width="4" height="1" fill="var(--ink-soft)" />
      <rect x="7" y="13" width="2" height="1" fill="var(--ink-soft)" />
    </svg>
  );
}

export function PixelSunIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-5 w-5")}>
      <rect x="7" y="1" width="2" height="2" fill="var(--amber)" />
      <rect x="7" y="13" width="2" height="2" fill="var(--amber)" />
      <rect x="1" y="7" width="2" height="2" fill="var(--amber)" />
      <rect x="13" y="7" width="2" height="2" fill="var(--amber)" />
      <rect x="3" y="3" width="2" height="2" fill="var(--amber)" />
      <rect x="11" y="3" width="2" height="2" fill="var(--amber)" />
      <rect x="3" y="11" width="2" height="2" fill="var(--amber)" />
      <rect x="11" y="11" width="2" height="2" fill="var(--amber)" />
      <rect x="5" y="5" width="6" height="6" fill="var(--amber)" />
      <rect x="6" y="6" width="2" height="2" fill="#FFF4C2" />
    </svg>
  );
}

export function PixelMoonIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-5 w-5")}>
      <rect x="6" y="2" width="4" height="2" fill="var(--cobalt-accent)" />
      <rect x="4" y="4" width="4" height="2" fill="var(--cobalt-accent)" />
      <rect x="3" y="6" width="4" height="4" fill="var(--cobalt-accent)" />
      <rect x="4" y="10" width="5" height="2" fill="var(--cobalt-accent)" />
      <rect x="6" y="12" width="5" height="2" fill="var(--cobalt-accent)" />
      <rect x="11" y="10" width="2" height="2" fill="var(--cobalt-accent)" />
      <rect x="11" y="3" width="2" height="2" fill="var(--amber)" />
    </svg>
  );
}

export function PixelVolumeOnIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-4 w-4")}>
      <rect x="2" y="6" width="3" height="4" fill="currentColor" />
      <rect x="5" y="4" width="2" height="8" fill="currentColor" />
      <rect x="7" y="3" width="2" height="10" fill="currentColor" />
      <rect x="11" y="6" width="1" height="4" fill="currentColor" />
      <rect x="13" y="4" width="1" height="8" fill="currentColor" />
    </svg>
  );
}

export function PixelVolumeOffIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-4 w-4")}>
      <rect x="2" y="6" width="3" height="4" fill="currentColor" />
      <rect x="5" y="4" width="2" height="8" fill="currentColor" />
      <rect x="7" y="3" width="2" height="10" fill="currentColor" />
      <rect x="11" y="5" width="1" height="1" fill="var(--coral)" />
      <rect x="12" y="6" width="1" height="4" fill="var(--coral)" />
      <rect x="13" y="5" width="1" height="1" fill="var(--coral)" />
      <rect x="11" y="10" width="1" height="1" fill="var(--coral)" />
      <rect x="13" y="10" width="1" height="1" fill="var(--coral)" />
    </svg>
  );
}

export function PixelCheckIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-4 w-4")}>
      <rect x="2" y="8" width="2" height="2" fill="currentColor" />
      <rect x="4" y="10" width="2" height="2" fill="currentColor" />
      <rect x="6" y="8" width="2" height="2" fill="currentColor" />
      <rect x="8" y="6" width="2" height="2" fill="currentColor" />
      <rect x="10" y="4" width="2" height="2" fill="currentColor" />
      <rect x="12" y="2" width="2" height="2" fill="currentColor" />
    </svg>
  );
}

export function PixelCrossIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-4 w-4")}>
      <rect x="3" y="3" width="2" height="2" fill="currentColor" />
      <rect x="5" y="5" width="2" height="2" fill="currentColor" />
      <rect x="7" y="7" width="2" height="2" fill="currentColor" />
      <rect x="9" y="9" width="2" height="2" fill="currentColor" />
      <rect x="11" y="11" width="2" height="2" fill="currentColor" />
      <rect x="11" y="3" width="2" height="2" fill="currentColor" />
      <rect x="9" y="5" width="2" height="2" fill="currentColor" />
      <rect x="5" y="9" width="2" height="2" fill="currentColor" />
      <rect x="3" y="11" width="2" height="2" fill="currentColor" />
    </svg>
  );
}

export function PixelBellIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-5 w-5")}>
      <rect x="7" y="1" width="2" height="2" fill="var(--amber)" />
      <rect x="5" y="3" width="6" height="2" fill="var(--amber)" />
      <rect x="4" y="5" width="8" height="4" fill="var(--amber)" />
      <rect x="2" y="9" width="12" height="2" fill="var(--amber)" />
      <rect x="6" y="12" width="4" height="2" fill="var(--ink-soft)" />
    </svg>
  );
}

export function PixelTargetIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-4 w-4")}>
      <rect x="4" y="2" width="8" height="2" fill="currentColor" />
      <rect x="4" y="12" width="8" height="2" fill="currentColor" />
      <rect x="2" y="4" width="2" height="8" fill="currentColor" />
      <rect x="12" y="4" width="2" height="8" fill="currentColor" />
      <rect x="6" y="6" width="4" height="4" fill="var(--coral)" />
      <rect x="7" y="7" width="2" height="2" fill="#FFFFFF" />
    </svg>
  );
}

export function PixelFlipIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-4 w-4")}>
      <rect x="3" y="4" width="10" height="2" fill="currentColor" />
      <rect x="11" y="2" width="2" height="2" fill="currentColor" />
      <rect x="11" y="6" width="2" height="2" fill="currentColor" />
      <rect x="3" y="10" width="10" height="2" fill="currentColor" />
      <rect x="3" y="8" width="2" height="2" fill="currentColor" />
      <rect x="3" y="12" width="2" height="2" fill="currentColor" />
    </svg>
  );
}

export function PixelGlobeIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-4 w-4")}>
      <rect x="5" y="2" width="6" height="1" fill="currentColor" />
      <rect x="3" y="4" width="10" height="1" fill="currentColor" />
      <rect x="2" y="7" width="12" height="2" fill="currentColor" />
      <rect x="3" y="11" width="10" height="1" fill="currentColor" />
      <rect x="5" y="13" width="6" height="1" fill="currentColor" />
      <rect x="2" y="5" width="2" height="6" fill="currentColor" />
      <rect x="12" y="5" width="2" height="6" fill="currentColor" />
      <rect x="7" y="2" width="2" height="12" fill="currentColor" />
    </svg>
  );
}

export function PixelArrowLeftIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-4 w-4")}>
      <rect x="6" y="3" width="2" height="2" fill="currentColor" />
      <rect x="4" y="5" width="2" height="2" fill="currentColor" />
      <rect x="2" y="7" width="12" height="2" fill="currentColor" />
      <rect x="4" y="9" width="2" height="2" fill="currentColor" />
      <rect x="6" y="11" width="2" height="2" fill="currentColor" />
    </svg>
  );
}

export function PixelArrowRightIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-4 w-4")}>
      <rect x="8" y="3" width="2" height="2" fill="currentColor" />
      <rect x="10" y="5" width="2" height="2" fill="currentColor" />
      <rect x="2" y="7" width="12" height="2" fill="currentColor" />
      <rect x="10" y="9" width="2" height="2" fill="currentColor" />
      <rect x="8" y="11" width="2" height="2" fill="currentColor" />
    </svg>
  );
}

export function PixelCardsIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-4 w-4")}>
      <rect x="2" y="4" width="9" height="9" fill="currentColor" opacity="0.35" />
      <rect x="5" y="2" width="9" height="9" fill="currentColor" />
      <rect x="7" y="4" width="5" height="2" fill="var(--surface)" />
      <rect x="7" y="7" width="3" height="1" fill="var(--surface)" />
    </svg>
  );
}

export function PixelSparkIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-4 w-4")}>
      <rect x="7" y="1" width="2" height="14" fill="currentColor" />
      <rect x="1" y="7" width="14" height="2" fill="currentColor" />
      <rect x="5" y="5" width="6" height="6" fill="currentColor" />
      <rect x="7" y="7" width="2" height="2" fill="#FFF4C2" />
    </svg>
  );
}

export function PixelDownloadIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-4 w-4")}>
      <rect x="7" y="2" width="2" height="7" fill="currentColor" />
      <rect x="4" y="7" width="2" height="2" fill="currentColor" />
      <rect x="10" y="7" width="2" height="2" fill="currentColor" />
      <rect x="6" y="9" width="4" height="2" fill="currentColor" />
      <rect x="2" y="12" width="12" height="2" fill="currentColor" />
    </svg>
  );
}

export function PixelTrashIcon({ className }: PixelIconProps) {
  return (
    <svg {...baseProps(className ?? "h-4 w-4")}>
      <rect x="6" y="1" width="4" height="2" fill="currentColor" />
      <rect x="2" y="3" width="12" height="2" fill="currentColor" />
      <rect x="3" y="5" width="10" height="9" fill="currentColor" />
      <rect x="5" y="7" width="1" height="5" fill="var(--surface)" />
      <rect x="7" y="7" width="2" height="5" fill="var(--surface)" />
      <rect x="10" y="7" width="1" height="5" fill="var(--surface)" />
    </svg>
  );
}
