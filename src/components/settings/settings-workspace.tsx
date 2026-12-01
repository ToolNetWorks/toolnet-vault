"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  ArchiveRestore,
  ArrowLeft,
  Cloud,
  Download,
  AlignJustify,
  Fingerprint,
  GitBranch,
  HeartPulse,
  KeyRound,
  LockKeyhole,
  LogOut,
  PanelsTopLeft,
  Palette,
  ShieldCheck,
  Smartphone,
  Timer,
  Upload,
  UserRound,
} from "lucide-react";

import type { useVault } from "@/core/vault/use-vault";
import { OfflineControls } from "@/components/pwa/offline-controls";
import { GlobalSearchButton } from "@/components/vault/global-search-button";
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
import { SecurityHealthSettings } from "./security-health-settings";
import { SettingsRow } from "./settings-row";
import { DefaultTabSettings } from "./default-tab-settings";
import { DisplaySettings } from "./display-settings";
import { PasswordGeneratorPanel } from "@/modules/password-generator/components/password-generator-panel";

type VaultController = ReturnType<typeof useVault>;

type SettingsPage =
  | "account"
  | "quick-unlock"
  | "auto-lock"
  | "app-switch"
  | "master-password"
  | "backup"
  | "import"
  | "export"
  | "offline"
  | "theme"
  | "default"
  | "display"
  | "generator"
  | "health"
  | "dashboard"
  | "info";

interface Entry {
  id: SettingsPage;
  label: string;
  description: string;
  icon: typeof UserRound;
  value?: (vault: VaultController) => string;
}

interface Group {
  title: string;
  entries: Entry[];
}

function formatAutoLock(seconds: number): string {
  if (seconds === 0) return "Ngay lập tức";
  if (seconds < 60) return `${seconds} giây`;
  if (seconds < 3600) return `${seconds / 60} phút`;
  return `${seconds / 3600} giờ`;
}

function groups(): Group[] {
  return [
    {
      title: "Tài khoản",
      entries: [
        { id: "account", label: "Tài khoản & Access", description: "Email và trạng thái phiên đăng nhập", icon: UserRound },
      ],
    },
    {
      title: "Bảo mật",
      entries: [
        { id: "quick-unlock", label: "Mở khóa nhanh", description: "WebAuthn xác thực người dùng", icon: Fingerprint, value: (vault) => vault.quickUnlockReady ? "Đã bật" : "Chưa thiết lập" },
        { id: "auto-lock", label: "Tự động khóa", description: "Thời gian chờ trước khi khóa Vault", icon: Timer, value: (vault) => formatAutoLock(vault.autoLockSeconds) },
        { id: "app-switch", label: "Khóa khi chuyển ứng dụng", description: "Yêu cầu mở khóa khi quay lại ứng dụng", icon: Smartphone, value: (vault) => vault.lockOnAppSwitch ? "Bật" : "Tắt" },
        { id: "master-password", label: "Đổi Master Password", description: "Xoay khóa mã hóa cho toàn bộ Vault", icon: KeyRound },
      ],
    },
    {
      title: "Dữ liệu",
      entries: [
        { id: "backup", label: "Sao lưu & khôi phục", description: "Bản sao Vault được mã hóa", icon: ArchiveRestore },
        { id: "import", label: "Nhập dữ liệu", description: "Nhập qua trình hướng dẫn hiện có", icon: Upload },
        { id: "export", label: "Xuất dữ liệu", description: "Backup mã hóa hoặc file theo lựa chọn", icon: Download },
        { id: "offline", label: "Truy cập ngoại tuyến", description: "Snapshot mã hóa trên thiết bị", icon: Cloud },
      ],
    },
    {
      title: "Cá nhân hóa",
      entries: [
        { id: "theme", label: "Giao diện", description: "System, Light hoặc Dark", icon: Palette },
        { id: "default", label: "Tab mặc định", description: "Màn hình sau khi mở khóa", icon: PanelsTopLeft },
        { id: "display", label: "Hiển thị", description: "Mật độ danh sách trên thiết bị này", icon: AlignJustify },
      ],
    },
    {
      title: "Ứng dụng",
      entries: [
        { id: "health", label: "Security Health", description: "Các kiểm tra cục bộ có thể xác định", icon: HeartPulse },
        { id: "dashboard", label: "Dashboard", description: "Tổng quan Vault và hoạt động gần đây", icon: PanelsTopLeft },
        { id: "generator", label: "Password Generator", description: "Tạo mật khẩu và token", icon: KeyRound },
        { id: "info", label: "Thông tin ứng dụng", description: "Phiên bản, mã nguồn và giới hạn bảo mật", icon: GitBranch },
      ],
    },
  ];
}

