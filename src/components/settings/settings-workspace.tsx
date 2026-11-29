"use client";

import {
  Database,
  Info,
  Palette,
  ShieldCheck,
  Smartphone,
  UserRound,
} from "lucide-react";

import { OfflineControls } from "@/components/pwa/offline-controls";

import type { useVault } from "@/core/vault/use-vault";

import { AccountSettings } from "./account-settings";
import { AppInfoSettings } from "./app-info-settings";
import { AppearanceSettings } from "./appearance-settings";
import { BackupSettings } from "./backup-settings";
import { SecuritySettings } from "./security-settings";

interface Props {
  vault: ReturnType<typeof useVault>;
  autoLockSeconds: number;
  email?: string;
  accessTeamDomain: string;
  preview: boolean;
  version: string;
}

export function SettingsWorkspace({
  vault,
  autoLockSeconds,
  email,
  accessTeamDomain,
  preview,
  version,
}: Props) {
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

        <SecuritySettings
          vault={vault}
          autoLockSeconds={autoLockSeconds}
        />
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
