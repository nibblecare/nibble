"use client";

import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile, toBlobURL } from "@ffmpeg/util";

/**
 * Client-side video compression using ffmpeg.wasm.
 *
 * Why we need it: Gemini's inline video upload has a ~20MB limit. Raw
 * iPhone videos at 3 minutes are 50-200MB. We re-encode to 480p H.264 at
 * a moderate bitrate which gets us to ~5MB/min — a 3-min video → ~15MB.
 */

const FFMPEG_BASE_URL = "https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd";

let ffmpegInstance: FFmpeg | null = null;
let loadingPromise: Promise<FFmpeg> | null = null;

async function getFFmpeg(
  onProgress?: (loaded: number) => void,
): Promise<FFmpeg> {
  if (ffmpegInstance) return ffmpegInstance;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const ffmpeg = new FFmpeg();
    if (onProgress) {
      ffmpeg.on("log", () => {
        // raw ffmpeg logs — could parse for progress %
      });
    }
    await ffmpeg.load({
      coreURL: await toBlobURL(
        `${FFMPEG_BASE_URL}/ffmpeg-core.js`,
        "text/javascript",
      ),
      wasmURL: await toBlobURL(
        `${FFMPEG_BASE_URL}/ffmpeg-core.wasm`,
        "application/wasm",
      ),
    });
    ffmpegInstance = ffmpeg;
    return ffmpeg;
  })();

  return loadingPromise;
}

export interface CompressOptions {
  maxDimension?: number; // 480 by default → 480p
  fps?: number; // 24 by default
  bitrate?: string; // "800k" by default
  onProgress?: (ratio: number) => void; // 0–1
  onStage?: (stage: "loading" | "encoding" | "done") => void;
}

/**
 * Compress a video File into an mp4 Blob.
 * Returns the compressed Blob + the data URL (for inline AI upload).
 */
export async function compressVideo(
  file: File,
  opts: CompressOptions = {},
): Promise<{ blob: Blob; dataUrl: string; sizeBytes: number }> {
  const maxDim = opts.maxDimension ?? 480;
  const fps = opts.fps ?? 24;
  const bitrate = opts.bitrate ?? "800k";

  opts.onStage?.("loading");
  const ffmpeg = await getFFmpeg();

  opts.onStage?.("encoding");
  ffmpeg.on("progress", ({ progress }) => {
    if (opts.onProgress) opts.onProgress(Math.min(1, Math.max(0, progress)));
  });

  const inputName = "input." + (file.name.split(".").pop() || "mp4");
  const outputName = "output.mp4";

  await ffmpeg.writeFile(inputName, await fetchFile(file));

  // Scale down so the longer side fits maxDim, keep aspect ratio, re-encode H.264.
  // The filter `scale='if(gt(iw,ih),min(iw,N),-2)':'if(gt(iw,ih),-2,min(ih,N))'`
  // means: if landscape, set width = min(iw, N); else set height = min(ih, N).
  const scaleFilter = `scale='if(gt(iw,ih),min(iw,${maxDim}),-2)':'if(gt(iw,ih),-2,min(ih,${maxDim}))'`;

  await ffmpeg.exec([
    "-i",
    inputName,
    "-vf",
    scaleFilter,
    "-r",
    String(fps),
    "-c:v",
    "libx264",
    "-preset",
    "ultrafast", // fastest encoding; trade-off: slightly larger files
    "-b:v",
    bitrate,
    "-c:a",
    "aac",
    "-b:a",
    "64k",
    "-movflags",
    "+faststart",
    outputName,
  ]);

  const data = await ffmpeg.readFile(outputName);
  const u8 =
    data instanceof Uint8Array
      ? data
      : new Uint8Array(await new Blob([data]).arrayBuffer());
  const blob = new Blob([u8.buffer as ArrayBuffer], { type: "video/mp4" });

  // Read as data URL for inline AI upload
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });

  // Cleanup
  await ffmpeg.deleteFile(inputName).catch(() => {});
  await ffmpeg.deleteFile(outputName).catch(() => {});

  opts.onStage?.("done");
  return { blob, dataUrl, sizeBytes: blob.size };
}
