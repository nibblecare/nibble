"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";

export interface PhotoInputHandle {
  open: () => void;
}

/**
 * Hidden <input type="file" accept="image/*"> — when tapped on iOS Safari,
 * iOS shows its native sheet with "Take Photo", "Photo Library", and
 * "Choose File" automatically. No custom UI needed.
 *
 * Use a ref + the open() method to trigger it from any custom button or card.
 */
export const PhotoInput = forwardRef<
  PhotoInputHandle,
  {
    onPhoto: (dataUrl: string, file: File) => void;
  }
>(function PhotoInput({ onPhoto }, ref) {
  const inputRef = useRef<HTMLInputElement>(null);

  useImperativeHandle(ref, () => ({
    open: () => inputRef.current?.click(),
  }));

  function handleFile(file: File | undefined | null) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === "string") onPhoto(result, file);
    };
    reader.readAsDataURL(file);
  }

  return (
    <input
      ref={inputRef}
      type="file"
      accept="image/*"
      className="hidden"
      onChange={(e) => {
        handleFile(e.target.files?.[0]);
        e.target.value = "";
      }}
    />
  );
});
