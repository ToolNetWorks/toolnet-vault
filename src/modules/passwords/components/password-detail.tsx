"use client";
import { LinkedItemsPanel } from "@/modules/smart-linking/components/linked-items-panel";

import {
  useEffect,
  useState,
} from "react";

import {
  Copy,
  Eye,
  EyeOff,
  Star,
  Pencil,
  Trash2,
  ExternalLink,
  X,
  Check,
} from "lucide-react";

import type {
  PasswordItem,
  TotpItem,
  RecoveryCodesItem,
} from "@/core/vault/schema/types";

import {
  generateTotp,
} from "@/modules/authenticator/totp";

import {
  formatTimestamp,
  MASKED_PASSWORD,
  safeWebUrl,
  serviceMonogram,
  serviceName,
} from "../utils/password-display";

interface Props {
  item: PasswordItem;
  totpAccount?: TotpItem;
  busy: boolean;
  canUse: () => boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onFavorite: () => void;
  onOpenAuthenticator: (id?: string) => void;
  linkedRecovery?: RecoveryCodesItem[];
  onOpenRecovery?: (id: string) => void;
}

export function PasswordDetail({
  item,
  totpAccount,
  busy,
  canUse,
  onClose,
  onEdit,
  onDelete,
  onDuplicate,
  onFavorite,
  onOpenAuthenticator,
  linkedRecovery = [],
  onOpenRecovery,
}: Props) {
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState("");
  const [sample, setSample] = useState<{
    code: string;
    step: number;
  } | null>(null);
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    function hide(): void {
      setVisible(false);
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
    if (!totpAccount) return;

    let disposed = false;
    let lastStep = -1;
    const { period } = totpAccount;

    async function update(): Promise<void> {
      if (disposed) return;

      const now = Date.now();
      const seconds = Math.floor(now / 1000);
      const step = Math.floor(seconds / period);

      setRemaining(period - (seconds % period));

      if (step === lastStep) return;
      lastStep = step;
      setSample(null);

      try {
        const result = await generateTotp(
          totpAccount as NonNullable<typeof totpAccount>,
          now,
        );

        if (
          disposed ||
          step !== lastStep ||
          Math.floor(Date.now() / 1000 / period) !== step
        ) {
          return;
        }

        setSample({ code: result.code, step });
      } catch {
        if (!disposed) setSample(null);
      }
    }

    const initial = window.setTimeout(update, 0);
    const timer = window.setInterval(update, 250);

    return () => {
      disposed = true;
      window.clearTimeout(initial);
      window.clearInterval(timer);
      setSample(null);
    };
  }, [totpAccount, totpAccount?.period]);

  async function copy(
    value: string,
    label: string,
  ): Promise<void> {
    if (!value || !canUse()) return;

    try {
      await navigator.clipboard.writeText(value);
      setMessage(`Đã sao chép ${label}`);
    } catch {
      setMessage("Không thể sao chép");
    }
  }

  async function copyTotp(): Promise<void> {
    if (!sample || !totpAccount || !canUse()) return;

    const step = Math.floor(
      Date.now() / 1000 / totpAccount.period,
    );

    if (step !== sample.step) {
      setMessage("Đang đổi mã OTP");
      return;
    }

    await copy(sample.code, "mã OTP");
  }

  const website = safeWebUrl(item.websiteUrl);
  const half = totpAccount?.digits === 8 ? 4 : 3;
  const formattedCode = sample
    ? `${sample.code.slice(0, half)} ${sample.code.slice(half)}`
    : "—";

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
        aria-labelledby="password-detail-title"
      >
        <div className="editor-heading">
          <div className="detail-title">
            <span
              className="service-monogram"
              aria-hidden="true"
            >
              {serviceMonogram(item)}
            </span>

            <div>
              <h2 id="password-detail-title">
                {serviceName(item)}
              </h2>

              <small>{item.title}</small>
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
            aria-label="Yêu thích mật khẩu"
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

        <div className="detail-field">
          <span>Website</span>
          <div>
            {website ? (
              <a
                href={website}
                target="_blank"
                rel="noopener noreferrer"
              >
                {item.websiteUrl}
                <ExternalLink size={14} />
              </a>
            ) : (
              <span className="muted">
                {item.websiteUrl || "—"}
              </span>
            )}
          </div>
        </div>

        <div className="detail-field">
          <span>Username</span>
          <div>
            <code>{item.username || "—"}</code>

            <button
              type="button"
              className="icon-button"
              aria-label="Sao chép Username"
              disabled={!item.username}
              onClick={() => {
                void copy(item.username, "Username");
              }}
            >
              <Copy size={15} />
            </button>
          </div>
        </div>

        <div className="detail-field">
          <span>Email</span>
          <div>
            <code>{item.email || "—"}</code>

            <button
              type="button"
              className="icon-button"
              aria-label="Sao chép Email"
              disabled={!item.email}
              onClick={() => {
                void copy(item.email, "Email");
              }}
            >
              <Copy size={15} />
            </button>
          </div>
        </div>

        <div className="detail-field">
          <span>Mật khẩu</span>
          <div className="detail-secret">
            <code aria-live="polite">
              {visible ? item.password : MASKED_PASSWORD}
            </code>

            <button
              type="button"
              className="icon-button"
              aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              onClick={() => { if (canUse()) setVisible(!visible); }}
            >
              {visible
                ? <EyeOff size={16} />
                : <Eye size={16} />}
            </button>

            <button
              type="button"
              className="icon-button"
              aria-label="Sao chép mật khẩu"
              onClick={() => {
                void copy(item.password, "mật khẩu");
              }}
            >
              <Copy size={16} />
            </button>
          </div>
        </div>

        {totpAccount && (
          <div className="detail-field linked-totp">
            <span>Mã 2FA liên kết</span>

            <div>
              <strong>{formattedCode}</strong>
              <small>{remaining}s</small>

              <button
                type="button"
                className="icon-button"
                aria-label="Sao chép mã OTP"
                disabled={!sample}
                onClick={() => {
                  void copyTotp();
                }}
              >
                {message === "Đã sao chép mã OTP"
                  ? <Check size={16} />
                  : <Copy size={16} />}
              </button>

              <button
                type="button"
                className="secondary-button"
                onClick={() => onOpenAuthenticator(item.totpId)}
              >
                Mở Authenticator
              </button>
            </div>
          </div>
        )}

        {item.totpId && !totpAccount && (
          <p className="form-help" role="status">
            Liên kết 2FA không còn tồn tại. Mật khẩu vẫn được giữ nguyên.
          </p>
        )}

        {onOpenRecovery && linkedRecovery.map((recovery) => (
          <div className="detail-field" key={recovery.id}>
            <span>Recovery Codes liên kết</span>
            <div><button type="button" className="secondary-button" onClick={() => {
              if (canUse()) onOpenRecovery(recovery.id);
            }}>Mở Recovery Codes: {recovery.title}</button></div>
          </div>
        ))}

        <div className="detail-field">
          <span>Danh mục</span>
          <div><code>{item.category || "—"}</code></div>
        </div>

        <div className="detail-field">
          <span>Project</span>
          <div><code>{item.project || "—"}</code></div>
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
          <span>Ngày tạo</span>
          <div>{formatTimestamp(item.createdAt)}</div>
        </div>

        <div className="detail-field">
          <span>Cập nhật</span>
          <div>{formatTimestamp(item.updatedAt)}</div>
        </div>

        {message && (
          <p className="form-help" role="status">{message}</p>
        )}

        <p className="form-help">
          Mật khẩu luôn bị che khi mở chi tiết. Ứng dụng không tự dọn
          clipboard; hãy cẩn thận sau khi sao chép.
        </p>
        <LinkedItemsPanel itemId={item.id} />
      </section>
    </div>
  );
}
