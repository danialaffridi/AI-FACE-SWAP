# AI Models

Place model weights here. They are git-ignored.

## Required

- **`inswapper_128.onnx`** — the face swap model used by InsightFace's `inswapper`.
  Without it the API can still detect faces, but swap jobs will fail with a clear
  "Swapper model not found" error.

## Optional (face restoration)

- **`GFPGANv1.4.pth`** — enables GFPGAN face restoration. If absent, the engine
  automatically falls back to a high-quality classical enhancement pipeline
  (denoise + CLAHE + unsharp + Lanczos upscaling), so results are still produced.

## Auto-downloaded

The InsightFace detection/recognition pack (`buffalo_l`) downloads automatically
on first run into the InsightFace cache directory.

## GPU

For CUDA acceleration set in `.env`:

```
ONNX_PROVIDERS=CUDAExecutionProvider,CPUExecutionProvider
```

and install `onnxruntime-gpu` instead of `onnxruntime`.
