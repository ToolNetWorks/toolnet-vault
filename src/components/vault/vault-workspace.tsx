"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { SettingsWorkspace } from "@/components/settings/settings-workspace";
import { StorageWorkspace } from "@/components/storage/storage-workspace";
import { DashboardWorkspace, type DashboardAction } from "@/modules/dashboard/components/dashboard-workspace";
import { GlobalSearch } from "@/modules/global-search/components/global-search";
import { getVaultStatistics } from "@/modules/dashboard/utils/vault-statistics";
import { PrivateSheet, useCloseOnBackground } from "./private-item-ui";
import { LinkWorkspace } from "@/modules/smart-linking/components/link-workspace";
import type { NavigationTarget } from "@/components/layout/vault-navigation";
import { canQuickCreate } from "@/components/layout/vault-navigation";
import { ProjectWorkspace, type ProjectLocation } from "@/modules/projects/components/project-workspace";
import { ProjectItem } from "@/modules/projects/components/project-item";
import { useItemLinks } from "./link-context";

import type { VaultTab } from "@/components/layout/tabs";

import {
  Plus,
  Search,
  KeyRound,
  LockKeyhole,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";

import { useVault } from "@/core/vault/use-vault";

import {
  upsertAccount,
  removeAccount,
} from "@/core/vault/data";

import type {
  VaultDataWithItems,
  VaultItemType,
} from "@/core/vault/data";

import {
  getTotpItems,
} from "@/core/vault/selectors/selectors";

import type {
  AuthenticatorAccount,
} from "@/modules/authenticator/types";

import {
  AccountRow,
} from "@/modules/authenticator/components/account-row";

import {
  AccountForm,
} from "@/modules/authenticator/components/account-form";

import { UnlockScreen } from "./unlock-screen";

import {
  ImportPanel,
} from "@/modules/authenticator/components/import-panel";

import { Import } from "lucide-react";

type VaultController = ReturnType<typeof useVault>;

interface WorkspaceProps {
  preview: boolean;
  activeTab: VaultTab;
  email?: string;
  accessTeamDomain: string;
  version: string;
  onNavigate?: (tab: VaultTab, module?: VaultItemType, itemId?: string, action?: DashboardAction) => void;
  navigationTarget?: NavigationTarget | null;
  onReturnFromTarget?: () => void;
  onClearNavigation?: () => void;
  settingsPage?: string | null;
  onSettingsPage?: (page: string | null) => void;
}

interface AccountListProps {
  data: VaultDataWithItems;
  vault: VaultController;
  initialAccountId?: string;
  initialAction?: DashboardAction;
}

function EmptyState({
  searching = false,
}: {
  searching?: boolean;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <KeyRound size={32} strokeWidth={1.3} />
      </div>

      <h2>
        {searching
          ? "Không tìm thấy tài khoản"
          : "Chưa có tài khoản"}
      </h2>

      <p>
        {searching
          ? "Thử tìm kiếm bằng từ khóa khác."
          : "Các tài khoản xác thực của bạn sẽ xuất hiện tại đây."}
      </p>
    </div>
  );
}

function PreviewWorkspace() {
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>2FA</h1>
          <p>Quản lý mã xác thực hai bước.</p>
        </div>

        <button
          className="primary-button"
          disabled
          type="button"
        >
          <Plus size={18} />
          Thêm mới
        </button>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={18} />
          <input
            placeholder="Tìm kiếm tài khoản..."
            aria-label="Tìm kiếm tài khoản"
            disabled
          />
        </div>
      </div>

      <div className="section-heading">
        <span>Tất cả tài khoản</span>
        <span>0</span>
      </div>

      <EmptyState />
    </>
  );
}

