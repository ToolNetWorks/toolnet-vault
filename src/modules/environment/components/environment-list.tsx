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
  EnvironmentItem,
} from "@/core/vault/schema/types";

import {
  ArrowLeft,
  Braces,
  LockKeyhole,
  Plus,
} from "lucide-react";

import {
  EnvironmentDetail,
} from "./environment-detail";

import {
  EnvironmentFilters,
} from "./environment-filters";

import {
  EnvironmentForm,
} from "./environment-form";

import {
  EnvironmentRow,
} from "./environment-row";

import {
  DEFAULT_ENVIRONMENT_FILTERS,
  environmentProjects,
  environmentServices,
  filterEnvironment,
  sortEnvironment,
  type EnvironmentFilterState,
} from "../utils/env-search";

import {
  environmentTitle,
  toNewEnvironmentInput,
  type EnvironmentItemInput,
} from "../utils/env-display";

type VaultController = ReturnType<typeof useVault>;

interface EditorState {
  id: string;
  input: EnvironmentItemInput;
}

interface Props {
  vault: VaultController;
  onBack: () => void;
  initialId?: string;
  initialAction?: "create" | "import";
}

export function EnvironmentList({
  vault,
  onBack,
  initialId,
  initialAction,
}: Props) {
  const links = useItemLinks();
  const [filters, setFilters] =
    useState<EnvironmentFilterState>(
      DEFAULT_ENVIRONMENT_FILTERS,
    );
  const [editor, setEditor] = useState<
    EditorState | "new" | null
  >(initialAction ? "new" : null);
  const [detailId, setDetailId] = useState<
    string | null
  >(initialId ?? null);
  const [error, setError] = useState("");
  const [upgrading, setUpgrading] = useState(false);

  const items: EnvironmentItem[] =
    vault.getItemsByType("environment");
  const visible = sortEnvironment(
    filterEnvironment(items, filters),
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
    input: EnvironmentItemInput,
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
      "Không thể lưu ENV. Vault có thể đã thay đổi trên thiết bị khác.",
    );
  }

  async function saveRaw(
    id: string,
    rawContent: string,
  ): Promise<boolean> {
    if (vault.busy || !vault.canUse()) return false;

    setError("");
    const ok = await vault.updateItem(id, {
      rawContent,
      variables: undefined,
    });
    if (!ok) {
      setError(
        "Không thể lưu nội dung ENV. Vault có thể đã thay đổi trên thiết bị khác.",
      );
    }
    return ok;
  }

  async function remove(
    item: EnvironmentItem,
  ): Promise<void> {
    if (vault.busy || !vault.canUse()) return;

    if (
      !window.confirm(
        `Xóa file ENV ${environmentTitle(item)} khỏi Vault?`,
      )
    ) {
      return;
    }

    setError("");
    if (await vault.deleteItem(item.id)) {
      setDetailId(null);
      return;
    }
    setError("Không thể xóa file ENV.");
  }

  async function duplicate(
    item: EnvironmentItem,
  ): Promise<void> {
    if (vault.busy || !vault.canUse()) return;

    setError("");
    const ok = await vault.createItem({
      ...toNewEnvironmentInput(item),
      title: `${item.title} (bản sao)`,
    });
    if (!ok) {
      setError("Không thể nhân bản file ENV.");
    }
  }

  async function favorite(
    item: EnvironmentItem,
  ): Promise<void> {
    if (vault.busy || !vault.canUse()) return;
    await vault.toggleFavorite(item.id);
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Environment Variables</h1>
          <p>
            File .env được mã hóa trong cùng một Vault.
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
            disabled={
              vault.busy || needsUpgrade || upgrading
            }
            onClick={() => {
              if (vault.canUse()) {
                setError("");
                setEditor("new");
              }
            }}
          >
            <Plus size={18} />
            Thêm ENV
          </button>
        </div>
      </div>

      {needsUpgrade && (
        <div className="password-banner" role="status">
          <LockKeyhole size={17} aria-hidden="true" />

          <p>
            Vault đang lưu ở Schema V1. ENV chỉ có thể lưu
            sau khi nâng cấp lên Schema V2. Dữ liệu
            Authenticator, Password, API Key và SSH được giữ
            nguyên.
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

      <EnvironmentFilters
        filters={filters}
        projects={environmentProjects(items)}
        services={environmentServices(items)}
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
            <Braces size={30} strokeWidth={1.3} />
          </div>

          <h2>
            {items.length
              ? "Không tìm thấy file ENV"
              : "Chưa có file ENV"}
          </h2>

          <p>
            {items.length
              ? "Thử thay đổi từ khóa hoặc bộ lọc."
              : needsUpgrade
                ? "Nâng cấp Vault để bắt đầu lưu ENV."
                : "Tạo file ENV trống, dán nội dung hoặc nhập từ thiết bị."}
          </p>
        </div>
      )}

      <div className="password-list">
        {visible.map((item) => (
          <EnvironmentRow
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

      {editor !== null && (vault.data?.version === 3 ? <ProjectItem key={editor === "new" ? "new" : editor.id} vault={vault} type="environment" itemId={editor === "new" ? undefined : editor.id} startEditing onClose={() => setEditor(null)} onOpen={(item) => links?.open(item.id)} /> :
        <EnvironmentForm
          key={
            editor === "new"
              ? "new"
              : `edit-${editor.id}`
          }
          initial={
            editor === "new" ? undefined : editor.input
          }
          items={items}
          busy={vault.busy}
          canUse={vault.canUse}
          onClose={() => setEditor(null)}
          onSave={save}
        />
      )}

      {selected && (vault.data?.version === 3 ? <ProjectItem key={selected.id} vault={vault} type="environment" itemId={selected.id} onClose={() => setDetailId(null)} onOpen={(item) => links?.open(item.id)} /> :
        <EnvironmentDetail
          key={selected.id}
          item={selected}
          items={items}
          busy={vault.busy}
          canUse={vault.canUse}
          onClose={() => setDetailId(null)}
          onEdit={() => {
            setDetailId(null);
            setEditor({
              id: selected.id,
              input: toNewEnvironmentInput(selected),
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
          onSave={(rawContent) =>
            saveRaw(selected.id, rawContent)
          }
        />
      )}
    </>
  );
}
