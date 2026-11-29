"use client";

import {
  useState,
} from "react";

import {
  Box,
  Braces,
  Code2,
  FileText,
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

import type {
  VaultDataV2,
  VaultItemType,
} from "@/core/vault/data";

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
  data: VaultDataV2;
  vault?: VaultController;
  preview?: boolean;
  onOpenAuthenticator?: () => void;
}

export function StorageWorkspace({
  data,
  vault,
  preview = false,
  onOpenAuthenticator,
}: Props) {
  const [openGroup, setOpenGroup] =
    useState<VaultItemType | null>(null);
  const [linkedItemId, setLinkedItemId] = useState<string | undefined>();
  const openLinked = (type: VaultItemType, id: string) => {
    if (!vault?.canUse()) return;
    setLinkedItemId(id);
    setOpenGroup(type);
  };
  const back = () => { setOpenGroup(null); setLinkedItemId(undefined); };

  const counts = countByType(data);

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
        onBack={() => setOpenGroup(null)}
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
        onBack={() => setOpenGroup(null)}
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
        onBack={() => setOpenGroup(null)}
      />
    );
  }

  if (openGroup === "secure_note" && vault) {
    return <SecureNoteList vault={vault} onBack={back} />;
  }

  if (openGroup === "recovery_codes" && vault) {
    return <RecoveryList vault={vault} onBack={back} initialId={linkedItemId}
      onOpenPassword={(id) => openLinked("password", id)}
      onOpenAuthenticator={onOpenAuthenticator ?? (() => {})} />;
  }

  if (openGroup === "custom" && vault) {
    return <CustomItemList vault={vault} onBack={back} />;
  }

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
