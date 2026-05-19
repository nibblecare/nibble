"use client";

import { useEffect, useState } from "react";
import * as storage from "./storage";
import type { FoodEntry, UserProfile, UsageDoc } from "./types";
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

export function useFoods(): FoodEntry[] {
  return useStorageSync(storage.getFoods);
}

export function useFoodsForDate(date: string): FoodEntry[] {
  return useStorageSync(() => storage.getFoodsByDate(date));
}

export function useTodaysFoods(): FoodEntry[] {
  return useFoodsForDate(todayISO());
}

export function useUsage(date = todayISO()): UsageDoc {
  return useStorageSync(() => storage.getUsage(date));
}

export function useFeedings() {
  return useStorageSync(storage.getFeedings);
}

export function useGrowthEntries() {
  return useStorageSync(storage.getGrowthEntries);
}