function AccountList({
  data,
  vault,
  initialAccountId,
  initialAction,
}: AccountListProps) {
  const links = useItemLinks();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");

  const [importOpen, setImportOpen] = useState(initialAction === "import");

  const [editor, setEditor] = useState<
    AuthenticatorAccount | "new" | null
  >(initialAction === "create" ? "new" : null);

  const accounts = getTotpItems(data);

  const categories = Array.from(
    new Set(
      accounts
        .map((item) => item.category)
        .filter(Boolean),
    ),
  ).sort();

  const keyword = query.trim().toLowerCase();

  const filtered = accounts
    .filter((item) => {
      if (initialAccountId && item.id !== initialAccountId) return false;
      if (
        filter === "favorite" &&
        !item.favorite
      ) {
        return false;
      }

      if (
        filter.startsWith("category:") &&
        item.category !== filter.slice(9)
      ) {
        return false;
      }
      if (filter.startsWith("project:") && (!data.version || data.version !== 3 || !data.memberships.some((membership) => membership.projectId === filter.slice(8) && membership.itemId === item.id))) return false;

      if (!keyword) return true;

      return [
        item.issuer,
        item.account,
        item.category,
      ].some((value) =>
        value.toLowerCase().includes(keyword),
      );
    })
    .sort(
      (a, b) =>
        Number(b.favorite) - Number(a.favorite) ||
        a.issuer.localeCompare(b.issuer),
    );

  async function save(
    item: AuthenticatorAccount,
  ) {
    if (!vault.canUse()) return;

    const next = upsertAccount(data, item);

    if (await vault.commit(next)) {
      setEditor(null);
    }
  }

  async function saveImported(
    accounts: AuthenticatorAccount[],
  ): Promise<boolean> {
    if (!vault.canUse() || vault.busy) {
      return false;
    }

    const next = accounts.reduce(
      (current, account) =>
        upsertAccount(current, account),
      data,
    );

    const saved = await vault.commit(next);
    if (saved) setImportOpen(false);
    return saved;
  }

  async function deleteItem(
    item: AuthenticatorAccount,
  ) {
    if (vault.busy || !vault.canUse()) return;

    const confirmed = window.confirm(
      `Xóa tài khoản ${item.issuer} khỏi Vault?`,
    );

    if (!confirmed) return;

    await vault.commit(
      removeAccount(data, item.id),
    );
  }

  async function favoriteItem(
    item: AuthenticatorAccount,
    updatedAt: number,
  ) {
    if (vault.busy || !vault.canUse()) return;

    await vault.commit(
      upsertAccount(data, {
        ...item,
        favorite: !item.favorite,
        updatedAt,
      }),
    );
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>2FA</h1>
        </div>

        <div className="heading-actions">
          <button type="button" className="secondary-button qr-add-button" disabled={vault.busy} onClick={() => { if (vault.canUse()) { setEditor(null); setImportOpen(true); } }}><Import size={17} /><span>Quét QR</span></button>
          <button
            type="button"
            className="secondary-button"
            aria-label="Khóa Vault"
            onClick={vault.lock}
          >
            <LockKeyhole size={17} />
          </button>

          <button
            type="button"
            className="primary-button"
            disabled={vault.busy}
            onClick={() => {
              if (vault.canUse()) {
                setImportOpen(false);
                setEditor("new");
              }
            }}
          >
            <Plus size={18} />
            Thêm mới
          </button>
        </div>
      </div>

      {importOpen && (
        <PrivateSheet title="Nhập tài khoản / QR" onClose={() => setImportOpen(false)}>
        <ImportPanel
          existing={accounts}
          busy={vault.busy}
          onClose={() => setImportOpen(false)}
          onSave={saveImported}
        />
        </PrivateSheet>
      )}

      {editor !== null && (
        data.version === 3 ? <ProjectItem vault={vault} type="totp" itemId={editor === "new" ? undefined : editor.id} onClose={() => setEditor(null)} onOpen={(item) => links?.open(item.id)} /> :
        <AccountForm
          key={editor === "new" ? "new" : editor.id}
          initial={
            editor === "new" ? undefined : editor
          }
          busy={vault.busy}
          onClose={() => setEditor(null)}
          onSave={save}
        />
      )}

      <div className="toolbar account-toolbar">
        <div className="search-box">
          <Search size={18} />

          <input
            placeholder="Tìm kiếm tài khoản..."
            aria-label="Tìm kiếm tài khoản"
            value={query}
            onChange={(event) =>
              setQuery(event.target.value)
            }
          />
        </div>

        <select
          className="filter-select"
          aria-label="Lọc tài khoản"
          value={filter}
          onChange={(event) =>
            setFilter(event.target.value)
          }
        >
          <option value="all">
            Tất cả tài khoản
          </option>

          <option value="favorite">
            Yêu thích
          </option>

          {categories.map((category) => (
            <option
              key={category}
              value={`category:${category}`}
            >
              {category}
            </option>
          ))}
          {data.version === 3 && data.projects.map((project) => <option key={project.id} value={`project:${project.id}`}>{project.name}</option>)}
        </select>
      </div>

      <div className="section-heading">
        <span>Tài khoản xác thực</span>
        <span>{filtered.length}/{accounts.length}</span>
      </div>

      {filtered.length === 0 && (
        <EmptyState
          searching={Boolean(
            keyword || filter !== "all",
          )}
        />
      )}

      <div className="otp-list">
        {filtered.map((item) => (
          <AccountRow
            key={`${item.id}:${item.updatedAt}`}
            account={item}
            busy={vault.busy}
            canUse={vault.canUse}
            onEdit={() => {
              if (vault.canUse()) {
                setImportOpen(false);
                setEditor(item);
              }
            }}
            onDelete={() => {
              void deleteItem(item);
            }}
            onFavorite={(updatedAt) => {
              void favoriteItem(item, updatedAt);
            }}
          />
        ))}
      </div>
    </>
  );
}

