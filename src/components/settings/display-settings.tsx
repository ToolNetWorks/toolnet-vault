"use client";

import { useEffect, useSyncExternalStore } from "react";
const key = "toolnet-vault-density";
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
function snapshot() { try { return window.localStorage.getItem(key) === "compact" ? "compact" : "comfortable"; } catch { return "comfortable"; } }
const serverSnapshot = () => "comfortable";
export function DisplaySync() {
  const density = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  useEffect(() => { document.documentElement.dataset.density = density; }, [density]);
  return null;
}
export function DisplaySettings() {
  const density = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  return <div className="settings-row"><strong>Mật độ danh sách</strong><select aria-label="Mật độ danh sách" className="filter-select" value={density} onChange={(event) => { try { window.localStorage.setItem(key, event.target.value); } catch { return; } listeners.forEach((listener) => listener()); }}><option value="comfortable">Thoải mái</option><option value="compact">Gọn</option></select></div>;
}
