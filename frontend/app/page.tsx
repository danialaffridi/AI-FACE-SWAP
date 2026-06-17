import { MarketingNav } from "@/components/marketing/nav";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  Clapperboard,
  Gauge,
  Layers,
  ScanFace,
  ShieldCheck,
  Sparkles,
  Wand2,
  Zap,
} from "lucide-react";
import Link from "next/link";

const features = [
  {
    icon: ScanFace,
    title: "Precise face selection",
    body: "Automatic multi-face detection. Pick exactly which face to replace — one, several, or all of them.",
  },
  {
    icon: Clapperboard,
    title: "Video with tracking",
    body: "Frame-by-frame identity tracking with temporal smoothing eliminates flicker across the entire clip.",
  },
  {
    icon: Wand2,
    title: "Restoration & enhancement",
    body: "Artifact removal, skin correction, sharpening and up to 4× upscaling for crisp, natural results.",
  },
  {
    icon: Gauge,
    title: "Quality scoring",
    body: "Every render is validated with identity-confidence and quality metrics before you export.",
  },
  {
    icon: Layers,
    title: "Lighting & tone blending",
    body: "LAB color transfer and feathered seamless blending adapt skin tone, lighting and pose to the scene.",
  },
  {
    icon: Zap,
    title: "GPU-accelerated queue",
    body: "Redis-backed processing with real-time progress. Batch jobs run in parallel on available hardware.",
  },
];

const steps = [
  { n: "01", t: "Upload a source face", d: "Add the face you want to apply — any clear photo works." },
  { n: "02", t: "Choose the target", d: "Upload an image or video, then select which detected face to swap." },
  { n: "03", t: "Render & export", d: "Track progress live, review before/after, and download in HD." },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-ink-50">
      <MarketingNav />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-ink-200">
        <div className="container-page py-24 lg:py-32">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-ink-200 bg-ink-50 px-3 py-1 text-xs font-medium text-ink-600 animate-fade-up">
              <Sparkles className="h-3.5 w-3.5 text-accent-500" />
              Realistic face swapping for images & video
            </div>
            <h1 className="animate-fade-up text-balance text-5xl font-semibold leading-[1.05] tracking-tight text-ink-950 sm:text-6xl">
              The studio for{" "}
              <span className="text-accent-600">photorealistic</span> face swaps
            </h1>
            <p className="mx-auto mt-6 max-w-xl animate-fade-up text-pretty text-lg leading-relaxed text-ink-500">
              FaceForge combines InsightFace, ONNX Runtime and a temporal video
              pipeline to deliver natural, high-resolution results — with full
              control over every face in the frame.
            </p>
            <div className="mt-9 flex animate-fade-up items-center justify-center gap-3">
              <Link href="/register">
                <Button variant="accent" className="px-5 py-3 text-[15px]">
                  Start swapping <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="secondary" className="px-5 py-3 text-[15px]">
                  Open dashboard
                </Button>
              </Link>
            </div>
          </div>

          {/* Product showcase */}
          <div className="mx-auto mt-16 max-w-5xl animate-fade-up">
            <div className="overflow-hidden rounded-2xl border border-ink-200 bg-ink-50 shadow-card">
              <div className="flex items-center gap-1.5 border-b border-ink-200 bg-white px-4 py-3">
                <span className="h-3 w-3 rounded-full bg-ink-200" />
                <span className="h-3 w-3 rounded-full bg-ink-200" />
                <span className="h-3 w-3 rounded-full bg-ink-200" />
                <span className="ml-3 text-xs text-ink-400">
                  faceforge.app/editor
                </span>
              </div>
              <div className="grid gap-4 p-6 sm:grid-cols-3">
                {["Source", "Detected faces", "Result"].map((label, i) => (
                  <div
                    key={label}
                    className="aspect-[3/4] rounded-xl border border-ink-200 bg-white p-4"
                  >
                    <div className="flex h-full flex-col">
                      <span className="text-xs font-medium text-ink-400">
                        {label}
                      </span>
                      <div className="mt-2 flex flex-1 items-center justify-center rounded-lg bg-gradient-to-b from-ink-100 to-ink-50">
                        {i === 1 ? (
                          <div className="relative h-24 w-20 rounded-md border-2 border-accent-400 bg-ink-100">
                            <span className="absolute -top-5 left-0 rounded bg-accent-600 px-1.5 py-0.5 text-[10px] text-white">
                              #1
                            </span>
                          </div>
                        ) : (
                          <ScanFace className="h-10 w-10 text-ink-300" />
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-b border-ink-200 py-24">
        <div className="container-page">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-tight text-ink-950">
              Built for realism, designed for control
            </h2>
            <p className="mt-3 text-ink-500">
              Every part of the pipeline is tuned for natural-looking output —
              from detection to the final encode.
            </p>
          </div>
          <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-ink-200 bg-ink-200 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div key={f.title} className="bg-white p-7">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-ink-900 text-white">
                  <f.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-ink-900">
                  {f.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-500">
                  {f.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="border-b border-ink-200 py-24">
        <div className="container-page">
          <h2 className="text-3xl font-semibold tracking-tight text-ink-950">
            Three steps to a finished swap
          </h2>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {steps.map((s) => (
              <div key={s.n}>
                <span className="font-mono text-sm text-accent-600">{s.n}</span>
                <h3 className="mt-3 text-lg font-semibold text-ink-900">
                  {s.t}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-500">
                  {s.d}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quality */}
      <section id="quality" className="py-24">
        <div className="container-page">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight text-ink-950">
                Quality you can measure
              </h2>
              <p className="mt-4 text-ink-500">
                FaceForge scores every render so you know it&apos;s export-ready —
                no guesswork.
              </p>
              <ul className="mt-6 space-y-3">
                {[
                  "Accurate alignment & head-pose matching",
                  "Expression and eye-movement preservation",
                  "Lighting adaptation & skin-tone blending",
                  "Temporal consistency with no flickering",
                  "Identity-confidence & quality metrics",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm text-ink-700">
                    <ShieldCheck className="mt-0.5 h-4 w-4 flex-none text-accent-600" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="card p-8">
              <div className="space-y-5">
                {[
                  { label: "Identity similarity", value: 96 },
                  { label: "Sharpness", value: 91 },
                  { label: "Color consistency", value: 94 },
                ].map((m) => (
                  <div key={m.label}>
                    <div className="mb-1.5 flex justify-between text-sm">
                      <span className="text-ink-600">{m.label}</span>
                      <span className="font-semibold text-ink-900">
                        {m.value}%
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-ink-100">
                      <div
                        className="h-full rounded-full bg-accent-600"
                        style={{ width: `${m.value}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-6 rounded-lg bg-ink-50 p-4 text-center">
                <p className="text-3xl font-semibold text-ink-950">94</p>
                <p className="text-xs text-ink-500">Overall quality score</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-ink-200 bg-ink-950 py-20 text-center">
        <div className="container-page">
          <h2 className="text-3xl font-semibold tracking-tight text-white">
            Ready to create your first swap?
          </h2>
          <p className="mx-auto mt-3 max-w-md text-ink-300">
            Sign up free and render your first image or video in minutes.
          </p>
          <Link href="/register" className="mt-8 inline-block">
            <Button variant="accent" className="px-6 py-3 text-[15px]">
              Get started <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>

      <footer className="border-t border-ink-200 py-8">
        <div className="container-page flex flex-col items-center justify-between gap-3 text-sm text-ink-400 sm:flex-row">
          <span>© {new Date().getFullYear()} FaceForge</span>
          <span>For consented, lawful creative use only.</span>
        </div>
      </footer>
    </div>
  );
}
