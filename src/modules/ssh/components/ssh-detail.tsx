"use client";
import { LinkedItemsPanel } from "@/modules/smart-linking/components/linked-items-panel";

import {
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  ArrowUpRight,
  Copy,
  Download,
  Pencil,
  Star,
  Trash2,
  X,
} from "lucide-react";

import {
  CopyButton,
} from "@/components/vault/copy-button";

import {
  ProviderIcon,
} from "@/components/vault/provider-icon";

import {
  SecretField,
} from "@/components/vault/secret-field";

import type {
  SshItem,
} from "@/core/vault/schema/types";

import {
  safeWebUrl,
} from "@/modules/passwords/utils/password-display";

import {
  trySshCommand,
} from "../utils/ssh-command";

import {
  isValidAlias,
  sshConfigFilename,
  trySshConfig,
} from "../utils/ssh-config";

import {
  formatCost,
  normalizedMonthly,
} from "../utils/ssh-cost";

import {
  authMethodLabel,
  billingCycleLabel,
  formatTimestamp,
  sshTitle,
} from "../utils/ssh-display";

import {
  detectKeyFormat,
  isPrivateKeyFormat,
  isPublicKeyFormat,
  keyFormatLabel,
  sshPublicFingerprint,
} from "../utils/ssh-key-validation";

import {
  providerMark,
} from "../utils/ssh-providers";

import {
  renewalLabel,
  type RenewalStatus,
} from "../utils/ssh-renewal";

interface DetailFieldProps {
  label: string;
  value: string;
  onCopy?: () => Promise<boolean>;
  children?: ReactNode;
}

function DetailField({
  label,
  value,
  onCopy,
  children,
}: DetailFieldProps) {
  return (
    <div className="detail-field">
      <span>{label}</span>
      <div>
        {children ?? <code>{value || "—"}</code>}
        {onCopy && (
          <CopyButton label={label} onCopy={onCopy} />
        )}
      </div>
    </div>
  );
}

interface Props {
  item: SshItem;
  status: RenewalStatus;
  busy: boolean;
  canUse: () => boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onFavorite: () => void;
}

function aliasSuggestion(item: SshItem): string {
  const base = (item.serverName || item.title || "toolnet-server")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return isValidAlias(base) ? base : "toolnet-server";
}

