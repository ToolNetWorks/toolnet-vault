"use client";

import { useState } from "react";

import { SettingsWorkspace } from "@/components/settings/settings-workspace";
import { StorageWorkspace } from "@/components/storage/storage-workspace";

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
  VaultDataV2,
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
  onNavigate?: (tab: VaultTab) => void;
}

interface AccountListProps {
  data: VaultDataV2;
  vault: VaultController;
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
          <h1>Authenticator</h1>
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
}: AccountListProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");

  const [importOpen, setImportOpen] = useState(false);

  const [editor, setEditor] = useState<
    AuthenticatorAccount | "new" | null
  >(null);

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

    return vault.commit(next);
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
          <h1>Authenticator</h1>
          <p>Quản lý mã xác thực hai bước.</p>
        </div>

        <div className="heading-actions">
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

      <div className="import-toolbar">
        <button
          type="button"
          className="secondary-button"
          disabled={vault.busy}
          onClick={() => {
            if (!vault.canUse()) return;

            setEditor(null);
            setImportOpen(true);
          }}
        >
          <Import size={17} />
          Nhập tài khoản / QR
        </button>
      </div>

      {importOpen && (
        <ImportPanel
          existing={accounts}
          busy={vault.busy}
          onClose={() => setImportOpen(false)}
          onSave={saveImported}
        />
      )}

      {editor !== null && (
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
}: WorkspaceProps) {
  const vault = useVault(preview);

  if (vault.mode === "preview") {
    return (
      <section className="content">
        {activeTab === "storage" ? (
          <StorageWorkspace
            data={{ version: 2, items: [] }}
            preview
          />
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

  return (
    <section className="content">
      {preview && (
        <p className="local-test-notice">
          Môi trường kiểm thử. Chỉ sử dụng dữ liệu giả.
        </p>
      )}

      {activeTab === "authenticator" && (
        <AccountList
          data={vault.data}
          vault={vault}
        />
      )}

      {activeTab === "storage" && (
        <StorageWorkspace
          data={vault.data}
          vault={vault}
          onOpenAuthenticator={() => {
            onNavigate?.("authenticator");
          }}
        />
      )}

      {activeTab === "settings" && (
        <SettingsWorkspace
          vault={vault}
          email={email}
          accessTeamDomain={accessTeamDomain}
          preview={preview}
          version={version}
        />
      )}
    </section>
  );
}
