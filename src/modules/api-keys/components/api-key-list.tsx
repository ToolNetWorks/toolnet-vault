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
  ApiKeyItem,
} from "@/core/vault/schema/types";

import {
  ArrowLeft,
  KeyRound,
  LockKeyhole,
  Plus,
} from "lucide-react";

import {
  ApiKeyFilters,
} from "./api-key-filters";

import {
  ApiKeyForm,
} from "./api-key-form";

import {
  ApiKeyDetail,
} from "./api-key-detail";

import {
  ApiKeyRow,
} from "./api-key-row";

import {
  DEFAULT_API_KEY_FILTERS,
  apiKeyProjects,
  apiKeyProviders,
  filterApiKeys,
  sortApiKeys,
  type ApiKeyFilterState,
} from "../utils/api-key-search";

import {
  expirationStatus,
} from "../utils/api-key-expiration";

import {
  toNewApiKeyInput,
  type ApiKeyItemInput,
} from "../utils/api-key-display";

type VaultController = ReturnType<typeof useVault>;

interface EditorState {
  id: string;
  input: ApiKeyItemInput;
}

interface Props {
  vault: VaultController;
  onBack: () => void;
  initialId?: string;
  initialAction?: "create" | "import";
}

export function ApiKeyList({
  vault,
  onBack,
  initialId,
  initialAction,
}: Props) {
  const links = useItemLinks();
  const [filters, setFilters] =
    useState<ApiKeyFilterState>(
      DEFAULT_API_KEY_FILTERS,
    );
  const [editor, setEditor] = useState<
    EditorState | "new" | null
  >(initialAction ? "new" : null);
  const [detailId, setDetailId] = useState<
    string | null
  >(initialId ?? null);
  const [error, setError] = useState("");
  const [upgrading, setUpgrading] = useState(false);

  const items: ApiKeyItem[] =
    vault.getItemsByType("api_key");

  const [now] = useState(() => Date.now());
  const visible = sortApiKeys(
    filterApiKeys(items, filters, now),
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
    input: ApiKeyItemInput,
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
      "Không thể lưu API Key. Vault có thể đã thay đổi trên thiết bị khác.",
    );
  }

  async function remove(
    item: ApiKeyItem,
  ): Promise<void> {
    if (vault.busy || !vault.canUse()) return;

    if (
      !window.confirm(
        `Xóa API Key ${item.title} khỏi Vault?`,
      )
    ) {
      return;
    }

    setError("");

    if (await vault.deleteItem(item.id)) {
      setDetailId(null);
      return;
    }

    setError("Không thể xóa API Key.");
  }

  async function duplicate(
    item: ApiKeyItem,
  ): Promise<void> {
    if (vault.busy || !vault.canUse()) return;

    setError("");

    const ok = await vault.createItem({
      ...toNewApiKeyInput(item),
      title: `${item.title} (bản sao)`,
    });

    if (!ok) {
      setError("Không thể nhân bản API Key.");
    }
  }

  async function favorite(
    item: ApiKeyItem,
  ): Promise<void> {
    if (vault.busy || !vault.canUse()) return;
    await vault.toggleFavorite(item.id);
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>API Keys & Tokens</h1>
          <p>
            Credential được mã hóa trong cùng một Vault.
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
            Thêm API Key
          </button>
        </div>
      </div>

      {needsUpgrade && (
        <div className="password-banner" role="status">
          <LockKeyhole size={17} aria-hidden="true" />

          <p>
            Vault đang lưu ở Schema V1. API Key chỉ có thể
            lưu sau khi nâng cấp lên Schema V2. Dữ liệu
            Authenticator và Password được giữ nguyên.
          </p>

          {vault.v2WriteEnabled ? (
            <button
              type="button"
              className="secondary-button"
              disabled={vault.busy || upgrading}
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

      <ApiKeyFilters
        filters={filters}
        providers={apiKeyProviders(items)}
        projects={apiKeyProjects(items)}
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
              ? "Không tìm thấy API Key"
              : "Chưa có API Key"}
          </h2>

          <p>
            {items.length
              ? "Thử thay đổi từ khóa hoặc bộ lọc."
              : needsUpgrade
                ? "Nâng cấp Vault để bắt đầu lưu API Key."
                : "Các API Key sẽ xuất hiện tại đây."}
          </p>
        </div>
      )}

      <div className="password-list">
        {visible.map((item) => (
          <ApiKeyRow
            key={item.id}
            item={item}
            status={expirationStatus(
              item.expirationDate,
              now,
            )}
            busy={vault.busy}
            canUse={vault.canUse}
            onFavorite={() => {
              void favorite(item);
            }}
            onOpen={() => {
              if (vault.canUse()) setDetailId(item.id);
            }}
          />
        ))}
      </div>

      {editor !== null && (vault.data?.version === 3 ? <ProjectItem key={editor === "new" ? "new" : editor.id} vault={vault} type="api_key" itemId={editor === "new" ? undefined : editor.id} startEditing onClose={() => setEditor(null)} onOpen={(item) => links?.open(item.id)} /> :
        <ApiKeyForm
          key={
            editor === "new"
              ? "new"
              : `edit-${editor.id}`
          }
          initial={
            editor === "new" ? undefined : editor.input
          }
          projects={apiKeyProjects(items)}
          busy={vault.busy}
          onClose={() => setEditor(null)}
          onSave={save}
        />
      )}

      {selected && (vault.data?.version === 3 ? <ProjectItem key={selected.id} vault={vault} type="api_key" itemId={selected.id} onClose={() => setDetailId(null)} onOpen={(item) => links?.open(item.id)} /> :
        <ApiKeyDetail
          key={selected.id}
          item={selected}
          status={expirationStatus(
            selected.expirationDate,
            now,
          )}
          busy={vault.busy}
          canUse={vault.canUse}
          onClose={() => setDetailId(null)}
          onEdit={() => {
            setDetailId(null);
            setEditor({
              id: selected.id,
              input: toNewApiKeyInput(selected),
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
        />
      )}
    </>
  );
}
