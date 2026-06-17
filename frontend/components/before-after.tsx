"use client";

import { cn } from "@/lib/utils";
import { useRef, useState } from "react";

interface BeforeAfterProps {
  before: string;
  after: string;
  isVideo?: boolean;
  className?: string;
}

export function BeforeAfter({
  before,
  after,
  isVideo = false,
  className,
}: BeforeAfterProps) {
  const [pos, setPos] = useState(50);
  const ref = useRef<HTMLDivElement>(null);

  const move = (clientX: number) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const x = ((clientX - rect.left) / rect.width) * 100;
    setPos(Math.max(0, Math.min(100, x)));
  };

  return (
    <div
      ref={ref}
      className={cn(
        "relative aspect-video w-full select-none overflow-hidden rounded-xl border border-ink-200 bg-ink-950",
        className,
      )}
      onMouseMove={(e) => e.buttons === 1 && move(e.clientX)}
      onTouchMove={(e) => move(e.touches[0].clientX)}
      onClick={(e) => move(e.clientX)}
    >
      {isVideo ? (
        <video src={after} className="absolute inset-0 h-full w-full object-contain" autoPlay loop muted />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={after} alt="after" className="absolute inset-0 h-full w-full object-contain" />
      )}

      <div
        className="absolute inset-0 overflow-hidden"
        style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
      >
        {isVideo ? (
          <video src={before} className="absolute inset-0 h-full w-full object-contain" autoPlay loop muted />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={before} alt="before" className="absolute inset-0 h-full w-full object-contain" />
        )}
      </div>

      <div className="pointer-events-none absolute inset-y-0" style={{ left: `${pos}%` }}>
        <div className="absolute inset-y-0 -ml-px w-0.5 bg-white/90 shadow-lift" />
        <div className="absolute top-1/2 -ml-4 -mt-4 flex h-8 w-8 -translate-y-0 items-center justify-center rounded-full bg-white text-ink-700 shadow-lift">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="m9 7-5 5 5 5M15 7l5 5-5 5" />
          </svg>
        </div>
      </div>

      <span className="absolute left-3 top-3 rounded-md bg-ink-900/70 px-2 py-1 text-[11px] font-medium text-white">
        Before
      </span>
      <span className="absolute right-3 top-3 rounded-md bg-accent-600/90 px-2 py-1 text-[11px] font-medium text-white">
        After
      </span>
    </div>
  );
}
