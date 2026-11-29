import { VaultWorkspace } from "@/components/vault/vault-workspace";

import {
  ShieldCheck,
  LayoutGrid,
  FolderClosed,
  Settings,
  ChevronDown,
  Vault,
  LockKeyhole,
} from "lucide-react";

interface VaultShellProps {
  email?: string;
  preview?: boolean;
}

const navigation = [
  {
    label: "Tổng quan",
    icon: LayoutGrid,
    active: false,
  },
  {
    label: "Authenticator",
    icon: ShieldCheck,
    active: true,
  },
  {
    label: "Kho lưu trữ",
    icon: FolderClosed,
    active: false,
  },
  {
    label: "Cài đặt",
    icon: Settings,
    active: false,
  },
];

export function VaultShell({
  email,
  preview = false,
}: VaultShellProps) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Vault size={24} strokeWidth={1.7} />
          </div>

          <div>
            <strong>ToolNet</strong>
            <span>Vault</span>
          </div>

          <ChevronDown
            className="brand-chevron"
            size={14}
          />
        </div>

        <nav className="navigation">
          <span className="nav-heading">
            KHÔNG GIAN CÁ NHÂN
          </span>

          {navigation.map((item) => (
            <button
              key={item.label}
              type="button"
              className={
                item.active
                  ? "nav-item active"
                  : "nav-item"
              }
              disabled={!item.active}
              aria-current={
                item.active ? "page" : undefined
              }
            >
              <item.icon
                size={19}
                strokeWidth={1.7}
              />

              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="profile-icon">
            <LockKeyhole size={18} />
          </div>

          <div className="profile-text">
            <strong>Personal Vault</strong>
            <small>
              {preview
                ? "Xem trước giao diện"
                : email}
            </small>
          </div>
        </div>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <span>Không gian cá nhân</span>

          <div className="access-status">
            <LockKeyhole size={14} />

            {preview
              ? "Chế độ xem trước"
              : "Access verified"}
          </div>
        </header>

        <VaultWorkspace
          preview={preview}
          autoLockSeconds={Number(
            process.env.VAULT_AUTO_LOCK_SECONDS ?? "300"
          )}
        />
      </main>

      <nav className="mobile-navigation">
        {navigation.map((item) => (
          <button
            key={item.label}
            type="button"
            disabled={!item.active}
            className={
              item.active ? "active" : ""
            }
            aria-current={
              item.active ? "page" : undefined
            }
          >
            <item.icon
              size={22}
              strokeWidth={1.7}
            />

            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
