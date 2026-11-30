"use client";
import { ProjectItem } from "@/modules/projects/components/project-item";
import { useItemLinks } from "@/components/vault/link-context";

import {
  useState,
} from "react";

import type {
  useVault,
} from "@/core/vault/use-vault";

import type {
  PasswordItem,
  TotpItem,
} from "@/core/vault/schema/types";

import {
  ArrowLeft,
  KeyRound,
  Plus,
  LockKeyhole,
} from "lucide-react";

import {
  PasswordFilters,
} from "./password-filters";

import {
  PasswordForm,
} from "./password-form";

import {
  PasswordDetail,
} from "./password-detail";

import {
  PasswordRow,
} from "./password-row";

import {
  filterPasswords,
  passwordCategories,
  passwordProjects,
  sortPasswords,
  DEFAULT_PASSWORD_FILTERS,
  type PasswordFilterState,
} from "../utils/password-search";

import {
  toNewPasswordInput,
  type PasswordItemInput,
} from "../utils/password-display";

type VaultController = ReturnType<typeof useVault>;

interface EditorState {
  id: string;
  input: PasswordItemInput;
}

interface Props {
  vault: VaultController;
  onBack: () => void;
  onOpenAuthenticator: (id?: string) => void;
  initialId?: string;
  onOpenRecovery?: (id: string) => void;
  initialAction?: "create" | "generate";
}

