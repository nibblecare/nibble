"use client";

/**
 * Compress a data URL image to a small thumbnail before storing it.
 *
 * iPhone camera photos are 3-6MB. Stored at full size in localStorage,
 * even a single photo can exhaust the ~5MB per-origin quota. Compressing
 * to ~50-100KB lets us keep dozens of meal photos with room to spare.
 */
export async function compressImageDataUrl(
  dataUrl: string,
  maxDimension = 600,
  quality = 0.72,
): Promise<string> {
  if (typeof window === "undefined") return dataUrl;
  if (!dataUrl.startsWith("data:image/")) return dataUrl;

  return new Promise<string>((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => {
      const ratio = Math.min(
        maxDimension / img.naturalWidth,
        maxDimension / img.naturalHeight,
        1,
      );
      const w = Math.round(img.naturalWidth * ratio);
      const h = Math.round(img.naturalHeight * ratio);

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        // Fallback: just return original if canvas isn't available
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);

      // Re-encode as JPEG for tiny size (vs PNG which is huge)
      try {
        const compressed = canvas.toDataURL("image/jpeg", quality);
        resolve(compressed);
      } catch {
        resolve(dataUrl); // fallback
      }
    };
    img.onerror = () => reject(new Error("image load failed"));
    img.src = dataUrl;
  });
}

/** Quick byte-size estimate from a data URL string (chars × 0.75 for base64). */
export function dataUrlByteSize(dataUrl: string): number {
  const comma = dataUrl.indexOf(",");
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  return Math.ceil(b64.length * 0.75);
}