export function VaultWorkspace({
  preview,
  activeTab,
  email,
  accessTeamDomain,
  version,
  onNavigate,
  navigationTarget,
  onReturnFromTarget,
  onClearNavigation,
  settingsPage,
  onSettingsPage,
}: WorkspaceProps) {
  const vault = useVault(preview);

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

  return <OpenVaultWorkspace vault={vault} preview={preview} activeTab={activeTab} email={email} accessTeamDomain={accessTeamDomain} version={version} onNavigate={onNavigate} navigationTarget={navigationTarget} onReturnFromTarget={onReturnFromTarget} settingsPage={settingsPage} onSettingsPage={onSettingsPage} />;
}

function OpenVaultWorkspace({ vault, preview, activeTab, email, accessTeamDomain, version, onNavigate, navigationTarget, onReturnFromTarget, settingsPage, onSettingsPage }: WorkspaceProps & { vault: VaultController }) {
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
    return () => window.removeEventListener("keydown", shortcut);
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

      {activeTab === "storage" && <div className="import-toolbar"><button type="button" className="secondary-button" onClick={openSearch}><Search size={17} />Tìm trong toàn Vault <kbd>⌘K / Ctrl+K</kbd></button></div>}
      {navigationTarget?.module && <div className="import-toolbar"><button type="button" className="secondary-button" onClick={onReturnFromTarget}>← Quay lại {navigationTarget.returnTab === "overview" ? "Tổng quan" : "vị trí trước"}</button></div>}

      {activeTab === "overview" && <DashboardWorkspace data={vault.data} vault={vault} preview={preview} onNavigate={navigate} onSearch={openSearch} />}

      {activeTab === "projects" && <><div className="projects-global-search"><button type="button" className="search-box" onClick={openSearch}><Search size={18} /><span>Tìm trong toàn Vault</span><kbd>⌘K</kbd></button></div><ProjectWorkspace key={`projects:${projectNavigation}`} vault={vault} location={projectLocation ?? { projectId: null, unassigned: false }} onLocation={setProjectLocation} onBack={() => navigate("storage")} /></>}

      {activeTab === "authenticator" && (
        <AccountList
          key={`${navigationTarget?.itemId ?? ""}:${navigationTarget?.action ?? ""}`}
          data={vault.data}
          vault={vault}
          initialAccountId={navigationTarget?.module === "totp" ? navigationTarget.itemId : undefined}
          initialAction={navigationTarget?.module === "totp" ? navigationTarget.action : undefined}
        />
      )}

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
        />
      )}

      {activeTab === "settings" && (
        <SettingsWorkspace
          vault={vault}
          email={email}
          accessTeamDomain={accessTeamDomain}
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
