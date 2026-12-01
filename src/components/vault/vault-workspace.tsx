"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LoaderCircle, LockKeyhole, RefreshCw } from "lucide-react";
import { SettingsWorkspace } from "@/components/settings/settings-workspace";
import { StorageWorkspace } from "@/components/storage/storage-workspace";
import { DashboardWorkspace, type DashboardAction } from "@/modules/dashboard/components/dashboard-workspace";
import { GlobalSearch } from "@/modules/global-search/components/global-search";
import { getVaultStatistics } from "@/modules/dashboard/utils/vault-statistics";
import { useCloseOnBackground } from "./private-item-ui";
import { LinkWorkspace } from "@/modules/smart-linking/components/link-workspace";
import type { NavigationTarget } from "@/components/layout/vault-navigation";
import { canQuickCreate } from "@/components/layout/vault-navigation";
import { ProjectWorkspace, type ProjectLocation } from "@/modules/projects/components/project-workspace";
import type { VaultTab } from "@/components/layout/tabs";
import { useVault } from "@/core/vault/use-vault";
import type { VaultItemType } from "@/core/vault/data";
import { UnlockScreen } from "./unlock-screen";
import { AuthenticatorEmpty, AuthenticatorWorkspace } from "@/modules/authenticator/components/authenticator-workspace";

type VaultController = ReturnType<typeof useVault>;
interface WorkspaceProps {
  preview: boolean;
  activeTab: VaultTab;
  email?: string;
  version: string;
  onNavigate?: (tab: VaultTab, module?: VaultItemType, itemId?: string, action?: DashboardAction) => void;
  navigationTarget?: NavigationTarget | null;
  onReturnFromTarget?: () => void;
  onClearNavigation?: () => void;
  settingsPage?: string | null;
  onSettingsPage?: (page: string | null) => void;
  onVaultMode?: (mode: string) => void;
}

function PreviewWorkspace() {
  return <div className="auth-workspace"><header className="auth-heading"><h1>Mã xác thực</h1></header><AuthenticatorEmpty /></div>;
}

export function VaultWorkspace({
  preview,
  activeTab,
  email,
  version,
  onNavigate,
  navigationTarget,
  onReturnFromTarget,
  onClearNavigation,
  settingsPage,
  onSettingsPage,
  onVaultMode,
}: WorkspaceProps) {
  const vault = useVault(preview);

  useEffect(() => {
    onVaultMode?.(vault.mode);
  }, [vault.mode, onVaultMode]);

  useEffect(() => {
    if (vault.mode !== "open") onClearNavigation?.();
  }, [vault.mode, onClearNavigation]);

  if (vault.mode === "preview") {
    return (
      <section className="content">
        {activeTab === "storage" ? (
          <StorageWorkspace
            data={{ version: 2, items: [] }}
            preview
          />
        ) : activeTab === "overview" ? (
          <div className="empty-state"><h2>Tổng quan</h2><p>Bản xem trước không đọc dữ liệu Vault. Mở khóa để xem số liệu thực tế.</p></div>
        ) : (
          <PreviewWorkspace />
        )}
      </section>
    );
  }

  if (vault.mode === "loading") {
    return (
      <section className="content">
        <div className="empty-state">
          <LoaderCircle
            size={28}
            className="spin"
          />

          <p>Đang tải Vault...</p>
        </div>
      </section>
    );
  }
  if (vault.mode === "error") {
    return (
      <section className="content">
        <div className="empty-state">
          <LockKeyhole size={32} />

          <h2>Không thể mở Vault</h2>

          <p role="alert">
            {vault.error}
          </p>

          <button
            type="button"
            className="secondary-button"
            onClick={() => window.location.reload()}
          >
            <RefreshCw size={16} />
            Tải lại
          </button>
        </div>
      </section>
    );
  }
  if (vault.mode !== "open" || !vault.data) {
    return (
      <section className="content">
        {preview && (
          <p className="local-test-notice">
            Môi trường kiểm thử. Chỉ sử dụng dữ liệu giả.
          </p>
        )}

        <UnlockScreen
          key={vault.mode}
          setup={vault.mode === "setup"}
          busy={vault.busy}
          error={vault.error}
          quickUnlockReady={vault.quickUnlockReady}
          onUnlock={vault.authenticate}
          onQuickUnlock={vault.quickUnlock}
        />
      </section>
    );
  }
  return <OpenVaultWorkspace vault={vault} preview={preview} activeTab={activeTab} email={email} version={version} onNavigate={onNavigate} navigationTarget={navigationTarget} onReturnFromTarget={onReturnFromTarget} settingsPage={settingsPage} onSettingsPage={onSettingsPage} />;
}

