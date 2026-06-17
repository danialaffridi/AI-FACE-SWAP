"use client";

import { cn, formatBytes } from "@/lib/utils";
import { Film, ImageIcon, UploadCloud, X } from "lucide-react";
import { useCallback, useRef, useState } from "react";

interface DropzoneProps {
  label: string;
  hint?: string;
  accept: string;
  file: File | null;
  previewUrl?: string | null;
  onFile: (file: File | null) => void;
  variant?: "image" | "media";
}

export function Dropzone({
  label,
  hint,
  accept,
  file,
  previewUrl,
  onFile,
  variant = "image",
}: DropzoneProps) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (files && files[0]) onFile(files[0]);
    },
    [onFile],
  );

  const localPreview = file ? URL.createObjectURL(file) : previewUrl || null;
  const isVideo = file?.type.startsWith("video") || variant === "media";

  return (
    <div className="space-y-2">
      <span className="label">{label}</span>
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={cn(
          "group relative flex min-h-[180px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed p-6 text-center transition",
          dragging
            ? "border-accent-400 bg-accent-50"
            : "border-ink-300 bg-ink-50/50 hover:border-ink-400 hover:bg-ink-50",
        )}
      >
        {file && localPreview ? (
          <div className="relative w-full">
            {isVideo && file?.type.startsWith("video") ? (
              <video
                src={localPreview}
                className="mx-auto max-h-48 rounded-lg object-contain"
                muted
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={localPreview}
                alt="preview"
                className="mx-auto max-h-48 rounded-lg object-contain"
              />
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onFile(null);
                if (inputRef.current) inputRef.current.value = "";
              }}
              className="absolute right-2 top-2 rounded-full bg-ink-900/80 p-1.5 text-white hover:bg-ink-900"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            <p className="mt-3 truncate text-xs text-ink-500">
              {file.name} · {formatBytes(file.size)}
            </p>
          </div>
        ) : (
          <>
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-subtle">
              {variant === "media" ? (
                <Film className="h-5 w-5 text-ink-400" />
              ) : (
                <UploadCloud className="h-5 w-5 text-ink-400" />
              )}
            </div>
            <p className="text-sm font-medium text-ink-700">
              Drop file or{" "}
              <span className="text-accent-600">browse</span>
            </p>
            {hint && <p className="mt-1 text-xs text-ink-400">{hint}</p>}
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>
    </div>
  );
}

export function MediaIcon({ type }: { type: "image" | "video" }) {
  return type === "video" ? (
    <Film className="h-4 w-4" />
  ) : (
    <ImageIcon className="h-4 w-4" />
  );
}
