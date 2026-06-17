"use client";

import type { SwapOptions } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Settings2 } from "lucide-react";

interface Props {
  options: SwapOptions;
  onChange: (o: SwapOptions) => void;
  isVideo: boolean;
}

function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full items-start justify-between gap-3 py-2 text-left"
    >
      <span>
        <span className="block text-sm font-medium text-ink-800">{label}</span>
        {description && (
          <span className="block text-xs text-ink-400">{description}</span>
        )}
      </span>
      <span
        className={cn(
          "relative mt-0.5 h-5 w-9 flex-none rounded-full transition",
          checked ? "bg-accent-600" : "bg-ink-200",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all",
            checked ? "left-4" : "left-0.5",
          )}
        />
      </span>
    </button>
  );
}

const resolutions: { value: SwapOptions["output_resolution"]; label: string }[] =
  [
    { value: "source", label: "Source" },
    { value: "720p", label: "720p" },
    { value: "1080p", label: "1080p" },
    { value: "2160p", label: "4K" },
  ];

export function ExportSettings({ options, onChange, isVideo }: Props) {
  const set = <K extends keyof SwapOptions>(key: K, value: SwapOptions[K]) =>
    onChange({ ...options, [key]: value });

  return (
    <div className="card">
      <div className="flex items-center gap-2 border-b border-ink-200 px-4 py-3 text-sm font-medium text-ink-700">
        <Settings2 className="h-4 w-4 text-ink-400" />
        Export settings
      </div>
      <div className="space-y-1 p-4">
        <div className="pb-2">
          <span className="label">Output resolution</span>
          <div className="grid grid-cols-4 gap-2">
            {resolutions.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => set("output_resolution", r.value)}
                className={cn(
                  "rounded-lg border px-2 py-2 text-xs font-medium transition",
                  options.output_resolution === r.value
                    ? "border-accent-500 bg-accent-50 text-accent-700"
                    : "border-ink-200 text-ink-600 hover:bg-ink-50",
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-ink-100 pt-1">
          <Toggle
            label="Face enhancement"
            description="Restoration, artifact removal, sharpening"
            checked={options.enhance}
            onChange={(v) => set("enhance", v)}
          />
          <Toggle
            label="Face restoration"
            description="GFPGAN-style detail recovery"
            checked={options.restore_face}
            onChange={(v) => set("restore_face", v)}
          />
          {isVideo && (
            <Toggle
              label="Temporal smoothing"
              description="Removes flicker between frames"
              checked={options.temporal_smoothing}
              onChange={(v) => set("temporal_smoothing", v)}
            />
          )}
        </div>

        <div className="border-t border-ink-100 pt-3">
          <div className="mb-1 flex items-center justify-between">
            <span className="text-sm font-medium text-ink-800">Blend</span>
            <span className="text-xs tabular-nums text-ink-500">
              {Math.round(options.blend * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.3}
            max={1}
            step={0.05}
            value={options.blend}
            onChange={(e) => set("blend", parseFloat(e.target.value))}
            className="w-full accent-accent-600"
          />
        </div>

        <div className="pt-2">
          <div className="mb-1 flex items-center justify-between">
            <span className="text-sm font-medium text-ink-800">Upscale</span>
            <span className="text-xs tabular-nums text-ink-500">
              {options.upscale}×
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={4}
            step={1}
            value={options.upscale}
            onChange={(e) => set("upscale", parseInt(e.target.value))}
            className="w-full accent-accent-600"
          />
        </div>
      </div>
    </div>
  );
}
