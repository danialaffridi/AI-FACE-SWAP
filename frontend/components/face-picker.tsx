"use client";

import { cn } from "@/lib/utils";
import type { DetectedFace } from "@/lib/types";
import { Check, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface FacePickerProps {
  imageUrl: string;
  faces: DetectedFace[];
  selected: number[];
  onToggle: (index: number) => void;
}

export function FacePicker({
  imageUrl,
  faces,
  selected,
  onToggle,
}: FacePickerProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [natural, setNatural] = useState({ w: 1, h: 1 });
  const [box, setBox] = useState({ w: 1, h: 1 });

  useEffect(() => {
    const update = () => {
      if (imgRef.current) {
        setBox({
          w: imgRef.current.clientWidth,
          h: imgRef.current.clientHeight,
        });
      }
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [natural]);

  const sx = box.w / natural.w;
  const sy = box.h / natural.h;

  return (
    <div className="space-y-4">
      <div className="relative inline-block w-full">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={imgRef}
          src={imageUrl}
          alt="target"
          className="w-full rounded-xl border border-ink-200"
          onLoad={(e) => {
            const t = e.currentTarget;
            setNatural({ w: t.naturalWidth, h: t.naturalHeight });
            setBox({ w: t.clientWidth, h: t.clientHeight });
          }}
        />
        {faces.map((f) => {
          const [x1, y1, x2, y2] = f.bbox as number[];
          const isSel = selected.includes(f.index);
          return (
            <button
              key={f.index}
              type="button"
              onClick={() => onToggle(f.index)}
              style={{
                left: x1 * sx,
                top: y1 * sy,
                width: (x2 - x1) * sx,
                height: (y2 - y1) * sy,
              }}
              className={cn(
                "absolute rounded-md border-2 transition",
                isSel
                  ? "border-accent-500 bg-accent-500/10 ring-2 ring-accent-500/30"
                  : "border-white/80 hover:border-accent-400",
              )}
            >
              <span
                className={cn(
                  "absolute -left-px -top-6 flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium",
                  isSel
                    ? "bg-accent-600 text-white"
                    : "bg-ink-900/70 text-white",
                )}
              >
                {isSel && <Check className="h-3 w-3" />}#{f.index + 1}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm text-ink-500">
        <Users className="h-4 w-4" />
        <span>
          {faces.length} face{faces.length === 1 ? "" : "s"} detected
        </span>
        <span className="text-ink-300">·</span>
        <span>
          {selected.length === 0
            ? "All faces will be swapped"
            : `${selected.length} selected`}
        </span>
      </div>
    </div>
  );
}
