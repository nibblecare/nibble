"use client";

import type { FoodSearchResult } from "./types";

/**
 * Client-side cache for AI-estimated foods.
 *
 * Without this, every search would hit Gemini even for repeats. With it,
 * the user organically builds their own "personal food DB" — the same food
 * typed twice = one API call total.
 *
 * Cache lives in localStorage with a 90-day TTL.
 */

const KEY = "nibble:ai-foods";
const TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90 days

interface CachedEntry {
  food: FoodSearchResult;
  cachedAt: number;
}

type Cache = Record<string, CachedEntry>;

function isClient() {
  return typeof window !== "undefined";
}

function normalize(query: string): string {
  return query.toLowerCase().trim().replace(/\s+/g, " ");
}

function read(): Cache {
  if (!isClient()) return {};
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Cache) : {};
  } catch {
    return {};
  }
}

function write(cache: Cache) {
  if (!isClient()) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
    window.dispatchEvent(new CustomEvent("nibble:storage", { detail: { key: KEY } }));
  } catch {
    // quota — fail silently
  }
}

export function getCachedAiFood(query: string): FoodSearchResult | null {
  const key = normalize(query);
  if (!key) return null;
  const cache = read();
  const entry = cache[key];
  if (!entry) return null;
  if (Date.now() - entry.cachedAt > TTL_MS) {
    // Expired — remove
    delete cache[key];
    write(cache);
    return null;
  }
  return entry.food;
}

export function setCachedAiFood(query: string, food: FoodSearchResult): void {
  const key = normalize(query);
  if (!key) return;
  const cache = read();
  cache[key] = { food, cachedAt: Date.now() };
  write(cache);
}

/** Search the AI cache by substring (for showing previously-AI'd foods in results). */
export function searchAiCache(query: string, limit = 8): FoodSearchResult[] {
  if (!isClient()) return [];
  const q = query.toLowerCase().trim();
  if (!q) return [];
  const cache = read();
  const matches: FoodSearchResult[] = [];
  for (const entry of Object.values(cache)) {
    if (Date.now() - entry.cachedAt > TTL_MS) continue;
    if (entry.food.name.toLowerCase().includes(q)) {
      matches.push(entry.food);
      if (matches.length >= limit) break;
    }
  }
  return matches;
}

export function clearAiCache(): void {
  if (!isClient()) return;
  localStorage.removeItem(KEY);
}
