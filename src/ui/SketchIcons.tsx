"use client";

import type { AreaId } from "@/config/areas";

interface IconProps {
  className?: string;
}

/** Hand-drawn pencil & spark logo mark for Rascunho */
export function SketchBrandIcon({ className = "h-7 w-7" }: IconProps) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 30.5C11 29.5 21 30 30.5 28.8"
        stroke="var(--emerald)"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M23.5 6.5L29.5 12.5L14 28L7 29.5L8.5 22.5L23.5 6.5Z"
        fill="var(--amber-soft)"
        stroke="var(--ink)"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M20.2 9.8L26.2 15.8" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
      <path d="M8.8 22.6L13.8 27.6" stroke="var(--ink)" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M7 29.5L9.8 26.7" stroke="var(--coral)" strokeWidth="2.4" strokeLinecap="round" />
      <path
        d="M28 4.2L29.2 2M32.5 8.5L34.5 7.5M32 13.5L34 14.2"
        stroke="var(--amber)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Expressive hand-drawn flame for streak (lit or unlit ember with character) */
export function SketchFlameIcon({
  active,
  className = "h-5 w-5",
}: IconProps & { active: boolean }) {
  if (!active) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path
          d="M14.2 4.5C14.8 8.8 19.5 10.6 19.5 16.2C19.5 19.8 17 22.8 14 22.8C10.8 22.8 8.5 20.1 8.5 16.6C8.5 13.4 10.4 11.4 11.4 9.5C12.1 11.2 13 11.7 13.5 11.2C13.9 9.2 13.7 6.8 14.2 4.5Z"
          fill="var(--paper-elevated)"
          stroke="var(--ink-muted)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="2.5 1.5"
        />
        <path
          d="M14 14.5C15.4 16 16 17.5 15.5 19.2C14.8 20.3 13.1 20.3 12.5 19C12 17.8 12.7 16.1 14 14.5Z"
          fill="var(--amber-soft)"
          stroke="var(--amber-dark)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M10 3.8L8.8 2.6M18.8 4.2L20.2 3"
          stroke="var(--amber)"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M14.4 3.2C15.2 8.2 21 10.2 21 16.4C21 20.8 17.8 24 14 24C10 24 7 20.9 7 16.7C7 13.1 9.4 10.8 10.6 8.4C11.4 10.6 12.6 11.2 13.2 10.6C13.7 8.4 13.6 5.8 14.4 3.2Z"
        fill="var(--amber)"
        stroke="var(--amber-dark)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14.2 13C16.2 15.2 17 17.3 16.2 19.6C15.3 21.1 12.7 21.2 11.8 19.4C11 17.7 12.3 15.3 14.2 13Z"
        fill="#FFF4CC"
      />
    </svg>
  );
}

/** Hand-drawn sun icon for dark->light toggle */
export function SketchSunIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <circle
        cx="14"
        cy="14"
        r="5.2"
        fill="var(--amber-soft)"
        stroke="var(--amber-dark)"
        strokeWidth="2.1"
      />
      <path
        d="M14 3.2V6M14 22V24.8M3.2 14H6M22 14H24.8M6.3 6.3L8.4 8.4M19.6 19.6L21.7 21.7M21.7 6.3L19.6 8.4M8.4 19.6L6.3 21.7"
        stroke="var(--amber)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Hand-drawn crescent moon with tiny stars for light->dark toggle */
export function SketchMoonIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M21.5 16.8A8.3 8.3 0 0 1 11.2 6.5a8.4 8.4 0 1 0 10.3 10.3Z"
        fill="var(--plum-soft)"
        stroke="var(--plum)"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M20.5 6.5V9.5M19 8H22"
        stroke="var(--amber)"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <circle cx="23.5" cy="12" r="1.1" fill="var(--amber)" />
    </svg>
  );
}

/** Cute hand-drawn ringing bell for Reminders */
export function SketchBellIcon({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M6.5 10.5C5.2 12.2 4.8 14.3 5.2 16.5M25.5 10.5C26.8 12.2 27.2 14.3 26.8 16.5"
        stroke="var(--amber)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M16 5.5C11.8 5.5 9.2 8.7 9.2 13.4C9.2 17.8 7.5 19.8 6.5 21.5H25.5C24.5 19.8 22.8 17.8 22.8 13.4C22.8 8.7 20.2 5.5 16 5.5Z"
        fill="var(--amber-soft)"
        stroke="var(--ink)"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M13 21.8C13.4 23.8 14.6 25 16 25C17.4 25 18.6 23.8 19 21.8"
        stroke="var(--amber-dark)"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <circle cx="16" cy="4.2" r="1.5" fill="var(--ink)" />
    </svg>
  );
}

/** Hand-drawn spark/idea doodle for Hint button */
export function SketchHintIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M14 5C10.1 5 7.4 7.7 7.4 11.4C7.4 13.9 8.8 15.6 10.2 17.2C10.8 17.9 11.1 18.7 11.2 19.6H16.8C16.9 18.7 17.2 17.9 17.8 17.2C19.2 15.6 20.6 13.9 20.6 11.4C20.6 7.7 17.9 5 14 5Z"
        fill="var(--amber-soft)"
        stroke="var(--amber-dark)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M11.6 22.5H16.4M12.5 25H15.5"
        stroke="var(--ink)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M14 1.8V3.2M4.2 6.8L5.5 7.8M23.8 6.8L22.5 7.8"
        stroke="var(--amber)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Hand-drawn confident checkmark for Confirm button */
