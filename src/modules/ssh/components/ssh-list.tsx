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
  SshItem,
} from "@/core/vault/schema/types";

import {
  ArrowLeft,
  LockKeyhole,
  Plus,
  Server,
} from "lucide-react";

import {
  SshDetail,
} from "./ssh-detail";

import {
  SshFilters,
} from "./ssh-filters";

import {
  SshForm,
} from "./ssh-form";

import {
  SshRenewalSummary,
} from "./ssh-renewal-summary";

import {
  SshRow,
} from "./ssh-row";

import {
  renewalDate,
  renewalStatus,
} from "../utils/ssh-renewal";

import {
  DEFAULT_SSH_FILTERS,
  filterSsh,
  sortSsh,
  sshOperatingSystems,
  sshProjects,
  sshProviders,
  sshRegions,
  type SshFilterState,
} from "../utils/ssh-search";

import {
  sshTitle,
  toNewSshInput,
  type SshItemInput,
} from "../utils/ssh-display";

type VaultController = ReturnType<typeof useVault>;

interface EditorState {
  id: string;
  input: SshItemInput;
}

interface Props {
  vault: VaultController;
  onBack: () => void;
  initialId?: string;
  initialAction?: "create" | "import";
}

export function SshList({
  vault,
  onBack,
  initialId,
  initialAction,
}: Props) {
  const links = useItemLinks();
  const [filters, setFilters] =
    useState<SshFilterState>(
      DEFAULT_SSH_FILTERS,
    );
  const [editor, setEditor] = useState<
    EditorState | "new" | null
  >(initialAction ? "new" : null);
  const [detailId, setDetailId] = useState<
    string | null
  >(initialId ?? null);
  const [error, setError] = useState("");
  const [upgrading, setUpgrading] = useState(false);

  const items: SshItem[] =
    vault.getItemsByType("ssh");

  const [now] = useState(() => Date.now());
  const visible = sortSsh(
    filterSsh(items, filters, now),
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
    input: SshItemInput,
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
      "Không thể lưu VPS. Vault có thể đã thay đổi trên thiết bị khác.",
    );
  }

  async function remove(
    item: SshItem,
  ): Promise<void> {
    if (vault.busy || !vault.canUse()) return;

    if (
      !window.confirm(
        `Xóa VPS ${sshTitle(item)} khỏi Vault?`,
      )
    ) {
      return;
    }

    setError("");

    if (await vault.deleteItem(item.id)) {
      setDetailId(null);
      return;
    }

    setError("Không thể xóa VPS.");
  }

  async function duplicate(
    item: SshItem,
  ): Promise<void> {
    if (vault.busy || !vault.canUse()) return;

    setError("");

    const ok = await vault.createItem({
      ...toNewSshInput(item),
      title: `${item.title} (bản sao)`,
      serverName: `${item.serverName} (bản sao)`,
    });

    if (!ok) {
      setError("Không thể nhân bản VPS.");
    }
  }

  async function favorite(
    item: SshItem,
  ): Promise<void> {
    if (vault.busy || !vault.canUse()) return;
    await vault.toggleFavorite(item.id);
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>VPS & SSH</h1>
          <p>
            Máy chủ và credential được mã hóa trong cùng
            một Vault.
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
            Thêm VPS
          </button>
        </div>
      </div>

      {needsUpgrade && (
        <div className="password-banner" role="status">
          <LockKeyhole size={17} aria-hidden="true" />

          <p>
            Vault đang lưu ở Schema V1. VPS & SSH chỉ có
            thể lưu sau khi nâng cấp lên Schema V2. Dữ liệu
            Authenticator, Password và API Key được giữ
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

      <SshRenewalSummary items={items} now={now} />

      <SshFilters
        filters={filters}
        providers={sshProviders(items)}
        projects={sshProjects(items)}
        regions={sshRegions(items)}
        operatingSystems={sshOperatingSystems(items)}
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
            <Server size={30} strokeWidth={1.3} />
          </div>

          <h2>
            {items.length
              ? "Không tìm thấy VPS"
              : "Chưa có VPS"}
          </h2>

          <p>
            {items.length
              ? "Thử thay đổi từ khóa hoặc bộ lọc."
              : needsUpgrade
                ? "Nâng cấp Vault để bắt đầu lưu VPS."
                : "Các máy chủ sẽ xuất hiện tại đây."}
          </p>
        </div>
      )}

      <div className="password-list">
        {visible.map((item) => (
          <SshRow
            key={item.id}
            item={item}
            status={renewalStatus(
              renewalDate(item),
              now,
            )}
            showHost={filters.showHost}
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

      {editor !== null && (vault.data?.version === 3 ? <ProjectItem key={editor === "new" ? "new" : editor.id} vault={vault} type="ssh" itemId={editor === "new" ? undefined : editor.id} startEditing onClose={() => setEditor(null)} onOpen={(item) => links?.open(item.id)} /> :
        <SshForm
          key={
            editor === "new"
              ? "new"
              : `edit-${editor.id}`
          }
          initial={
            editor === "new" ? undefined : editor.input
          }
          projects={sshProjects(items)}
          busy={vault.busy}
          onClose={() => setEditor(null)}
          onSave={save}
        />
      )}

      {selected && (vault.data?.version === 3 ? <ProjectItem key={selected.id} vault={vault} type="ssh" itemId={selected.id} onClose={() => setDetailId(null)} onOpen={(item) => links?.open(item.id)} /> :
        <SshDetail
          key={selected.id}
          item={selected}
          status={renewalStatus(
            renewalDate(selected),
            now,
          )}
          busy={vault.busy}
          canUse={vault.canUse}
          onClose={() => setDetailId(null)}
          onEdit={() => {
            setDetailId(null);
            setEditor({
              id: selected.id,
              input: toNewSshInput(selected),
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
