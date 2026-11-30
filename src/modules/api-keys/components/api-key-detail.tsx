"use client";
import { LinkedItemsPanel } from "@/modules/smart-linking/components/linked-items-panel";

import {
  useEffect,
  useState,
} from "react";

import {
  ArrowUpRight,
  Pencil,
  Copy,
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
  ApiKeyItem,
} from "@/core/vault/schema/types";

import {
  safeWebUrl,
} from "@/modules/passwords/utils/password-display";

import {
  providerMark,
  providerSuggestion,
} from "../utils/providers";

import {
  apiKeyTitle,
  environmentLabel,
  formatTimestamp,
} from "../utils/api-key-display";

import {
  authorizationHeader,
  connectionJson,
  environmentVariable,
} from "../utils/api-key-copy";

import {
  expirationLabel,
  type ExpirationStatus,
} from "../utils/api-key-expiration";

interface Props {
  item: ApiKeyItem;
  status: ExpirationStatus;
  busy: boolean;
  canUse: () => boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onFavorite: () => void;
}

export function ApiKeyDetail({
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
  const [variableName, setVariableName] = useState(
    providerSuggestion(item.provider).envVar ?? "API_KEY",
  );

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

  const header = authorizationHeader(item);
  const baseUrl = safeWebUrl(item.baseUrl ?? "");
  const endpoint = safeWebUrl(item.endpoint ?? "");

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
        className="pw-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="api-key-detail-title"
      >
        <div className="editor-heading">
          <div className="detail-title">
            <ProviderIcon
              label={item.provider}
              mark={providerMark(item.provider)}
            />

            <div>
              <h2 id="api-key-detail-title">
                {apiKeyTitle(item)}
              </h2>

              <small>
                {item.provider} ·{" "}
                {environmentLabel(item.environment)}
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
            aria-label="Yêu thích API Key"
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

        <SecretField
          key={`apiKey-${hideToken}`}
          label="API Key"
          value={item.apiKey}
          canUse={canUse}
          multiline
        />

        <SecretField
          key={`accessToken-${hideToken}`}
          label="Access Token"
          value={item.accessToken ?? ""}
          canUse={canUse}
          multiline
        />

        <SecretField
          key={`refreshToken-${hideToken}`}
          label="Refresh Token"
          value={item.refreshToken ?? ""}
          canUse={canUse}
          multiline
        />

        <SecretField
          key={`clientSecret-${hideToken}`}
          label="Client Secret"
          value={item.clientSecret ?? ""}
          canUse={canUse}
        />

        <div className="detail-field">
          <span>Client ID</span>
          <div>
            <code>{item.clientId || "—"}</code>
            <CopyButton
              label="Client ID"
              onCopy={() => copy(item.clientId ?? "", "Client ID")}
            />
          </div>
        </div>

        <div className="detail-field">
          <span>Organization ID</span>
          <div>
            <code>{item.organizationId || "—"}</code>
            <CopyButton
              label="Organization ID"
              onCopy={() =>
                copy(item.organizationId ?? "", "Organization ID")
              }
            />
          </div>
        </div>

        <div className="detail-field">
          <span>Account ID</span>
          <div>
            <code>{item.accountId || "—"}</code>
            <CopyButton
              label="Account ID"
              onCopy={() => copy(item.accountId ?? "", "Account ID")}
            />
          </div>
        </div>

        <div className="detail-field">
          <span>Base URL</span>
          <div>
            {baseUrl ? (
              <a
                href={baseUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {item.baseUrl}
                <ArrowUpRight size={14} />
              </a>
            ) : (
              <span className="muted">
                {item.baseUrl || "—"}
              </span>
            )}
            <CopyButton
              label="Base URL"
              onCopy={() => copy(item.baseUrl ?? "", "Base URL")}
            />
          </div>
        </div>

        <div className="detail-field">
          <span>API Endpoint</span>
          <div>
            {endpoint ? (
              <a
                href={endpoint}
                target="_blank"
                rel="noopener noreferrer"
              >
                {item.endpoint}
                <ArrowUpRight size={14} />
              </a>
            ) : (
              <span className="muted">
                {item.endpoint || "—"}
              </span>
            )}
            <CopyButton
              label="API Endpoint"
              onCopy={() => copy(item.endpoint ?? "", "API Endpoint")}
            />
          </div>
        </div>

        <div className="detail-field">
          <span>Scopes</span>
          <div>
            <code>{item.scopes || "—"}</code>
            <CopyButton
              label="Scopes"
              onCopy={() => copy(item.scopes ?? "", "Scopes")}
            />
          </div>
        </div>

        <div className="detail-field">
          <span>Authorization</span>
          <div>
            <code>{item.authorizationType ?? "bearer"}</code>
            <CopyButton
              label="Authorization Header"
              onCopy={() =>
                copy(header ?? "", "Authorization Header")
              }
            />
          </div>
        </div>

        <div className="detail-field">
          <span>Ngày cấp</span>
          <div>{formatTimestamp(
            item.issuedAt ? Date.parse(item.issuedAt) : NaN,
          )}</div>
        </div>

        <div className="detail-field">
          <span>Ngày hết hạn</span>
          <div>
            {item.expirationDate || "—"}
            <span className="expiration-badge">
              {expirationLabel(status)}
            </span>
            <CopyButton
              label="Ngày hết hạn"
              onCopy={() =>
                copy(item.expirationDate ?? "", "Ngày hết hạn")
              }
            />
          </div>
        </div>

        <div className="detail-field">
          <span>Danh mục / Project</span>
          <div>
            <code>
              {[item.category, item.project]
                .filter(Boolean)
                .join(" · ") || "—"}
            </code>
          </div>
        </div>

        <div className="detail-field">
          <span>Tags</span>
          <div>
            <code>
              {item.tags.length ? item.tags.join(", ") : "—"}
            </code>
          </div>
        </div>

        <div className="detail-field">
          <span>Ghi chú</span>
          <div>
            <p className="detail-notes">
              {item.notes || "—"}
            </p>
          </div>
        </div>

        <div className="detail-field">
          <span>Ngày tạo / cập nhật</span>
          <div>
            {formatTimestamp(item.createdAt)} ·{" "}
            {formatTimestamp(item.updatedAt)}
          </div>
        </div>

        <section className="copy-tools">
          <h3>Copy tools</h3>

          <label htmlFor="ak-variable-name">
            Tên biến môi trường
          </label>
          <div className="copy-variable">
            <input
              id="ak-variable-name"
              value={variableName}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) =>
                setVariableName(event.target.value)
              }
            />

            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                void copy(
                  environmentVariable(item, variableName),
                  "Environment Variable",
                );
              }}
            >
              Copy env var
            </button>
          </div>

          <button
            type="button"
            className="secondary-button"
            disabled={!header}
            onClick={() => {
              void copy(
                header ?? "",
                "Authorization Header",
              );
            }}
          >
            Copy Authorization Header
          </button>

          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              void copy(
                connectionJson(item),
                "JSON kết nối",
              );
            }}
          >
            Copy JSON
          </button>

          {message && (
            <p className="form-help" role="status">
              {message}
            </p>
          )}
        </section>

        <p className="form-help">
          Thông tin hết hạn chỉ là dữ liệu người dùng nhập, không phải kết quả
          xác minh với nhà cung cấp. Ứng dụng không tự kiểm tra credential,
          không mở URL và không tự dọn clipboard.
        </p>
        <LinkedItemsPanel itemId={item.id} />
      </section>
    </div>
  );
}