export function SketchCheckIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4.5 12.8L9.6 17.8L19.8 6.6"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Hand-drawn theme illustrations for the 4 broad subject areas */
export function SketchAreaIcon({
  area,
  className = "h-10 w-10",
}: IconProps & { area: AreaId }) {
  if (area === "psicologia") {
    return (
      <svg viewBox="0 0 44 44" fill="none" className={className} aria-hidden="true">
        <path
          d="M15 34C10 33 7.5 28.5 8.5 23.8C6.5 21 7.2 16 10.6 14.2C11.4 10 15.5 7.8 19.6 9.2C21.2 8 23.6 8 25.2 9.2C29.4 7.8 33.4 10.4 34 14.6C37.2 16.5 37.6 21.2 35.4 24C36.4 28.6 33.6 33 28.8 34"
          fill="var(--emerald-soft)"
          stroke="var(--emerald-dark)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M22 10.5V33.5M14.5 18.5C17 18.5 19 20 19 22.5M29.5 18.5C27 18.5 25 20 25 22.5M15.5 26.5C17.8 25.5 19.5 26.2 21 28"
          stroke="var(--emerald-dark)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="29" cy="26.5" r="2.2" fill="var(--amber)" />
      </svg>
    );
  }

  if (area === "ciencias-sociais") {
    return (
      <svg viewBox="0 0 44 44" fill="none" className={className} aria-hidden="true">
        <circle
          cx="15.5"
          cy="15"
          r="5"
          fill="var(--plum-soft)"
          stroke="var(--plum-dark)"
          strokeWidth="2.3"
        />
        <circle
          cx="29"
          cy="16.5"
          r="4.5"
          fill="var(--amber-soft)"
          stroke="var(--plum-dark)"
          strokeWidth="2.3"
        />
        <path
          d="M7.5 33.5C8 27.2 11.4 24 15.8 24C20.2 24 23.4 27.2 23.8 33.5"
          fill="var(--plum-soft)"
          stroke="var(--plum-dark)"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path
          d="M23.5 33.5C24 28.3 26.8 25.5 30.2 25.5C33.6 25.5 36.2 28.3 36.5 33.5"
          stroke="var(--plum-dark)"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path
          d="M21.5 10.5L24.5 8.5"
          stroke="var(--plum)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (area === "humanas") {
    return (
      <svg viewBox="0 0 44 44" fill="none" className={className} aria-hidden="true">
        <path
          d="M7.5 12.5C12.5 10.8 18 11.5 22 14.8C26 11.5 31.5 10.8 36.5 12.5V32.5C31.5 30.8 26 31.5 22 34.5C18 31.5 12.5 30.8 7.5 32.5V12.5Z"
          fill="var(--amber-soft)"
          stroke="var(--amber-dark)"
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <path d="M22 14.8V34.2" stroke="var(--amber-dark)" strokeWidth="2.2" strokeLinecap="round" />
        <path
          d="M12 18.5H17.5M12 23H17.5M26.5 18.5H32M26.5 23H32"
          stroke="var(--ink-soft)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // exatas
  return (
    <svg viewBox="0 0 44 44" fill="none" className={className} aria-hidden="true">
      <rect
        x="8"
        y="9"
        width="28"
        height="26"
        rx="6"
        fill="var(--cobalt-soft)"
        stroke="var(--cobalt-dark)"
        strokeWidth="2.3"
      />
      <path
        d="M14 27C17 18 20.5 15 23.5 22C26 27.5 28.5 20.5 31 15.5"
        stroke="var(--cobalt-dark)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M13.5 15.5H18.5M16 13V18"
        stroke="var(--amber-dark)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="30" cy="27.5" r="2" fill="var(--emerald)" />
    </svg>
  );
}

/** 3 Friendly hand-drawn Navigation Icons */
export function SketchNavHome({ active, className = "h-6 w-6" }: IconProps & { active: boolean }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M4.5 13L14 5L23.5 13"
        stroke={active ? "var(--emerald-dark)" : "currentColor"}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7.5 11.5V22.5H20.5V11.5"
        fill={active ? "var(--emerald-soft)" : "none"}
        stroke={active ? "var(--emerald-dark)" : "currentColor"}
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      <path
        d="M12 22.5V16.5H16V22.5"
        stroke={active ? "var(--emerald-dark)" : "currentColor"}
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SketchNavStudy({ active, className = "h-6 w-6" }: IconProps & { active: boolean }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M6.5 6.5H19.5C21 6.5 22 7.5 22 9V21.5H9C7.5 21.5 6.5 20.5 6.5 19V6.5Z"
        fill={active ? "var(--emerald-soft)" : "none"}
        stroke={active ? "var(--emerald-dark)" : "currentColor"}
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      <path
        d="M10.5 11.5H18M10.5 15.5H15.5"
        stroke={active ? "var(--emerald-dark)" : "currentColor"}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M18.5 19.5L23 15"
        stroke={active ? "var(--amber-dark)" : "currentColor"}
        strokeWidth="2.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SketchNavAccount({ active, className = "h-6 w-6" }: IconProps & { active: boolean }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <circle
        cx="14"
        cy="10"
        r="4.2"
        fill={active ? "var(--emerald-soft)" : "none"}
        stroke={active ? "var(--emerald-dark)" : "currentColor"}
        strokeWidth="2.3"
      />
      <path
        d="M6.5 22.5C7.2 17.8 10.2 15.5 14 15.5C17.8 15.5 20.8 17.8 21.5 22.5"
        fill={active ? "var(--emerald-soft)" : "none"}
        stroke={active ? "var(--emerald-dark)" : "currentColor"}
        strokeWidth="2.3"
        strokeLinecap="round"
      />
    </svg>
  );
}