interface Props {
  vault: VaultController;
  email?: string;
  preview: boolean;
  version: string;
  dashboard: (view: "all" | "health") => ReactNode;
  selected: string | null;
  onSelect: (page: string | null) => void;
}

export function SettingsWorkspace({
  vault,
  email,
  preview,
  version,
  dashboard,
  selected,
  onSelect: setSelected,
}: Props) {
  const shortcut = useSyncExternalStore(
    subscribeImportExportShortcut,
    getImportExportShortcut,
    getImportExportShortcutServer,
  );
  const [signOutConfirm, setSignOutConfirm] = useState(false);
  const cancelSignOutRef = useRef<HTMLButtonElement>(null);
  const confirmSignOutRef = useRef<HTMLButtonElement>(null);
  const signOutTriggerRef = useRef<HTMLButtonElement>(null);
  const page: SettingsPage | null = shortcut ? "import" : (selected as SettingsPage | null);
  const allGroups = groups();
  const entry = allGroups.flatMap((group) => group.entries).find((item) => item.id === page);
  const back = () => {
    clearImportExportShortcut();
    setSelected(null);
  };
  useEffect(() => {
    if (!signOutConfirm) return;
    const signOutTrigger = signOutTriggerRef.current;
    cancelSignOutRef.current?.focus();
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setSignOutConfirm(false);
        return;
      }
      if (event.key !== "Tab") return;
      if (event.shiftKey && document.activeElement === cancelSignOutRef.current) {
        event.preventDefault();
        confirmSignOutRef.current?.focus();
        return;
      }
      if (!event.shiftKey && document.activeElement === confirmSignOutRef.current) {
        event.preventDefault();
        cancelSignOutRef.current?.focus();
      }
    };
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("keydown", escape);
      signOutTrigger?.focus();
    };
  }, [signOutConfirm]);

  function signOut(): void {
    setSignOutConfirm(true);
  }

  function confirmSignOut(): void {
    setSignOutConfirm(false);
    vault.lock();
    if (!preview) {
      const logoutLink = document.createElement("a");
      logoutLink.href = new URL("/cdn-cgi/access/logout", window.location.origin).href;
      logoutLink.rel = "noreferrer";
      logoutLink.click();
      return;
    }
    setSelected(null);
  }

  if (page && entry) {
    return (
      <div className="settings-workspace">
        <div className="page-heading">
          <div className="settings-page-title">
            <button type="button" className="settings-back-button" aria-label="Quay lại Settings" onClick={back}>
              <ArrowLeft size={19} aria-hidden="true" />
              <span>Settings</span>
            </button>
            <h1>{entry.label}</h1>
          </div>
          <div className="heading-actions"><GlobalSearchButton /><button type="button" className="icon-button" aria-label="Khóa Vault" onClick={vault.lock}>
            <LockKeyhole size={18} aria-hidden="true" />
          </button></div>
        </div>
        <section className="settings-detail" key={page}>
          {page === "account" && <AccountSettings email={email} preview={preview} vaultOpen={vault.mode === "open"} />}
          {(page === "auto-lock" || page === "app-switch" || page === "quick-unlock" || page === "master-password") && <SecuritySettings vault={vault} section={page} />}
          {page === "backup" && <BackupSettings vault={vault} />}
          {(page === "import" || page === "export") && <ImportExportWorkspace vault={vault} initialMode={page} />}
          {page === "offline" && <OfflineControls canUse={vault.canUse} vaultBusy={vault.busy} currentRevision={vault.revision} />}
          {page === "theme" && <AppearanceSettings />}
          {page === "default" && <DefaultTabSettings />}
          {page === "display" && <DisplaySettings />}
          {page === "generator" && <PasswordGeneratorPanel />}
          {page === "health" && <SecurityHealthSettings vault={vault} dashboard={dashboard("health")} />}
          {page === "dashboard" && dashboard("all")}
          {page === "info" && <AppInfoSettings version={version} />}
        </section>
      </div>
    );
  }

  return (
    <div className="settings-workspace">
      <div className="page-heading settings-home-heading">
        <div><p className="eyebrow">ToolNet Vault</p><h1>Settings</h1></div>
        <div className="heading-actions"><GlobalSearchButton /><button type="button" className="icon-button" aria-label="Khóa Vault" onClick={vault.lock}>
          <LockKeyhole size={18} aria-hidden="true" />
        </button></div>
      </div>
      <div className="settings-index">
        {allGroups.map((group) => (
          <section key={group.title} className="settings-menu-group">
            <h2>{group.title}</h2>
            <div className="settings-group-surface">
              {group.entries.map((item) => (
                <SettingsRow
                  key={item.id}
                  icon={item.icon}
                  label={item.label}
                  description={item.description}
                  value={item.value?.(vault)}
                  disabled={vault.mode !== "open" || vault.busy}
                  onClick={() => {
                    if (!vault.canUse()) return;
                    setSelected(item.id);
                  }}
                />
              ))}
              {group.title === "Bảo mật" && (
                <SettingsRow
                  icon={LockKeyhole}
                  label="Khóa Vault ngay"
                  description="Xóa trạng thái giải mã và giữ lại dữ liệu đã lưu"
                  chevron={false}
                  disabled={vault.mode !== "open" || vault.busy}
                  onClick={vault.lock}
                />
              )}
            </div>
          </section>
        ))}
      </div>
      <section className="settings-signout" aria-labelledby="settings-account-actions">
        <h2 id="settings-account-actions">Tài khoản và phiên đăng nhập</h2>
        <div className="settings-group-surface">
          <SettingsRow
            icon={LogOut}
            label="Đăng xuất"
            description={preview ? "Khóa Vault trên thiết bị này" : "Khóa Vault và kết thúc phiên Cloudflare Access"}
            danger
            chevron={false}
            buttonRef={signOutTriggerRef}
            disabled={vault.mode !== "open" || vault.busy}
            onClick={signOut}
          />
        </div>
      </section>
      <p className="settings-footnote"><ShieldCheck size={14} aria-hidden="true" /> Settings chỉ hiển thị trạng thái có thể xác định trong phiên hiện tại.</p>
      {signOutConfirm && (
        <div className="settings-confirm-overlay" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSignOutConfirm(false);
        }}>
          <section className="settings-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="sign-out-title" aria-describedby="sign-out-description">
            <span className="settings-feature-icon danger"><LogOut size={20} aria-hidden="true" /></span>
            <h2 id="sign-out-title">Đăng xuất?</h2>
            <p id="sign-out-description">{preview ? "Vault sẽ khóa trên thiết bị này. Dữ liệu Vault và offline snapshot sẽ không bị xóa." : "Vault sẽ khóa trước khi kết thúc phiên Cloudflare Access. Vault và offline snapshot trên thiết bị sẽ không bị xóa."}</p>
            <div className="settings-confirm-actions">
              <button ref={cancelSignOutRef} type="button" className="secondary-button" onClick={() => setSignOutConfirm(false)}>Hủy</button>
              <button ref={confirmSignOutRef} type="button" className="danger-button" onClick={confirmSignOut}>{preview ? "Khóa Vault" : "Khóa và đăng xuất"}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