function OpenVaultWorkspace({ vault, preview, activeTab, email, version, onNavigate, navigationTarget, onReturnFromTarget, settingsPage, onSettingsPage }: WorkspaceProps & { vault: VaultController }) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [projectLocation, setProjectLocation] = useState<ProjectLocation | null>(null);
  const [projectNavigation, setProjectNavigation] = useState(0);
  const searchReturnFocus = useRef<HTMLElement | null>(null);
  const canUse = vault.canUse;
  const facets = useMemo(() => getVaultStatistics(vault.data!), [vault.data]);
  useCloseOnBackground(() => {
    searchReturnFocus.current = null;
    setSearchOpen(false);
  });
  useEffect(() => {
    if (!searchOpen && !document.hidden) searchReturnFocus.current?.focus();
  }, [searchOpen]);
  useEffect(() => {
    const open = () => {
      if (!canUse()) return;
      searchReturnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setSearchOpen(true);
    };
    const shortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (!canUse()) return;
        if (searchOpen) setSearchOpen(false);
        else {
          searchReturnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          setSearchOpen(true);
        }
      }
    };
    window.addEventListener("keydown", shortcut);
    window.addEventListener("vault:search", open);
    return () => {
      window.removeEventListener("keydown", shortcut);
      window.removeEventListener("vault:search", open);
    };
  }, [canUse, searchOpen]);
  if (!vault.data) return null;
  function navigate(tab: VaultTab, module?: VaultItemType, id?: string, action?: DashboardAction) {
    if (!vault.canUse()) return;
    if (action && module && !canQuickCreate(module, vault.schemaVersion, vault.v2WriteEnabled, vault.v3WriteEnabled)) return;
    setSearchOpen(false);
    onNavigate?.(tab, module, id, action);
  }
  return (
    <LinkWorkspace key={activeTab} vault={vault} onProject={(id) => { setProjectLocation({ projectId: id, unassigned: false }); setProjectNavigation((previous) => previous + 1); navigate("projects"); }}><section className="content">
      {preview && (
        <p className="local-test-notice">
          Môi trường kiểm thử. Chỉ sử dụng dữ liệu giả.
        </p>
      )}

      {navigationTarget?.module && (activeTab !== "storage" || vault.data.version !== 3 || preview) && <div className="import-toolbar"><button type="button" className="secondary-button" onClick={onReturnFromTarget}>← Quay lại {navigationTarget.returnTab === "overview" ? "Tổng quan" : "vị trí trước"}</button></div>}

      {activeTab === "overview" && <DashboardWorkspace data={vault.data} vault={vault} preview={preview} onNavigate={navigate} onSearch={openSearch} />}

      {activeTab === "projects" && <ProjectWorkspace key={`projects:${projectNavigation}`} vault={vault} location={projectLocation ?? { projectId: null, unassigned: false }} onLocation={setProjectLocation} onBack={() => navigate("storage")} />}

      {activeTab === "authenticator" && <AuthenticatorWorkspace key={`${navigationTarget?.itemId ?? ""}:${navigationTarget?.action ?? ""}`} data={vault.data} vault={vault} initialAccountId={navigationTarget?.module === "totp" ? navigationTarget.itemId : undefined} initialAction={navigationTarget?.module === "totp" ? navigationTarget.action : undefined} />}

      {activeTab === "storage" && (
        <StorageWorkspace
          key={`${projectNavigation}:${navigationTarget?.module ?? ""}:${navigationTarget?.itemId ?? ""}:${navigationTarget?.action ?? ""}`}
          data={vault.data}
          vault={vault}
          onOpenAuthenticator={(id, create) => {
            navigate("authenticator", id || create ? "totp" : undefined, id, create ? "create" : undefined);
          }}
          navigationTarget={navigationTarget}
          onReturnFromTarget={onReturnFromTarget}
          onOpenProject={(id) => {
            setProjectLocation({ projectId: id, unassigned: false });
            setProjectNavigation((previous) => previous + 1);
            navigate("projects");
          }}
        />
      )}

      {activeTab === "settings" && (
        <SettingsWorkspace
          vault={vault}
          email={email}
          preview={preview}
          version={version}
          selected={settingsPage ?? null}
          onSelect={onSettingsPage ?? (() => {})}
          dashboard={(view) => <DashboardWorkspace data={vault.data!} vault={vault} preview={preview} onNavigate={navigate} onSearch={openSearch} initialView={view} />}
        />
      )}
      {searchOpen && <GlobalSearch data={vault.data} open onClose={() => setSearchOpen(false)} onOpenItem={(item) => navigate(item.type === "totp" ? "authenticator" : "storage", item.type, item.id)} projects={facets.projects} categories={facets.categories} tags={facets.tags} />}
    </section></LinkWorkspace>
  );

  function openSearch() {
    if (!canUse()) return;
    searchReturnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSearchOpen(true);
  }
}
