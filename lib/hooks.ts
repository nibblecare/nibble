"use client";

import { useEffect, useState } from "react";
import * as storage from "./storage";
import type {
  BabyProfile,
  FeedingEntry,
  FoodEntry,
  GrowthEntry,
  UsageDoc,
  UserProfile,
} from "./types";
import { todayISO } from "./utils";

function useStorageSync<T>(read: () => T): T {
  const [value, setValue] = useState<T>(read);
  useEffect(() => {
    setValue(read());
    const handler = () => setValue(read());
    window.addEventListener("nibble:storage", handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("nibble:storage", handler);
      window.removeEventListener("storage", handler);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return value;
}

export function useUser(): UserProfile | null {
  return useStorageSync(storage.getUser);
}

/** All profiles owned by the current user. */
export function useBabies(): BabyProfile[] {
  return useStorageSync(() => storage.getUser()?.babies ?? []);
}

/**
 * The currently-selected profile. This is the canonical replacement for
 * the old `user.baby` access pattern. Returns null only when the user has
 * no profiles yet (pre-onboarding).
 */
export function useActiveBaby(): BabyProfile | null {
  return useStorageSync(storage.getActiveBaby);
}

/** All foods, scoped to the active profile. */
export function useFoods(): FoodEntry[] {
  return useStorageSync(() => {
    const active = storage.getActiveBaby();
    if (!active) return [];
    return storage.getFoods().filter((f) => f.babyId === active.id);
  });
}

export function useFoodsForDate(date: string): FoodEntry[] {
  return useStorageSync(() => {
    const active = storage.getActiveBaby();
    if (!active) return [];
    return storage.getFoodsByDate(date).filter((f) => f.babyId === active.id);
  });
}

export function useTodaysFoods(): FoodEntry[] {
  return useFoodsForDate(todayISO());
}

export function useUsage(date = todayISO()): UsageDoc {
  return useStorageSync(() => storage.getUsage(date));
}

export function useFeedings(): FeedingEntry[] {
  return useStorageSync(() => {
    const active = storage.getActiveBaby();
    if (!active) return [];
    return storage.getFeedings().filter((f) => f.babyId === active.id);
  });
}

export function useGrowthEntries(): GrowthEntry[] {
  return useStorageSync(() => {
    const active = storage.getActiveBaby();
    if (!active) return [];
    return storage.getGrowthEntries().filter((g) => g.babyId === active.id);
  });
}
