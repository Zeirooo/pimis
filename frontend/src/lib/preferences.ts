import { useSyncExternalStore } from "react";

export type Theme = "terang" | "gelap" | "perangkat";
export interface Preferences {
  theme: Theme;
  reduceMotion: boolean;
}

export const PREFERENCES_KEY = "pimis:tampilan";
const initial: Preferences = { theme: "perangkat", reduceMotion: false };
let current: Preferences | null = null;
const listeners = new Set<() => void>();

function read(): Preferences {
  if (current) return current;
  try {
    const stored = localStorage.getItem(PREFERENCES_KEY);
    current = { ...initial, ...(stored ? JSON.parse(stored) : {}) } as Preferences;
  } catch {
    current = initial;
  }
  return current;
}

const isDark = (theme: Theme) =>
  theme === "gelap" ||
  (theme === "perangkat" && matchMedia("(prefers-color-scheme: dark)").matches);

export function applyPreferences(): void {
  const { theme, reduceMotion } = read();
  const root = document.documentElement;
  root.classList.toggle("dark", isDark(theme));
  root.classList.toggle("reduce-motion", reduceMotion);
}

/** Dijalankan sebelum halaman digambar supaya layar tidak berkedip terang dulu. */
export const themeScript = `try{var p=JSON.parse(localStorage.getItem("${PREFERENCES_KEY}")||"{}"),t=p.theme||"perangkat",c=document.documentElement.classList;if(t==="gelap"||t==="perangkat"&&matchMedia("(prefers-color-scheme: dark)").matches)c.add("dark");if(p.reduceMotion)c.add("reduce-motion")}catch(e){}`;

export function setPreferences(next: Partial<Preferences>): void {
  current = { ...read(), ...next };
  try {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify(current));
  } catch {
    // Tetap berlaku sampai tab ditutup.
  }
  applyPreferences();
  listeners.forEach((listener) => listener());
}

export function usePreferences(): Preferences {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read,
    () => initial,
  );
}

export function watchDeviceTheme(): () => void {
  const media = matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", applyPreferences);
  return () => media.removeEventListener("change", applyPreferences);
}
