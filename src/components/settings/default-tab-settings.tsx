"use client";

import { useSyncExternalStore } from "react";
import {
  getDefaultTabPreference,
  getDefaultTabServerSnapshot,
  setDefaultTabPreference,
  subscribeDefaultTab,
  type DefaultTabPreference,
} from "@/components/layout/default-tab-preferences";

const choices: Array<{ value: DefaultTabPreference; label: string }> = [
  { value: "projects", label: "Projects" },
  { value: "overview", label: "Dashboard & Security Health" },
  { value: "authenticator", label: "2FA" },
  { value: "storage", label: "Vault" },
  { value: "recent", label: "Tab sử dụng gần nhất" },
];

export function DefaultTabSettings() {
  const value = useSyncExternalStore(subscribeDefaultTab, getDefaultTabPreference, getDefaultTabServerSnapshot);
  return <div className="settings-row"><div><strong>Tab mặc định</strong><p className="form-help">Chỉ lưu lựa chọn giao diện trên thiết bị này.</p></div><select className="filter-select" aria-label="Tab mặc định sau khi mở khóa" value={value} onChange={(event) => setDefaultTabPreference(event.target.value as DefaultTabPreference)}>{choices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}</select></div>;
}
