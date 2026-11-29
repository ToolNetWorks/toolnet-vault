"use client";

import { useEffect, useSyncExternalStore } from "react";

type Theme = "system" | "dark" | "light";

const STORAGE_KEY = "toolnet-vault-theme";

const options: { value: Theme; label: string }[] = [
  { value: "system", label: "System" },
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
];

const listeners = new Set<() => void>();

function isTheme(value: string | null): value is Theme {
  return value === "system" || value === "dark" || value === "light";
}

function readStored(): Theme {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return isTheme(value) ? value : "system";
  } catch {
    return "system";
  }
}

let currentTheme: Theme =
  typeof window === "undefined" ? "system" : readStored();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return currentTheme;
}

function getServerSnapshot() {
  return "system";
}

function updateTheme(value: Theme) {
  if (currentTheme === value) return;
  currentTheme = value;
  listeners.forEach((listener) => listener());
}

export function AppearanceSettings() {
  const theme = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  useEffect(() => {
    try {
      if (theme === "system") {
        window.localStorage.removeItem(STORAGE_KEY);
      } else {
        window.localStorage.setItem(STORAGE_KEY, theme);
      }
    } catch {
      return;
    }
    if (theme === "system") {
      delete document.documentElement.dataset.theme;
      return;
    }
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return (
    <div className="theme-options" role="group" aria-label="Giao diện">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={
            theme === option.value
              ? "theme-option active"
              : "theme-option"
          }
          aria-pressed={theme === option.value}
          onClick={() => updateTheme(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
