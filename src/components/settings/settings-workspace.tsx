"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import {
  ArrowLeftRight,
  Database,
  Info,
  Palette,
  ShieldCheck,
  Smartphone,
  UserRound,
} from "lucide-react";

import { OfflineControls } from "@/components/pwa/offline-controls";

import type { useVault } from "@/core/vault/use-vault";
import { ImportExportWorkspace } from "@/modules/import-export/components/import-export-workspace";
import {
  clearImportExportShortcut,
  getImportExportShortcut,
  getImportExportShortcutServer,
  subscribeImportExportShortcut,
} from "@/modules/import-export/utils/import-export-shortcut";

import { AccountSettings } from "./account-settings";
import { AppInfoSettings } from "./app-info-settings";
import { AppearanceSettings } from "./appearance-settings";
import { BackupSettings } from "./backup-settings";
import { SecuritySettings } from "./security-settings";
import { DefaultTabSettings } from "./default-tab-settings";

interface Props {
  vault: ReturnType<typeof useVault>;
  email?: string;
  accessTeamDomain: string;
  preview: boolean;
  version: string;
}

export function SettingsWorkspace({
  vault,
  email,
  accessTeamDomain,
  preview,
  version,
}: Props) {
  const shortcut = useSyncExternalStore(
    subscribeImportExportShortcut,
    getImportExportShortcut,
    getImportExportShortcutServer,
  );
  const importExportRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!shortcut) return;
    importExportRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    clearImportExportShortcut();
  }, [shortcut]);

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Cài đặt</h1>
          <p>Quản lý bảo mật, sao lưu và thiết bị.</p>
        </div>
      </div>

      <section
        className="settings-group"
        aria-labelledby="settings-security-title"
      >
        <h2 id="settings-security-title">
          <ShieldCheck size={19} aria-hidden="true" />
          Bảo mật
        </h2>

        <SecuritySettings vault={vault} />
      </section>

      <section
        className="settings-group"
        aria-labelledby="settings-backup-title"
      >
        <h2 id="settings-backup-title">
          <Database size={19} aria-hidden="true" />
          Sao lưu
        </h2>

        <BackupSettings vault={vault} />
      </section>

      <section
        ref={importExportRef}
        className="settings-group"
        id="settings-import-export"
        aria-labelledby="settings-import-export-title"
      >
        <h2 id="settings-import-export-title">
          <ArrowLeftRight size={19} aria-hidden="true" />
          Nhập &amp; xuất dữ liệu
        </h2>

        <ImportExportWorkspace
          vault={vault}
          initialMode={shortcut?.mode ?? "import"}
        />
      </section>

      {!preview && (
        <section
          className="settings-group"
          aria-labelledby="settings-offline-title"
        >
          <h2 id="settings-offline-title">
            <Smartphone size={19} aria-hidden="true" />
            Ngoại tuyến
          </h2>

          <OfflineControls
            canUse={vault.canUse}
            vaultBusy={vault.busy}
          />
        </section>
      )}

      <section
        className="settings-group"
        aria-labelledby="settings-appearance-title"
      >
        <h2 id="settings-appearance-title">
          <Palette size={19} aria-hidden="true" />
          Giao diện
        </h2>

        <AppearanceSettings />
        <DefaultTabSettings />
      </section>

      <section
        className="settings-group"
        aria-labelledby="settings-account-title"
      >
        <h2 id="settings-account-title">
          <UserRound size={19} aria-hidden="true" />
          Tài khoản
        </h2>

        <AccountSettings
          email={email}
          accessTeamDomain={accessTeamDomain}
          preview={preview}
        />
      </section>

      <section
        className="settings-group"
        aria-labelledby="settings-app-title"
      >
        <h2 id="settings-app-title">
          <Info size={19} aria-hidden="true" />
          Thông tin ứng dụng
        </h2>

        <AppInfoSettings version={version} />
      </section>
    </>
  );
}
