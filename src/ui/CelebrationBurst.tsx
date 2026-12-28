"use client";

import type { CSSProperties } from "react";

interface CelebrationBurstProps {
  active?: boolean;
}

const PARTICLES: ReadonlyArray<{
  tx: string;
  ty: string;
  rot: string;
  color: string;
  shape: "circle" | "rect" | "star";
  delay: string;
}> = [
  { tx: "-96px", ty: "-68px", rot: "-140deg", color: "var(--emerald-bright)", shape: "star", delay: "0ms" },
  { tx: "-64px", ty: "-92px", rot: "110deg", color: "var(--amber)", shape: "rect", delay: "30ms" },
  { tx: "-28px", ty: "-104px", rot: "-90deg", color: "var(--cobalt-accent)", shape: "circle", delay: "50ms" },
  { tx: "26px", ty: "-106px", rot: "130deg", color: "var(--plum)", shape: "star", delay: "20ms" },
  { tx: "68px", ty: "-88px", rot: "-160deg", color: "var(--emerald-bright)", shape: "rect", delay: "40ms" },
  { tx: "100px", ty: "-62px", rot: "150deg", color: "var(--amber)", shape: "circle", delay: "60ms" },
  { tx: "-110px", ty: "-20px", rot: "85deg", color: "var(--coral)", shape: "rect", delay: "70ms" },
  { tx: "112px", ty: "-22px", rot: "-110deg", color: "var(--cobalt-accent)", shape: "star", delay: "80ms" },
  { tx: "-82px", ty: "24px", rot: "120deg", color: "var(--plum)", shape: "circle", delay: "90ms" },
  { tx: "84px", ty: "22px", rot: "-135deg", color: "var(--emerald-bright)", shape: "rect", delay: "75ms" },
  { tx: "-44px", ty: "-54px", rot: "175deg", color: "var(--amber)", shape: "star", delay: "45ms" },
  { tx: "46px", ty: "-56px", rot: "-175deg", color: "var(--coral)", shape: "circle", delay: "55ms" },
];

export function CelebrationBurst({ active = true }: CelebrationBurstProps) {
  if (!active) return null;

  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-12 flex justify-center overflow-visible"
      aria-hidden="true"
    >
      <div className="relative h-4 w-4">
        {PARTICLES.map((p, idx) => {
          const style = {
            "--tx": p.tx,
            "--ty": p.ty,
            "--rot": p.rot,
            animationDelay: p.delay,
          } as CSSProperties;

          if (p.shape === "star") {
            return (
              <svg
                key={idx}
                viewBox="0 0 16 16"
                style={style}
                className="animate-confetti-piece absolute left-0 top-0 h-3.5 w-3.5"
              >
                <path
                  d="M8 1L9.9 5.8L15 6.3L11.1 9.6L12.3 14.6L8 11.9L3.7 14.6L4.9 9.6L1 6.3L6.1 5.8L8 1Z"
                  fill={p.color}
                />
              </svg>
            );
          }

          return (
            <span
              key={idx}
              style={{ ...style, backgroundColor: p.color }}
              className={`animate-confetti-piece absolute left-0 top-0 block ${
                p.shape === "circle" ? "h-2.5 w-2.5 rounded-full" : "h-2 w-3.5 rounded-xs"
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}
