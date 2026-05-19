import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function todayISO(): string {
  const now = new Date();
  const tzOffset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - tzOffset).toISOString().split("T")[0];
}

export function dateNDaysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  const tzOffset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffset).toISOString().split("T")[0];
}

export function ageInMonths(birthdate: string): number {
  const b = new Date(birthdate);
  const now = new Date();
  return (
    (now.getFullYear() - b.getFullYear()) * 12 +
    (now.getMonth() - b.getMonth())
  );
}

export function formatBabyAge(birthdate: string): string {
  const months = ageInMonths(birthdate);
  if (months < 0) return "not yet born";
  if (months < 1) {
    const days = Math.floor(
      (Date.now() - new Date(birthdate).getTime()) / (1000 * 60 * 60 * 24),
    );
    return `${days} day${days === 1 ? "" : "s"} old`;
  }
  if (months < 24) {
    return `${months} month${months === 1 ? "" : "s"} old`;
  }
  const years = Math.floor(months / 12);
  const rem = months % 12;
  return rem > 0
    ? `${years}y ${rem}m old`
    : `${years} year${years === 1 ? "" : "s"} old`;
}

export function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function detectTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "UTC";
  }
}

/** Current local time as HH:MM string (e.g. "08:35"). */
export function nowTimeHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** Combine today's date with a HH:MM time and return ISO timestamp. */
export function isoForTimeToday(timeHHMM: string): string {
  const [h, m] = timeHHMM.split(":").map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

/** Format an ISO timestamp as "7:30 AM" / "12:05 PM". */
export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}
