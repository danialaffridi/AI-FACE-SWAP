"use client";

import { api, fileUrl } from "@/lib/api";
import type { DetectedFace, MediaAsset, SwapOptions } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Dropzone } from "@/components/dropzone";
import { FacePicker } from "@/components/face-picker";
import { ExportSettings } from "@/components/export-settings";
import { ArrowLeft, ArrowRight, ScanFace, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

const IMAGE_ACCEPT = ".png,.jpg,.jpeg,.webp,image/*";
const TARGET_ACCEPT =
  ".png,.jpg,.jpeg,.webp,.mp4,.mov,.avi,.mkv,.webm,image/*,video/*";

const defaultOptions: SwapOptions = {
  enhance: true,
  restore_face: true,
  blend: 0.85,
  upscale: 1,
  output_resolution: "source",
  preserve_expression: true,
  temporal_smoothing: true,
  similarity_threshold: 0.35,
};

export default function NewSwapPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [targetFile, setTargetFile] = useState<File | null>(null);

  const [sourceAsset, setSourceAsset] = useState<MediaAsset | null>(null);
  const [targetAsset, setTargetAsset] = useState<MediaAsset | null>(null);
  const [faces, setFaces] = useState<DetectedFace[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [options, setOptions] = useState<SwapOptions>(defaultOptions);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isVideo = targetFile?.type.startsWith("video") ?? false;

  const detect = async () => {
    if (!sourceFile || !targetFile) return;
    setBusy(true);
    setError(null);
    try {
      const [src, tgt] = await Promise.all([
        api.upload(sourceFile, "source"),
        api.upload(targetFile, "target"),
      ]);
      setSourceAsset(src);
      setTargetAsset(tgt);
      const detected = await api.detectFaces(tgt.id);
      setFaces(detected);
      setSelected([]);
      setStep(2);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Upload or detection failed",
      );
    } finally {
      setBusy(false);
    }
  };

  const generate = async () => {
    if (!sourceAsset || !targetAsset) return;
    setBusy(true);
    setError(null);
    try {
      const job = await api.createJob({
        type: isVideo ? "video" : "image",
        source_asset_id: sourceAsset.id,
        target_asset_id: targetAsset.id,
        target_face_indices: selected,
        options,
      });
      router.push(`/editor/${job.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start job");
      setBusy(false);
    }
  };

  const toggleFace = (i: number) =>
    setSelected((prev) =>
      prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i],
    );

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-950">
          New face swap
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          Upload a source face and a target, then choose which faces to replace.
        </p>
      </div>

      {/* Stepper */}
      <div className="flex items-center gap-3 text-sm">
        {[
          { n: 1, label: "Upload" },
          { n: 2, label: "Select & configure" },
        ].map((s, i) => (
          <div key={s.n} className="flex items-center gap-3">
            <div
              className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                step >= s.n
                  ? "bg-ink-900 text-white"
                  : "bg-ink-100 text-ink-400"
              }`}
            >
              {s.n}
            </div>
            <span
              className={step >= s.n ? "text-ink-800" : "text-ink-400"}
            >
              {s.label}
            </span>
            {i === 0 && <div className="h-px w-8 bg-ink-200" />}
          </div>
        ))}
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {step === 1 && (
        <div className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Dropzone
              label="Source face"
              hint="PNG, JPG or WEBP with a clear face"
              accept={IMAGE_ACCEPT}
              file={sourceFile}
              onFile={setSourceFile}
            />
            <Dropzone
              label="Target image or video"
              hint="Images: PNG/JPG/WEBP · Video: MP4/MOV/AVI/MKV/WEBM"
              accept={TARGET_ACCEPT}
              file={targetFile}
              onFile={setTargetFile}
              variant="media"
            />
          </div>
          <div className="flex justify-end">
            <Button
              variant="accent"
              loading={busy}
              disabled={!sourceFile || !targetFile}
              onClick={detect}
            >
              <ScanFace className="h-4 w-4" /> Detect faces{" "}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {step === 2 && targetAsset && (
        <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
          <div className="space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-400">
              Select target face{isVideo ? " (first frame)" : ""}
            </h2>
            <FacePicker
              imageUrl={fileUrl(targetAsset)!}
              faces={faces}
              selected={selected}
              onToggle={toggleFace}
            />
            {faces.length === 0 && (
              <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-700">
                No faces detected — try a clearer target.
              </p>
            )}
          </div>

          <div className="space-y-6">
            <div className="card overflow-hidden">
              <div className="border-b border-ink-200 px-4 py-3 text-sm font-medium text-ink-700">
                Source face
              </div>
              <div className="p-4">
                {sourceAsset && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={fileUrl(sourceAsset)}
                    alt="source"
                    className="mx-auto max-h-40 rounded-lg"
                  />
                )}
              </div>
            </div>

            <ExportSettings
              options={options}
              onChange={setOptions}
              isVideo={isVideo}
            />

            <div className="flex items-center justify-between">
              <Button variant="ghost" onClick={() => setStep(1)}>
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
              <Button variant="accent" loading={busy} onClick={generate}>
                <Sparkles className="h-4 w-4" /> Generate swap
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
