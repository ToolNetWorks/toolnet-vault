"use client";
import { LinkedItemsPanel } from "@/modules/smart-linking/components/linked-items-panel";

import {
  useEffect,
  useState,
} from "react";

import {
  Copy,
  Pencil,
  GitCompareArrows,
  Star,
  Trash2,
  X,
} from "lucide-react";

import {
  CopyButton,
} from "@/components/vault/copy-button";

import type {
  EnvironmentItem,
} from "@/core/vault/schema/types";

import {
  EnvironmentCompare,
} from "./environment-compare";

import {
  EnvironmentExport,
} from "./environment-export";

import {
  RawEditor,
} from "./raw-editor";

import {
  VariablesEditor,
} from "./variables-editor";

import {
  environmentLabel,
  environmentTitle,
  formatTimestamp,
} from "../utils/env-display";

import {
  parseEnv,
  serializeEnv,
  type ParsedEnv,
} from "../utils/env-parser";

import {
  validateEnv,
} from "../utils/env-validation";

interface Props {
  item: EnvironmentItem;
  items: EnvironmentItem[];
  busy: boolean;
  canUse: () => boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onFavorite: () => void;
  onSave: (rawContent: string) => Promise<boolean>;
}

export function EnvironmentDetail({
  item,
  items,
  busy,
  canUse,
  onClose,
  onEdit,
  onDelete,
  onDuplicate,
  onFavorite,
  onSave,
}: Props) {
  const [draft, setDraft] = useState<ParsedEnv>(() =>
    parseEnv(item.rawContent),
  );
  const [dirty, setDirty] = useState(false);
  const [hideToken, setHideToken] = useState(0);
  const [rawEditorOpen, setRawEditorOpen] =
    useState(false);
  const [rawDraft, setRawDraft] = useState("");
  const [message, setMessage] = useState("");
  const [compareOpen, setCompareOpen] = useState(false);

  useEffect(() => {
    function hide(): void {
      setHideToken((token) => token + 1);
      setRawEditorOpen(false);
      setRawDraft("");
      setMessage("");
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

  const validation = validateEnv(draft);

  function changeDraft(next: ParsedEnv): void {
    setDraft(next);
    setDirty(true);
  }

  function close(): void {
    if (
      dirty &&
      !window.confirm(
        "Có thay đổi chưa lưu. Bạn có chắc muốn đóng?",
      )
    ) {
      return;
    }
    onClose();
  }

  function openRawEditor(): void {
    if (!canUse()) return;
    setRawDraft(serializeEnv(draft));
    setRawEditorOpen(true);
  }

  function applyRaw(): void {
    changeDraft(parseEnv(rawDraft));
    setRawEditorOpen(false);
    setRawDraft("");
  }

  async function save(): Promise<void> {
    if (busy || !canUse()) return;

    if (validation.errors > 0) {
      setMessage(
        "ENV còn lỗi; hãy sửa trước khi lưu.",
      );
      return;
    }

    const rawContent = serializeEnv(draft);
    setMessage("");
    const ok = await onSave(rawContent);
    if (ok) {
      setDirty(false);
      setMessage("Đã lưu nội dung ENV vào Vault.");
    } else {
      setMessage(
        "Không thể lưu ENV. Vault có thể đã thay đổi.",
      );
    }
  }

  function cancelDraft(): void {
    setDraft(parseEnv(item.rawContent));
    setRawEditorOpen(false);
    setRawDraft("");
    setDirty(false);
    setMessage("Đã hủy thay đổi chưa lưu.");
  }

  return (
    <div
      className="pw-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          close();
        }
      }}
    >
      <section
        className="pw-sheet env-detail"
        role="dialog"
        aria-modal="true"
        aria-labelledby="environment-detail-title"
      >
        <div className="editor-heading">
          <div>
            <h2 id="environment-detail-title">
              {environmentTitle(item)}
            </h2>
            <small>
              {item.projectName}
              {item.serviceName
                ? ` · ${item.serviceName}`
                : ""}
            </small>
          </div>

          <button
            type="button"
            className="icon-button"
            aria-label="Đóng chi tiết"
            onClick={close}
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
            disabled={busy || items.length < 2}
            onClick={() => setCompareOpen(true)}
          >
            <GitCompareArrows size={16} />
            So sánh
          </button>

          <button
            type="button"
            className="secondary-button"
            aria-label="Yêu thích ENV"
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

        <section className="env-meta">
          <div className="detail-field">
            <span>Project / Service</span>
            <div>
              <code>
                {item.projectName}
                {item.serviceName
                  ? ` · ${item.serviceName}`
                  : ""}
              </code>
            </div>
          </div>

          <div className="detail-field">
            <span>Environment / Filename</span>
            <div>
              <code>
                {environmentLabel(item.environment)} ·{" "}
                {item.filename}
              </code>
              <CopyButton
                label="Filename"
                compact
                onCopy={async () => {
                  if (!canUse()) return false;
                  try {
                    await navigator.clipboard.writeText(
                      item.filename,
                    );
                  } catch {
                    return false;
                  }
                  return canUse();
                }}
              />
            </div>
          </div>

          <div className="detail-field">
            <span>Đường dẫn tương đối</span>
            <div>
              <code>{item.relativePath || "—"}</code>
            </div>
          </div>

          <div className="detail-field">
            <span>Số biến / dung lượng</span>
            <div>
              <code>
                {draft.variables.length} biến ·{" "}
                {new TextEncoder().encode(
                  serializeEnv(draft),
                ).byteLength}{" "}
                bytes
              </code>
            </div>
          </div>

          <div className="detail-field">
            <span>Validation</span>
            <div>
              <code>
                {validation.errors} lỗi ·{" "}
                {validation.warnings} cảnh báo
              </code>
            </div>
          </div>

          <div className="detail-field">
            <span>Ngày tạo / cập nhật</span>
            <div>
              {formatTimestamp(item.createdAt)} ·{" "}
              {formatTimestamp(item.updatedAt)}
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
        </section>

        <div className="env-editor-switch">
          <button
            type="button"
            className={
              rawEditorOpen
                ? "secondary-button"
                : "primary-button"
            }
            disabled={busy}
            onClick={() => {
              if (rawEditorOpen) {
                setRawEditorOpen(false);
                setRawDraft("");
              }
            }}
          >
            Variables Editor
          </button>

          <button
            type="button"
            className={
              rawEditorOpen
                ? "primary-button"
                : "secondary-button"
            }
            disabled={busy}
            onClick={openRawEditor}
          >
            Raw Editor
          </button>
        </div>

        {rawEditorOpen ? (
          <RawEditor
            value={rawDraft}
            busy={busy}
            onChange={setRawDraft}
            onApply={applyRaw}
            onCancel={() => {
              setRawEditorOpen(false);
              setRawDraft("");
            }}
          />
        ) : (
          <VariablesEditor
            key={`variables-${hideToken}`}
            parsed={draft}
            busy={busy}
            canUse={canUse}
            onChange={changeDraft}
          />
        )}

        <div className="form-actions env-save-actions">
          <button
            type="button"
            className="secondary-button"
            disabled={busy}
            onClick={cancelDraft}
          >
            Hủy thay đổi
          </button>

          <button
            type="button"
            className="primary-button"
            disabled={busy || !dirty || rawEditorOpen}
            onClick={() => {
              void save();
            }}
          >
            Lưu ENV
          </button>
        </div>

        <EnvironmentExport
          parsed={draft}
          filename={item.filename}
          busy={busy}
          canUse={canUse}
        />

        {message && (
          <p className="form-help" role="status">
            {message}
          </p>
        )}

        <p className="form-help">
          Nội dung ENV chỉ là dữ liệu văn bản. Ứng dụng không
          thực thi, source, eval hay nội suy biến, không tự
          đồng bộ tới dịch vụ bên ngoài và không xóa clipboard
          tự động.
        </p>

        {compareOpen && (
          <EnvironmentCompare
            items={items}
            currentId={item.id}
            busy={busy}
            canUse={canUse}
            onClose={() => setCompareOpen(false)}
          />
        )}
        <LinkedItemsPanel itemId={item.id} />
      </section>
    </div>
  );
}
