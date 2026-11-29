"use client";

import { useState } from "react";

import {
  ChevronDown,
  FolderClosed,
  LayoutGrid,
  LockKeyhole,
  Settings,
  ShieldCheck,
  Vault,
  type LucideIcon,
} from "lucide-react";

import { VaultWorkspace } from "@/components/vault/vault-workspace";

import type { VaultTab } from "./tabs";

interface NavigationItem {
  id: string;
  label: string;
  icon: LucideIcon;
  tab?: VaultTab;
}

interface AppShellProps {
  email?: string;
  preview: boolean;
  autoLockSeconds: number;
  accessTeamDomain: string;
  version: string;
}

const navigation: NavigationItem[] = [
  {
    id: "overview",
    label: "Tổng quan",
    icon: LayoutGrid,
  },
  {
    id: "authenticator",
    label: "Authenticator",
    icon: ShieldCheck,
    tab: "authenticator",
  },
  {
    id: "storage",
    label: "Kho lưu trữ",
    icon: FolderClosed,
  },
  {
    id: "settings",
    label: "Cài đặt",
    icon: Settings,
    tab: "settings",
  },
];

export function AppShell({
  email,
  preview,
  autoLockSeconds,
  accessTeamDomain,
  version,
}: AppShellProps) {
  const [activeTab, setActiveTab] =
    useState<VaultTab>("authenticator");

  function select(item: NavigationItem) {
    if (item.tab) setActiveTab(item.tab);
  }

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

          {navigation.map((item) => {
            const active = item.tab === activeTab;

            return (
              <button
                key={item.id}
                type="button"
                className={
                  active ? "nav-item active" : "nav-item"
                }
                disabled={!item.tab}
                aria-current={
                  active ? "page" : undefined
                }
                onClick={() => select(item)}
              >
                <item.icon
                  size={19}
                  strokeWidth={1.7}
                />

                <span>{item.label}</span>
              </button>
            );
          })}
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
          autoLockSeconds={autoLockSeconds}
          activeTab={activeTab}
          email={email}
          accessTeamDomain={accessTeamDomain}
          version={version}
        />
      </main>

      <nav className="mobile-navigation">
        {navigation.map((item) => {
          const active = item.tab === activeTab;

          return (
            <button
              key={item.id}
              type="button"
              disabled={!item.tab}
              className={active ? "active" : ""}
              aria-current={
                active ? "page" : undefined
              }
              onClick={() => select(item)}
            >
              <item.icon
                size={22}
                strokeWidth={1.7}
              />

              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