export function PasswordList({
  vault,
  onBack,
  onOpenAuthenticator,
  initialId,
  onOpenRecovery,
  initialAction,
}: Props) {
  const links = useItemLinks();
  const [filters, setFilters] =
    useState<PasswordFilterState>(
      DEFAULT_PASSWORD_FILTERS,
    );
  const [editor, setEditor] = useState<
    EditorState | "new" | null
  >(initialAction ? "new" : null);
  const [detailId, setDetailId] = useState<
    string | null
  >(initialId ?? null);
  const [error, setError] = useState("");
  const [upgrading, setUpgrading] = useState(false);

  const items: PasswordItem[] =
    vault.getItemsByType("password");

  const totpAccounts: TotpItem[] =
    vault.getTotpItems();

  const projects = passwordProjects(items);
  const categories = passwordCategories(items);
  const visible = sortPasswords(
    filterPasswords(items, filters),
    filters.sort,
  );

  const selected = detailId
    ? items.find((item) => item.id === detailId)
    : undefined;

  const needsUpgrade = vault.schemaVersion === 1;

  async function upgrade(): Promise<void> {
    if (upgrading || !vault.canUse()) return;

    setUpgrading(true);
    setError("");

    try {
      await vault.migrateToV2();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Không thể nâng cấp Vault.",
      );
    } finally {
      setUpgrading(false);
    }
  }

  async function save(
    input: PasswordItemInput,
  ): Promise<void> {
    if (vault.busy || !vault.canUse()) return;

    setError("");

    const ok =
      editor && editor !== "new"
        ? await vault.updateItem(editor.id, input)
        : await vault.createItem(input);

    if (ok) {
      setEditor(null);
      return;
    }

    setError(
      "Không thể lưu mật khẩu. Vault có thể đã thay đổi trên thiết bị khác.",
    );
  }

  async function remove(
    item: PasswordItem,
  ): Promise<void> {
    if (vault.busy || !vault.canUse()) return;

    const confirmed = window.confirm(
      `Xóa mật khẩu ${item.title} khỏi Vault?`,
    );

    if (!confirmed) return;

    setError("");

    if (await vault.deleteItem(item.id)) {
      setDetailId(null);
      return;
    }

    setError("Không thể xóa mật khẩu.");
  }

  async function duplicate(
    item: PasswordItem,
  ): Promise<void> {
    if (vault.busy || !vault.canUse()) return;

    setError("");

    const ok = await vault.createItem({
      ...toNewPasswordInput(item),
      title: `${item.title} (bản sao)`,
    });

    if (!ok) {
      setError("Không thể nhân bản mật khẩu.");
    }
  }

  async function favorite(
    item: PasswordItem,
  ): Promise<void> {
    if (vault.busy || !vault.canUse()) return;
    await vault.toggleFavorite(item.id);
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Mật khẩu</h1>
          <p>
            Tài khoản và mật khẩu được mã hóa trong Vault.
          </p>
        </div>

        <div className="heading-actions">
          <button
            type="button"
            className="secondary-button"
            aria-label="Quay lại kho lưu trữ"
            onClick={onBack}
          >
            <ArrowLeft size={17} />
          </button>

          <button
            type="button"
            className="primary-button"
            disabled={vault.busy || needsUpgrade || upgrading}
            onClick={() => {
              if (vault.canUse()) {
                setError("");
                setEditor("new");
              }
            }}
          >
            <Plus size={18} />
            Thêm mật khẩu
          </button>
        </div>
      </div>

      {needsUpgrade && (
        <div className="password-banner" role="status">
          <LockKeyhole size={17} aria-hidden="true" />

          <p>
            Vault đang lưu ở Schema V1. Mật khẩu chỉ có thể
            lưu sau khi nâng cấp lên Schema V2. Dữ liệu
            Authenticator và mã OTP được giữ nguyên.
          </p>

          {vault.v2WriteEnabled ? (
            <button
              type="button"
              className="secondary-button"
              disabled={busyDisabled(vault, upgrading)}
              onClick={() => {
                void upgrade();
              }}
            >
              Nâng cấp Vault lên V2
            </button>
          ) : (
            <p className="banner-note">
              Ghi Schema V2 chưa được kích hoạt cho bản dựng này.
            </p>
          )}
        </div>
      )}

      <PasswordFilters
        filters={filters}
        categories={categories}
        projects={projects}
        shown={visible.length}
        total={items.length}
        onChange={setFilters}
      />

      {error && (
        <p className="form-error" role="alert">{error}</p>
      )}

      {!visible.length && (
        <div className="empty-state">
          <div className="empty-icon">
            <KeyRound size={30} strokeWidth={1.3} />
          </div>

          <h2>
            {items.length
              ? "Không tìm thấy mật khẩu"
              : "Chưa có mật khẩu"}
          </h2>

          <p>
            {items.length
              ? "Thử thay đổi từ khóa hoặc bộ lọc."
              : needsUpgrade
                ? "Nâng cấp Vault để bắt đầu lưu mật khẩu."
                : "Các tài khoản mật khẩu sẽ xuất hiện tại đây."}
          </p>
        </div>
      )}

      <div className="password-list">
        {visible.map((item) => (
          <PasswordRow
            key={item.id}
            item={item}
            busy={vault.busy}
            onFavorite={() => {
              void favorite(item);
            }}
            onOpen={() => {
              if (vault.canUse()) setDetailId(item.id);
            }}
          />
        ))}
      </div>

      {editor !== null && (vault.data?.version === 3 ? <ProjectItem key={editor === "new" ? "new" : editor.id} vault={vault} type="password" itemId={editor === "new" ? undefined : editor.id} startEditing initialGenerator={initialAction === "generate" && editor === "new"} onClose={() => setEditor(null)} onOpen={(item) => setDetailId(item.id)} /> :
        <PasswordForm
          key={
            editor === "new"
              ? "new"
              : `edit-${editor.id}`
          }
          initial={
            editor === "new" ? undefined : editor.input
          }
          totpAccounts={totpAccounts}
          projects={projects}
          busy={vault.busy}
          initialGenerator={initialAction === "generate" && editor === "new"}
          onClose={() => setEditor(null)}
          onSave={save}
        />
      )}

      {selected && (vault.data?.version === 3 ? <ProjectItem key={selected.id} vault={vault} type="password" itemId={selected.id} onClose={() => setDetailId(null)} onOpen={(item) => links?.open(item.id)} /> :
        <PasswordDetail
          item={selected}
          totpAccount={totpAccounts.find(
            (account) => account.id === selected.totpId,
          )}
          busy={vault.busy}
          canUse={vault.canUse}
          onClose={() => setDetailId(null)}
          onEdit={() => {
            setDetailId(null);
            setEditor({
              id: selected.id,
              input: toNewPasswordInput(selected),
            });
          }}
          onDelete={() => {
            void remove(selected);
          }}
          onDuplicate={() => {
            void duplicate(selected);
          }}
          onFavorite={() => {
            void favorite(selected);
          }}
          onOpenAuthenticator={onOpenAuthenticator}
          linkedRecovery={vault.getItemsByType("recovery_codes").filter((item) => item.passwordId === selected.id)}
          onOpenRecovery={onOpenRecovery}
        />
      )}
    </>
  );
}

function busyDisabled(
  vault: VaultController,
  upgrading: boolean,
): boolean {
  return vault.busy || upgrading;
}
