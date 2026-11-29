"use client";

import { setActiveVaultTab } from "@/components/layout/default-tab-preferences";
import { requestImportExport } from "../utils/import-export-shortcut";

/** Reusable link placed in module toolbars; reuses the existing tab store. */
export function ImportExportShortcut({ label = "Nhập dữ liệu" }: { label?: string }) {
  return (
    <button
      type="button"
      className="text-button ie-shortcut"
      onClick={() => {
        requestImportExport("import");
        setActiveVaultTab("settings");
      }}
    >
      {label}
    </button>
  );
}