export function SshDetail({
  item,
  status,
  busy,
  canUse,
  onClose,
  onEdit,
  onDelete,
  onDuplicate,
  onFavorite,
}: Props) {
  const [hideToken, setHideToken] = useState(0);
  const [message, setMessage] = useState("");
  const [alias, setAlias] = useState(() =>
    aliasSuggestion(item),
  );
  const [identityFile, setIdentityFile] = useState(
    () => `~/.ssh/${aliasSuggestion(item)}`,
  );
  const [aliveText, setAliveText] = useState("");
  const [timeoutText, setTimeoutText] = useState("");
  const [fingerprint, setFingerprint] = useState("");

  useEffect(() => {
    function hide(): void {
      setHideToken((token) => token + 1);
    }

    document.addEventListener(
      "visibilitychange",
      hide,
    );
    window.addEventListener("pagehide", hide);

    return () => {
      hide();
      document.removeEventListener(
        "visibilitychange",
        hide,
      );
      window.removeEventListener("pagehide", hide);
    };
  }, [item.id]);

  useEffect(() => {
    let active = true;
    if (!item.publicKey) return;

    void sshPublicFingerprint(item.publicKey).then(
      (result) => {
        if (active) setFingerprint(result ?? "");
      },
    );

    return () => {
      active = false;
    };
  }, [item.publicKey]);

  async function copy(
    value: string,
    label: string,
  ): Promise<boolean> {
    if (!value || !canUse()) return false;

    try {
      await navigator.clipboard.writeText(value);
      setMessage(`Đã sao chép ${label}`);
      return true;
    } catch {
      setMessage("Không thể sao chép");
      return false;
    }
  }

  const alive = aliveText.trim()
    ? Number(aliveText)
    : undefined;
  const timeout = timeoutText.trim()
    ? Number(timeoutText)
    : undefined;

  const commandInput = {
    host: item.host,
    port: item.port,
    username: item.username,
    identityFile: identityFile || undefined,
  };
  const command = trySshCommand(commandInput);
  const config = trySshConfig({
    ...commandInput,
    alias,
    serverAliveInterval: alive,
    connectTimeout: timeout,
  });

  const dashboard = safeWebUrl(
    item.dashboardUrl ?? "",
  );
  const keyFormat = detectKeyFormat(
    item.privateKey || item.publicKey || "",
  );
  const monthlyCost = normalizedMonthly(item);

  function downloadConfig(): void {
    if (!config || !canUse()) return;

    const blob = new Blob([config], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = sshConfigFilename(alias);
    anchor.click();
    window.setTimeout(
      () => URL.revokeObjectURL(url),
      1000,
    );
    setMessage("Đã tải SSH Config");
  }

  return (
    <div
      className="pw-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        className="pw-sheet ssh-detail"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ssh-detail-title"
      >
        <div className="editor-heading">
          <div className="detail-title">
            <ProviderIcon
              label={item.provider || item.operatingSystem || "Server"}
              mark={providerMark(
                item.provider ||
                  item.operatingSystem ||
                  "Server",
              )}
            />

            <div>
              <h2 id="ssh-detail-title">
                {sshTitle(item)}
              </h2>

              <small>
                {item.provider || "Không rõ provider"}
                {item.region ? ` · ${item.region}` : ""}
              </small>
            </div>
          </div>

          <button
            type="button"
            className="icon-button"
            aria-label="Đóng chi tiết"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        <div className="detail-actions">
          <button
            type="button"
            className="secondary-button"
            disabled={busy}
            onClick={onEdit}
          >
            <Pencil size={16} />
            Chỉnh sửa
          </button>

          <button
            type="button"
            className="secondary-button"
            disabled={busy}
            onClick={onDuplicate}
          >
            <Copy size={16} />
            Nhân bản
          </button>

          <button
            type="button"
            className="secondary-button"
            aria-label="Yêu thích VPS"
            aria-pressed={item.favorite}
            disabled={busy}
            onClick={onFavorite}
          >
            <Star
              size={16}
              fill={item.favorite ? "currentColor" : "none"}
            />
          </button>

          <button
            type="button"
            className="danger-button"
            disabled={busy}
            onClick={onDelete}
          >
            <Trash2 size={16} />
            Xóa
          </button>
        </div>

        <section className="ssh-detail-section">
          <h3>Server Information</h3>

          <DetailField
            label="Tên VPS"
            value={item.serverName}
            onCopy={() =>
              copy(item.serverName, "Tên VPS")
            }
          />
          <DetailField
            label="Host / IP"
            value={item.host}
            onCopy={() => copy(item.host, "Host")}
          />
          <DetailField
            label="Hostname"
            value={item.hostname ?? ""}
            onCopy={() =>
              copy(item.hostname ?? "", "Hostname")
            }
          />
          <DetailField
            label="IPv4"
            value={item.ipv4 ?? ""}
            onCopy={() => copy(item.ipv4 ?? "", "IPv4")}
          />
          <DetailField
            label="IPv6"
            value={item.ipv6 ?? ""}
            onCopy={() => copy(item.ipv6 ?? "", "IPv6")}
          />
          <DetailField
            label="SSH Port"
            value={String(item.port)}
            onCopy={() =>
              copy(String(item.port), "SSH Port")
            }
          />
          <DetailField
            label="Provider"
            value={item.provider}
            onCopy={() =>
              copy(item.provider, "Provider")
            }
          />
          <DetailField
            label="Region"
            value={item.region ?? ""}
            onCopy={() =>
              copy(item.region ?? "", "Region")
            }
          />
          <DetailField
            label="Datacenter"
            value={item.datacenter ?? ""}
            onCopy={() =>
              copy(item.datacenter ?? "", "Datacenter")
            }
          />
          <DetailField
            label="Operating System"
            value={
              [item.operatingSystem, item.osVersion]
                .filter(Boolean)
                .join(" ") || ""
            }
            onCopy={() =>
              copy(
                [item.operatingSystem, item.osVersion]
                  .filter(Boolean)
                  .join(" "),
                "Operating System",
              )
            }
          />
          <DetailField
            label="Server ID"
            value={item.serverId ?? ""}
            onCopy={() =>
              copy(item.serverId ?? "", "Server ID")
            }
          />
          <DetailField
            label="Dashboard URL"
            value={item.dashboardUrl ?? ""}
            onCopy={() =>
              copy(
                item.dashboardUrl ?? "",
                "Dashboard URL",
              )
            }
          >
            {dashboard ? (
              <a
                href={dashboard}
                target="_blank"
                rel="noopener noreferrer"
              >
                {item.dashboardUrl}
                <ArrowUpRight size={14} />
              </a>
            ) : (
              <code>{item.dashboardUrl || "—"}</code>
            )}
          </DetailField>
          <DetailField
            label="Server Status"
            value={item.serverStatus ?? ""}
            onCopy={() =>
              copy(
                item.serverStatus ?? "",
                "Server Status",
              )
            }
          />
        </section>

        <section className="ssh-detail-section">
          <h3>SSH Connection</h3>

          <DetailField
            label="Username"
            value={item.username}
            onCopy={() =>
              copy(item.username, "Username")
            }
          />
          <DetailField
            label="Authentication"
            value={authMethodLabel(item.authMethod)}
          />
          <DetailField
            label="Known Host Fingerprint"
            value={item.knownHostFingerprint ?? ""}
            onCopy={() =>
              copy(
                item.knownHostFingerprint ?? "",
                "Known Host Fingerprint",
              )
            }
          />
        </section>

        <section className="ssh-detail-section">
          <h3>SSH Keys</h3>

          <SecretField
            key={`ssh-password-${hideToken}`}
            label="Password"
            value={item.password}
            canUse={canUse}
          />
          <SecretField
            key={`ssh-private-key-${hideToken}`}
            label="SSH Private Key"
            value={item.privateKey}
            canUse={canUse}
            multiline
          />
          <SecretField
            key={`ssh-passphrase-${hideToken}`}
            label="Passphrase"
            value={item.passphrase}
            canUse={canUse}
          />

          <DetailField
            label="Public Key"
            value={item.publicKey || ""}
            onCopy={() =>
              copy(item.publicKey || "", "Public Key")
            }
          >
            {item.publicKey ? (
              <pre className="secret-multiline">
                {item.publicKey}
              </pre>
            ) : (
              <code>—</code>
            )}
          </DetailField>

          <DetailField
            label="Key Label"
            value={item.keyLabel ?? ""}
            onCopy={() =>
              copy(item.keyLabel ?? "", "Key Label")
            }
          />
          <DetailField
            label="Định dạng khóa"
            value={
              item.privateKey || item.publicKey
                ? keyFormatLabel(keyFormat)
                : ""
            }
          />
          {(fingerprint ||
            item.knownHostFingerprint) && (
            <DetailField
              label="SHA-256 Fingerprint"
              value={
                fingerprint ||
                item.knownHostFingerprint ||
                ""
              }
              onCopy={() =>
                copy(
                  fingerprint ||
                    item.knownHostFingerprint ||
                    "",
                  "SHA-256 Fingerprint",
                )
              }
            />
          )}

          {(isPrivateKeyFormat(keyFormat) ||
            isPublicKeyFormat(keyFormat)) && (
            <p className="form-help">
              Định dạng được nhận diện cục bộ. Ứng dụng
              không giải mã khóa được mã hóa và không gửi
              khóa đi nơi khác.
            </p>
          )}
        </section>

        <section className="ssh-detail-section">
          <h3>Resources</h3>

          <DetailField
            label="CPU / vCPU"
            value={item.cpu ?? ""}
            onCopy={() => copy(item.cpu ?? "", "CPU")}
          />
          <DetailField
            label="RAM"
            value={item.ram ?? ""}
            onCopy={() => copy(item.ram ?? "", "RAM")}
          />
          <DetailField
            label="SSD / NVMe"
            value={item.storage ?? ""}
            onCopy={() =>
              copy(item.storage ?? "", "Storage")
            }
          />
          <DetailField
            label="Bandwidth"
            value={item.bandwidth ?? ""}
            onCopy={() =>
              copy(item.bandwidth ?? "", "Bandwidth")
            }
          />
          <DetailField
            label="Traffic Limit"
            value={item.trafficLimit ?? ""}
            onCopy={() =>
              copy(
                item.trafficLimit ?? "",
                "Traffic Limit",
              )
            }
          />
          <DetailField
            label="Architecture"
            value={item.architecture ?? ""}
            onCopy={() =>
              copy(
                item.architecture ?? "",
                "Architecture",
              )
            }
          />
          <DetailField
            label="Instance Type"
            value={item.instanceType ?? ""}
            onCopy={() =>
              copy(
                item.instanceType ?? "",
                "Instance Type",
              )
            }
          />
        </section>

        <section className="ssh-detail-section">
          <h3>Billing & Renewal</h3>

          <DetailField
            label="Ngày đăng ký"
            value={item.registeredAt ?? ""}
            onCopy={() =>
              copy(
                item.registeredAt ?? "",
                "Ngày đăng ký",
              )
            }
          />
          <DetailField
            label="Ngày hết hạn"
            value={item.expiresAt ?? ""}
            onCopy={() =>
              copy(item.expiresAt ?? "", "Ngày hết hạn")
            }
          />
          <DetailField
            label="Ngày gia hạn tiếp theo"
            value={item.nextRenewalAt ?? ""}
            onCopy={() =>
              copy(
                item.nextRenewalAt ?? "",
                "Ngày gia hạn tiếp theo",
              )
            }
          >
            <>
              <code>
                {item.nextRenewalAt ||
                  item.expiresAt ||
                  "—"}
              </code>
              <span className="expiration-badge">
                {renewalLabel(status)}
              </span>
            </>
          </DetailField>
          <DetailField
            label="Giá thuê"
            value={
              monthlyCost
                ? formatCost(
                    monthlyCost.amount,
                    monthlyCost.currency,
                  )
                : item.price === undefined
                  ? ""
                  : `${item.price} ${item.currency ?? ""}`
            }
          />
          <DetailField
            label="Chu kỳ thanh toán"
            value={billingCycleLabel(item.billingCycle)}
          />
          <DetailField
            label="Auto-renew"
            value={
              item.autoRenew === undefined
                ? ""
                : item.autoRenew
                  ? "Bật"
                  : "Tắt"
            }
          />
          <DetailField
            label="Billing Notes"
            value={item.billingNotes ?? ""}
            onCopy={() =>
              copy(
                item.billingNotes ?? "",
                "Billing Notes",
              )
            }
          />
          <p className="form-help">
            Gia hạn chỉ được tính từ ngày do người dùng
            nhập. Ứng dụng không kết luận VPS offline hay
            đã bị xóa.
          </p>
        </section>

        <section className="ssh-detail-section">
          <h3>Project & Notes</h3>

          <DetailField
            label="Project"
            value={item.project}
            onCopy={() =>
              copy(item.project, "Project")
            }
          />
          <DetailField
            label="Category"
            value={item.category}
            onCopy={() =>
              copy(item.category, "Category")
            }
          />
          <DetailField
            label="Tags"
            value={item.tags.join(", ")}
            onCopy={() =>
              copy(item.tags.join(", "), "Tags")
            }
          />
          <DetailField
            label="Secure Notes"
            value={item.notes}
            onCopy={() =>
              copy(item.notes, "Secure Notes")
            }
          />
          <DetailField
            label="Ngày tạo / cập nhật"
            value=""
          >
            <>
              {formatTimestamp(item.createdAt)} ·{" "}
              {formatTimestamp(item.updatedAt)}
            </>
          </DetailField>
        </section>

        <section className="copy-tools ssh-tools">
          <h3>SSH Connection Tools</h3>

          <label htmlFor="ssh-config-alias">
            Host Alias
          </label>
          <input
            id="ssh-config-alias"
            value={alias}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) =>
              setAlias(event.target.value)
            }
          />

          <label htmlFor="ssh-config-identity">
            IdentityFile path
          </label>
          <input
            id="ssh-config-identity"
            value={identityFile}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) =>
              setIdentityFile(event.target.value)
            }
          />

          <div className="ssh-form-grid">
            <div>
              <label htmlFor="ssh-config-alive">
                ServerAliveInterval
              </label>
              <input
                id="ssh-config-alive"
                type="text"
                inputMode="numeric"
                value={aliveText}
                onChange={(event) =>
                  setAliveText(event.target.value)
                }
              />
            </div>

            <div>
              <label htmlFor="ssh-config-timeout">
                ConnectTimeout
              </label>
              <input
                id="ssh-config-timeout"
                type="text"
                inputMode="numeric"
                value={timeoutText}
                onChange={(event) =>
                  setTimeoutText(event.target.value)
                }
              />
            </div>
          </div>

          <DetailField
            label="SSH Command"
            value={command ?? ""}
            onCopy={() =>
              copy(command ?? "", "SSH Command")
            }
          >
            <code>{command ?? "—"}</code>
          </DetailField>

          <DetailField
            label="SSH Config"
            value={config ?? ""}
            onCopy={() =>
              copy(config ?? "", "SSH Config")
            }
          >
            <pre className="secret-multiline">
              {config ?? "—"}
            </pre>
          </DetailField>

          <button
            type="button"
            className="secondary-button"
            disabled={!config || busy}
            onClick={downloadConfig}
          >
            <Download size={16} />
            Tải SSH Config
          </button>

          {message && (
            <p className="form-help" role="status">
              {message}
            </p>
          )}

          <p className="form-help">
            Lệnh và cấu hình chỉ được tạo để sao chép. Ứng
            dụng không thực thi SSH, không truyền mật khẩu
            tự động, không thay đổi kiểm tra host và không
            ghi password hay private key vào file cấu hình.
          </p>
        </section>

        <p className="form-help">
          Thông tin máy chủ do người dùng khai báo; không có
          xác minh kết nối tự động và clipboard không được
          dọn tự động.
        </p>
        <LinkedItemsPanel itemId={item.id} />
      </section>
    </div>
  );
}
