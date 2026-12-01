"use client";

import { useState } from "react";
import { VaultBrowser } from "./vault-browser";
import { ProjectItem } from "@/modules/projects/components/project-item";
import { useItemLinks } from "@/components/vault/link-context";
import type { QuickTemplate } from "@/components/vault/quick-create";

import {
  Box,
  Braces,
  Code2,
  FileText,
  FolderClosed,
  KeyRound,
  LifeBuoy,
  Server,
  StickyNote,
  type LucideIcon,
} from "lucide-react";

import {
  countByType,
} from "@/core/vault/selectors/selectors";

import type {
  useVault,
} from "@/core/vault/use-vault";

import type { VaultDataWithItems, VaultItemType } from "@/core/vault/data";
import { ProjectWorkspace, type ProjectLocation } from "@/modules/projects/components/project-workspace";
import type { DashboardAction } from "@/modules/dashboard/components/dashboard-workspace";
import type { VaultTab } from "@/components/layout/tabs";

import {
  PasswordList,
} from "@/modules/passwords";

import {
  ApiKeyList,
} from "@/modules/api-keys";

import {
  SshList,
} from "@/modules/ssh";

import {
  EnvironmentList,
} from "@/modules/environment";
import { SecureNoteList } from "@/modules/secure-notes";
import { RecoveryList } from "@/modules/recovery-codes";
import { CustomItemList } from "@/modules/custom-items";

type VaultController = ReturnType<typeof useVault>;

interface StorageGroupDefinition {
  type: VaultItemType;
  label: string;
  description: string;
  phase: string;
  icon: LucideIcon;
}

const GROUPS: readonly StorageGroupDefinition[] = [
  {
    type: "password",
    label: "Mật khẩu",
    description:
      "Tài khoản, mật khẩu và liên kết TOTP.",
    phase: "10.2",
    icon: KeyRound,
  },
  {
    type: "api_key",
    label: "API Keys & Tokens",
    description:
      "Khóa API, access token và môi trường sử dụng.",
    phase: "10.3",
    icon: Code2,
  },
  {
    type: "ssh",
    label: "VPS & SSH",
    description:
      "Máy chủ, thông tin đăng nhập và khóa SSH.",
    phase: "10.4",
    icon: Server,
  },
  {
    type: "environment",
    label: "Environment Variables",
    description:
      "Biến môi trường và nội dung file .env.",
    phase: "10.5",
    icon: Braces,
  },
  {
    type: "secure_note",
    label: "Ghi chú bảo mật",
    description:
      "Ghi chú, nội dung và nhãn phân loại.",
    phase: "10.6",
    icon: StickyNote,
  },
  {
    type: "recovery_codes",
    label: "Recovery Codes",
    description:
      "Mã khôi phục và trạng thái đã sử dụng.",
    phase: "10.6",
    icon: LifeBuoy,
  },
  {
    type: "custom",
    label: "Kho tùy chỉnh",
    description:
      "Trường dữ liệu tùy chỉnh với từng kiểu giá trị.",
    phase: "10.7",
    icon: Box,
  },
];

interface Props {
  data: VaultDataWithItems;
  vault?: VaultController;
  preview?: boolean;
  onOpenAuthenticator?: (id?: string, create?: boolean) => void;
  navigationTarget?: { module?: VaultItemType; itemId?: string; action?: DashboardAction; returnTab: VaultTab } | null;
  onReturnFromTarget?: () => void;
  projectLocation?: ProjectLocation | null;
  onProjectLocation?: (location: ProjectLocation | null) => void;
  projectsHome?: boolean;
}

