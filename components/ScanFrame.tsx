"use client";

import type { HighlightBox } from "@/types/fixit";

interface ScanFrameProps {
  box?: HighlightBox | null;
}

const defaultBox = {
  x: 0.3,
  y: 0.3,
  width: 0.4,
  height: 0.4,
};

export default function ScanFrame({ box }: ScanFrameProps) {
  const frame = box ?? defaultBox;

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0"
    >
      <div
        className="absolute rounded-2xl border border-white/60 shadow-lg shadow-white/20 transition-all duration-300"
        style={{
          left: `${frame.x * 100}%`,
          top: `${frame.y * 100}%`,
          width: `${frame.width * 100}%`,
          height: `${frame.height * 100}%`,
        }}
      />
    </div>
  );
}

