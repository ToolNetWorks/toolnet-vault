"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";

type Theme = "system" | "dark" | "light";

const STORAGE_KEY = "toolnet-vault-theme";
const options: Array<{ value: Theme; label: string; description: string; icon: typeof Monitor }> = [
  { value: "system", label: "System", description: "Theo thiết lập của thiết bị", icon: Monitor },
  { value: "light", label: "Light", description: "Nền sáng, tương phản rõ", icon: Sun },
  { value: "dark", label: "Dark", description: "Nền tối, dịu mắt", icon: Moon },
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

let currentTheme: Theme = typeof window === "undefined" ? "system" : readStored();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return currentTheme;
}

function getServerSnapshot(): Theme {
  return "system";
}

function updateTheme(value: Theme) {
  if (currentTheme === value) return;
  currentTheme = value;
  listeners.forEach((listener) => listener());
}

export function AppearanceSettings() {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return (
    <div className="settings-detail-stack">
      <p className="settings-detail-intro">Chọn cách ToolNet Vault hiển thị trên thiết bị này.</p>
      <div className="appearance-options" role="radiogroup" aria-label="Giao diện">
        {options.map((option) => {
          const Icon = option.icon;
          const selected = theme === option.value;
          return (
            <label key={option.value} className={`appearance-option${selected ? " active" : ""}`}>
              <input type="radio" name="vault-theme" value={option.value} checked={selected} onChange={() => updateTheme(option.value)} />
              <span className="appearance-preview"><Icon size={18} aria-hidden="true" /></span>
              <span><strong>{option.label}</strong><small>{option.description}</small></span>
              <span className="appearance-radio" aria-hidden="true" />
            </label>
          );
        })}
      </div>
    </div>
  );
}

export function ThemeSync() {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    try {
      if (theme === "system") window.localStorage.removeItem(STORAGE_KEY);
      else window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Device preference is optional and never blocks the Vault session.
    }

    if (theme === "system") {
      delete document.documentElement.dataset.theme;
      return;
    }
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return null;
}