export function LegacyStorageWorkspace({
  data,
  vault,
  preview = false,
  onOpenAuthenticator,
  navigationTarget,
  onReturnFromTarget,
  projectLocation,
  onProjectLocation,
  projectsHome = false,
}: Props) {
  const links = useItemLinks();
  const [creating, setCreating] = useState<{ type: VaultItemType; template?: QuickTemplate } | null>(null);
  const [localAction, setLocalAction] = useState(false);
  const [openGroup, setOpenGroup] =
    useState<VaultItemType | null>(navigationTarget?.module ?? null);
  const [linkedItemId, setLinkedItemId] = useState<string | undefined>(navigationTarget?.itemId);
  const openLinked = (type: VaultItemType, id: string) => {
    if (!vault?.canUse()) return;
    setLinkedItemId(id);
    setOpenGroup(type);
  };
  const back = () => {
    setLocalAction(false);
    setOpenGroup(null);
    setLinkedItemId(undefined);
    if (navigationTarget?.module) onReturnFromTarget?.();
  };

  const counts = countByType(data);

  if ((projectsHome || projectLocation) && vault && !navigationTarget?.module) {
    return <ProjectWorkspace vault={vault} location={projectsHome ? { projectId: null, unassigned: false } : projectLocation!} onLocation={(location) => onProjectLocation?.(location)} onBack={() => onProjectLocation?.(null)} />;
  }

  if (linkedItemId && vault && openGroup && !vault.getItemById(linkedItemId)) {
    return <div className="empty-state"><h2>Mục không còn tồn tại</h2><p>Mục đã bị xóa hoặc không còn khả dụng trong Vault đang mở.</p><button type="button" className="secondary-button" onClick={back}>Quay lại</button></div>;
  }

  if (
    openGroup === "password" &&
    vault &&
    onOpenAuthenticator
  ) {
    return (
      <PasswordList
        vault={vault}
        onBack={back}
        initialId={linkedItemId}
        initialAction={localAction ? "create" : navigationTarget?.module === "password" && (navigationTarget.action === "create" || navigationTarget.action === "generate") ? navigationTarget.action : undefined}
        onOpenRecovery={(id) => openLinked("recovery_codes", id)}
        onOpenAuthenticator={onOpenAuthenticator}
      />
    );
  }

  if (
    openGroup === "api_key" &&
    vault
  ) {
    return (
      <ApiKeyList
        vault={vault}
        onBack={back}
        initialId={linkedItemId}
        initialAction={localAction ? "create" : navigationTarget?.module === "api_key" && (navigationTarget.action === "create" || navigationTarget.action === "import") ? navigationTarget.action : undefined}
      />
    );
  }

  if (
    openGroup === "ssh" &&
    vault
  ) {
    return (
      <SshList
        vault={vault}
        onBack={back}
        initialId={linkedItemId}
        initialAction={localAction ? "create" : navigationTarget?.module === "ssh" && (navigationTarget.action === "create" || navigationTarget.action === "import") ? navigationTarget.action : undefined}
      />
    );
  }

  if (
    openGroup === "environment" &&
    vault
  ) {
    return (
      <EnvironmentList
        vault={vault}
        onBack={back}
        initialId={linkedItemId}
        initialAction={localAction ? "create" : navigationTarget?.module === "environment" && (navigationTarget.action === "create" || navigationTarget.action === "import") ? navigationTarget.action : undefined}
      />
    );
  }

  if (openGroup === "secure_note" && vault) {
    return <SecureNoteList vault={vault} onBack={back} initialId={linkedItemId} initialCreate={localAction || (navigationTarget?.module === "secure_note" && navigationTarget.action === "create")} />;
  }

  if (openGroup === "recovery_codes" && vault) {
    return <RecoveryList vault={vault} onBack={back} initialId={linkedItemId} initialCreate={localAction || (navigationTarget?.module === "recovery_codes" && navigationTarget.action === "create")}
      onOpenPassword={(id) => openLinked("password", id)}
      onOpenAuthenticator={onOpenAuthenticator ?? (() => {})} />;
  }

  if (openGroup === "custom" && vault) {
    return <CustomItemList vault={vault} onBack={back} initialId={linkedItemId} initialCreate={localAction || (navigationTarget?.module === "custom" && navigationTarget.action === "create")} />;
  }

  if (vault && !preview) return <><VaultBrowser data={data} canCreate={(type) => !vault.busy && (type === "totp" || (data.version === 3 ? vault.v3WriteEnabled : data.version === 2 && vault.v2WriteEnabled))} onManage={(type) => { if (!vault.canUse()) return; if (type === "totp") onOpenAuthenticator?.(); else { setLocalAction(false); setLinkedItemId(undefined); setOpenGroup(type); } }} onOpen={(item) => { if (!vault.canUse()) return; if (data.version === 3) links?.open(item.id); else if (item.type === "totp") onOpenAuthenticator?.(item.id); else openLinked(item.type, item.id); }} onCreate={(type, template) => { if (!vault.canUse()) return; if (data.version === 3) setCreating({ type, template }); else if (type === "totp") onOpenAuthenticator?.(undefined, true); else { setLocalAction(true); setOpenGroup(type); } }} />{creating && <ProjectItem vault={vault} type={creating.type} template={creating.template} onClose={() => setCreating(null)} onOpen={(item) => links?.open(item.id)} />}</>;

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Kho lưu trữ</h1>
          <p>
            Các nhóm dữ liệu bảo mật trong Vault của bạn.
          </p>
        </div>
      </div>

      <p className="storage-notice">
        {preview
          ? "Bản xem trước không chứa dữ liệu thật. Nhóm Mật khẩu cần Vault đã mở khóa."
          : "Mật khẩu, API Keys, VPS & SSH, Environment Variables, Ghi chú bảo mật và Recovery Codes đã sẵn sàng."}
      </p>

      {vault && !preview && <button type="button" className="secondary-button project-entry" onClick={() => { if (vault.canUse()) onProjectLocation?.({ projectId: null, unassigned: false }); }}><FolderClosed size={19} /><span>Projects<small>Quản lý không gian làm việc và các mục dùng chung</small></span><span>{vault.getProjects().length}</span></button>}

      <div className="storage-grid">
        {GROUPS.map((group) => {
          const available =
            Boolean(vault) &&
            !preview &&
            (group.type === "api_key" ||
              group.type === "ssh" ||
              group.type === "environment" ||
              group.type === "secure_note" ||
              group.type === "recovery_codes" ||
              group.type === "custom" ||
              (group.type === "password" &&
                Boolean(onOpenAuthenticator)));

          return (
            <section
              className="storage-group"
              aria-labelledby={`storage-${group.type}`}
              key={group.type}
            >
              <div className="storage-group-heading">
                <group.icon
                  size={18}
                  strokeWidth={1.7}
                  aria-hidden="true"
                />

                <h2 id={`storage-${group.type}`}>
                  {group.label}
                </h2>

                <span className="storage-count">
                  {counts[group.type]}
                </span>
              </div>

              <p className="storage-description">
                {group.description}
              </p>

              {available ? (
                <button
                  type="button"
                  className="secondary-button storage-open"
                  aria-label={`Mở ${group.label}`}
                  onClick={() => { setLinkedItemId(undefined); setOpenGroup(group.type); }}
                >
                  {group.type === "password"
                    ? "Mở mật khẩu"
                    : group.type === "api_key"
                      ? "Mở API Keys"
                      : `Mở ${group.label}`}
                </button>
              ) : (
                <p className="storage-status">
                  Chưa triển khai · Giai đoạn {group.phase}
                </p>
              )}
            </section>
          );
        })}
      </div>

      <p className="storage-footer">
        Authenticator tiếp tục nằm ở tab riêng. Dữ liệu
        mới được lưu trong cùng một envelope mã hóa và
        không hiển thị secret trên danh sách.
      </p>

      <div className="storage-extra">
        <FileText size={15} aria-hidden="true" />
        {vault?.v2WriteEnabled
          ? "Ghi Schema V2 đã được kích hoạt cho bản dựng này; nâng cấp Vault được yêu cầu trước khi lưu dữ liệu mới."
          : "Ghi Schema V2 chưa được kích hoạt; dữ liệu mới chỉ có thể lưu sau khi rollout client."}
      </div>
    </>
  );
}
