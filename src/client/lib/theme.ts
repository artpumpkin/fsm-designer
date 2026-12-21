import { useEffect, useSyncExternalStore } from "react";

export type ThemePref = "light" | "dark" | "system";
const listeners = new Set<() => void>();

function read(): ThemePref {
  try {
    return (localStorage.getItem("fsm:theme") as ThemePref) || "system";
  } catch {
    return "system";
  }
}

const mq = typeof window !== "undefined" ? window.matchMedia("(prefers-color-scheme: dark)") : null;

export function resolvedDark(pref: ThemePref = read()): boolean {
  return pref === "dark" || (pref === "system" && !!mq?.matches);
}

export function applyTheme(pref: ThemePref = read()) {
  const dark = resolvedDark(pref);
  const root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.dataset.theme = dark ? "dark" : "light";
  const color = dark ? "#0f0d16" : "#f6f4f9";
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", color));
}

function persist(pref: ThemePref) {
  try {
    localStorage.setItem("fsm:theme", pref);
  } catch {
    return;
  }
}

export function setTheme(pref: ThemePref) {
  persist(pref);
  applyTheme(pref);
  listeners.forEach((l) => l());
}

mq?.addEventListener("change", () => {
  if (read() === "system") {
    applyTheme("system");
    listeners.forEach((l) => l());
  }
});

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useTheme() {
  const pref = useSyncExternalStore(subscribe, read, () => "system" as ThemePref);
  const dark = useSyncExternalStore(subscribe, () => resolvedDark(), () => false);
  useEffect(() => applyTheme(pref), [pref]);
  return { pref, dark, setTheme };
}
