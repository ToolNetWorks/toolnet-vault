"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { ArrowLeft, ChevronRight, LockKeyhole } from "lucide-react";
import { OfflineControls } from "@/components/pwa/offline-controls";
import type { useVault } from "@/core/vault/use-vault";
import { ImportExportWorkspace } from "@/modules/import-export/components/import-export-workspace";
import { clearImportExportShortcut, getImportExportShortcut, getImportExportShortcutServer, subscribeImportExportShortcut } from "@/modules/import-export/utils/import-export-shortcut";
import { PasswordGeneratorPanel } from "@/modules/password-generator/components/password-generator-panel";
import { calculateStorageUsage } from "@/modules/dashboard/utils/vault-statistics";
import { AccountSettings } from "./account-settings";
import { AppInfoSettings } from "./app-info-settings";
import { AppearanceSettings } from "./appearance-settings";
import { BackupSettings } from "./backup-settings";
import { SecuritySettings } from "./security-settings";
import { DefaultTabSettings } from "./default-tab-settings";
import { DisplaySettings } from "./display-settings";

const groups = [
  { title: "Tài khoản", entries: [["account", "Tài khoản & Access", "Email quản trị, trạng thái và đăng xuất"]] },
  { title: "Bảo mật", entries: [["quick-unlock", "Mở khóa nhanh", "Face ID, Touch ID hoặc Passkey"], ["auto-lock", "Tự động khóa", "Thời gian không hoạt động"], ["app-switch", "Khóa khi chuyển ứng dụng", "Bảo vệ khi rời Vault"], ["master-password", "Master Password", "Đổi mật khẩu Vault"], ["health", "Security Health", "Kiểm tra bảo mật trên thiết bị"]] },
  { title: "Dữ liệu", entries: [["backup", "Sao lưu & khôi phục", "Bản sao Vault mã hóa"], ["import", "Nhập & xuất dữ liệu", "Chuyển dữ liệu an toàn"], ["offline", "Chế độ ngoại tuyến", "Authenticator khi không có mạng"]] },
  { title: "Cá nhân hóa", entries: [["theme", "Giao diện", "System, Dark hoặc Light"], ["default", "Tab mặc định", "Màn hình sau khi mở khóa"], ["display", "Hiển thị", "Mật độ danh sách"]] },
  { title: "Công cụ", entries: [["generator", "Password Generator", "Tạo mật khẩu và token"]] },
  { title: "Ứng dụng", entries: [["dashboard", "Dashboard", "Tổng quan, yêu thích và cập nhật gần đây"], ["info", "Thông tin ứng dụng", "Phiên bản, dung lượng và đồng bộ"], ["advanced", "Thông tin kỹ thuật", "Schema, revision và mã hóa"]] },
];

interface Props {
  vault: ReturnType<typeof useVault>;
  email?: string;
  accessTeamDomain: string;
  preview: boolean;
  version: string;
  dashboard: (view: "all" | "health") => ReactNode;
  selected: string | null;
  onSelect: (page: string | null) => void;
}

export function SettingsWorkspace({ vault, email, accessTeamDomain, preview, version, dashboard, selected, onSelect: setSelected }: Props) {
  const shortcut = useSyncExternalStore(subscribeImportExportShortcut, getImportExportShortcut, getImportExportShortcutServer);
  const page = shortcut ? "import" : selected;
  const entry = groups.flatMap((group) => group.entries).find(([id]) => id === page);
  const back = () => { clearImportExportShortcut(); setSelected(null); };
  const usage = vault.data ? calculateStorageUsage(vault.data) : null;
  return <div className="settings-workspace">
    <div className="page-heading"><div className="settings-page-title">{page && <button type="button" className="icon-button" aria-label="Quay lại Cài đặt" onClick={back}><ArrowLeft size={20} /></button>}<h1>{entry?.[1] ?? "Cài đặt"}</h1></div><button type="button" className="icon-button" aria-label="Khóa Vault" onClick={vault.lock}><LockKeyhole size={18} /></button></div>
    {!page ? <div className="settings-index">{groups.map((group) => <section key={group.title} className="settings-menu-group"><h2>{group.title}</h2><div className="settings-menu-list">{group.entries.map(([id, label, description]) => <button key={id} type="button" className="settings-menu-row" onClick={() => { if (vault.canUse()) setSelected(id); }}><span><strong>{label}</strong><small>{description}</small></span><ChevronRight size={17} aria-hidden="true" /></button>)}</div></section>)}</div> : <section className="settings-detail" key={page}>
      {page === "account" && <AccountSettings email={email} accessTeamDomain={accessTeamDomain} preview={preview} />}
      {(page === "auto-lock" || page === "app-switch" || page === "quick-unlock" || page === "master-password") && <SecuritySettings vault={vault} section={page} />}
      {page === "backup" && <BackupSettings vault={vault} />}
      {page === "import" && <ImportExportWorkspace vault={vault} initialMode={shortcut?.mode ?? "import"} />}
      {page === "offline" && <OfflineControls canUse={vault.canUse} vaultBusy={vault.busy} />}
      {page === "theme" && <AppearanceSettings />}
      {page === "default" && <DefaultTabSettings />}
      {page === "display" && <DisplaySettings />}
      {page === "generator" && <PasswordGeneratorPanel />}
      {(page === "dashboard" || page === "health") && dashboard(page === "health" ? "health" : "all")}
      {page === "info" && <><AppInfoSettings version={version} /><div className="settings-row"><strong>Dung lượng Vault</strong><span>{usage ? `${(usage.plaintextJsonBytes / 1024).toFixed(1)} KB trong bộ nhớ` : "—"}</span></div><div className="settings-row"><strong>Đồng bộ</strong><span role="status">{vault.syncStatusLabel}</span></div>{vault.lastSyncedAt && <p className="form-help">Lần gần nhất: {new Date(vault.lastSyncedAt).toLocaleString("vi-VN")}</p>}</>}
      {page === "advanced" && <><dl className="private-metadata"><dt>Schema</dt><dd>{vault.schemaVersion}</dd><dt>Revision</dt><dd>{vault.revision ?? "—"}</dd><dt>Mã hóa</dt><dd>AES-256-GCM · Argon2id</dd></dl><p className="form-help">Thông tin chẩn đoán; không thay đổi dữ liệu Vault.</p></>}
    </section>}
  </div>;
}
