import type { VaultTab } from "./tabs";

export type DefaultTabPreference = VaultTab | "recent";

const DEFAULT_KEY = "toolnet-vault-default-tab";
const RECENT_KEY = "toolnet-vault-recent-tab";
const listeners = new Set<() => void>();
const VALID_TABS: readonly VaultTab[] = ["overview", "authenticator", "storage", "settings"];

function read(key: string): string | null {
  try { return window.localStorage.getItem(key); } catch { return null; }
}

function readPreference(): DefaultTabPreference {
  const value = read(DEFAULT_KEY);
  return value === "recent" || VALID_TABS.includes(value as VaultTab) ? value as DefaultTabPreference : "authenticator";
}

function readRecent(): VaultTab {
  const value = read(RECENT_KEY);
  return VALID_TABS.includes(value as VaultTab) ? value as VaultTab : "authenticator";
}

function currentDefaultTab(): VaultTab {
  const preference = readPreference();
  return preference === "recent" ? readRecent() : preference;
}

let activeTab: VaultTab = typeof window === "undefined" ? "authenticator" : currentDefaultTab();

export function subscribeDefaultTab(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function getDefaultTabSnapshot(): VaultTab { return activeTab; }
export function getDefaultTabServerSnapshot(): VaultTab { return "authenticator"; }
export function getDefaultTabPreference(): DefaultTabPreference { return readPreference(); }

export function setDefaultTabPreference(value: DefaultTabPreference): void {
  const next: DefaultTabPreference = value === "recent" || VALID_TABS.includes(value as VaultTab) ? value : "authenticator";
  try { window.localStorage.setItem(DEFAULT_KEY, next); } catch { /* Device preference is optional. */ }
  listeners.forEach((listener) => listener());
}

export function setActiveVaultTab(value: VaultTab): void {
  if (!VALID_TABS.includes(value)) return;
  activeTab = value;
  try { window.localStorage.setItem(RECENT_KEY, value); } catch { /* Device preference is optional. */ }
  listeners.forEach((listener) => listener());
}
