"use client";

import {
  useEffect,
  useState,
} from "react";

import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Trash2,
  X,
  MoreHorizontal,
} from "lucide-react";

import {
  CopyButton,
} from "@/components/vault/copy-button";

import type {
  ParsedEnv,
} from "../utils/env-parser";

import {
  addComment,
  addVariable,
  duplicateVariable,
  moveVariable,
  removeVariable,
  serializeEnv,
  setVariableKey,
  setVariableValue,
} from "../utils/env-parser";

import {
  assignmentText,
} from "../utils/env-export";

import {
  validateEnv,
} from "../utils/env-validation";
import { useItemLinks } from "@/components/vault/link-context";
import { copyCredential } from "@/components/vault/copy-credential";

interface Props {
  parsed: ParsedEnv;
  busy: boolean;
  canUse: () => boolean;
  onChange: (parsed: ParsedEnv) => void;
  onDraftChange?: (pending: boolean) => void;
}

export function VariablesEditor({
  parsed,
  busy,
  canUse,
  onChange,
  onDraftChange,
}: Props) {
  const [revealed, setRevealed] = useState<
    Set<number>
  >(new Set());
  const [editing, setEditing] = useState<
    number | null
  >(null);
  const [editKey, setEditKey] = useState("");
  const [editValue, setEditValue] = useState("");
  const [newKey, setNewKey] = useState("");
  const [newValue, setNewValue] = useState("");
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState("");
  const context = useItemLinks();
  const pending = Boolean(newKey || newValue || comment || editing !== null);
  useEffect(() => { onDraftChange?.(pending); }, [pending, onDraftChange]);

  const validation = validateEnv(parsed);
  const unsupported = parsed.lines.filter(
    (line) => line.kind === "unsupported",
  ).length;

  async function copy(
    value: string,
    label: string,
  ): Promise<boolean> {
    if (!canUse()) return false;
    const ok = await copyCredential(value, canUse, context?.vault.getSessionGeneration);
    if (canUse()) setMessage(ok ? `Đã sao chép ${label}` : "Không thể sao chép");
    return ok;
  }

  function toggleReveal(occurrence: number): void {
    if (!canUse()) return;
    setRevealed((current) => {
      const next = new Set(current);
      if (next.has(occurrence)) {
        next.delete(occurrence);
      } else {
        next.add(occurrence);
      }
      return next;
    });
  }

  function beginEdit(occurrence: number): void {
    if (!canUse()) return;
    const variable = parsed.variables.find(
      (entry) => entry.occurrence === occurrence,
    );
    if (!variable || variable.multiline) return;
    setEditing(occurrence);
    setEditKey(variable.key);
    setEditValue(variable.value);
  }

  function commitEdit(occurrence: number): void {
    if (!canUse()) return;
    let next = setVariableKey(
      parsed,
      occurrence,
      editKey,
    );
    if (next === parsed) {
      setMessage(
        "Tên biến không hợp lệ; giữ nguyên bản gốc.",
      );
      return;
    }
    next = setVariableValue(
      next,
      occurrence,
      editValue,
    );
    onChange(next);
    setEditing(null);
  }

  function add(): void {
    if (!canUse() || !newKey.trim()) return;
    const next = addVariable(
      parsed,
      newKey.trim(),
      newValue,
    );
    if (next === parsed) {
      setMessage(
        "Tên biến không hợp lệ; giữ nguyên bản gốc.",
      );
      return;
    }
    onChange(next);
    setNewKey("");
    setNewValue("");
  }

  function addNote(): void {
    if (!canUse() || !comment.trim()) return;
    onChange(addComment(parsed, comment.trim()));
    setComment("");
  }

  return (
    <section className="env-variables">
      <div className="env-variables-summary">
        <span>
          {parsed.variables.length} biến ·{" "}
          {validation.errors} lỗi ·{" "}
          {validation.warnings} cảnh báo
        </span>
        <span>
          {parsed.hasBom ? "UTF-8 BOM" : "UTF-8"} ·{" "}
          {unsupported} đoạn chưa phân tích được
        </span>
      </div>

      {validation.issues.length > 0 && (
        <ul className="env-issues">
          {validation.issues.map((issue, index) => (
            <li
              className={
                issue.severity === "error"
                  ? "env-issue-error"
                  : "env-issue-warning"
              }
              key={`${issue.code}-${index}`}
            >
              {issue.severity === "error"
                ? "Lỗi"
                : "Cảnh báo"}
              : {issue.message}
            </li>
          ))}
        </ul>
      )}

      <div className="env-variable-head">
        <span>KEY</span>
        <span>VALUE</span>
      </div>

      {parsed.variables.map((variable) => (
        <div
          className="env-variable-row"
          key={variable.occurrence}
        >
          <div className="env-variable-key">
            {editing === variable.occurrence ? (
              <input
                aria-label="Sửa KEY"
                value={editKey}
                disabled={busy}
                onChange={(event) =>
                  setEditKey(event.target.value)
                }
              />
            ) : (
              <code>{variable.key}</code>
            )}
            <CopyButton
              label={`KEY ${variable.key}`}
              compact
              onCopy={() =>
                copy(variable.key, `KEY ${variable.key}`)
              }
            />
          </div>

          <div className="env-variable-value">
            {editing === variable.occurrence ? (
              <input
                aria-label="Sửa VALUE"
                type={revealed.has(variable.occurrence) ? "text" : "password"}
                value={editValue}
                disabled={busy}
                autoComplete="off"
                onChange={(event) =>
                  setEditValue(event.target.value)
                }
              />
            ) : (
              <code>
                {revealed.has(variable.occurrence)
                  ? variable.value
                  : "••••••••"}
              </code>
            )}
            {!variable.multiline && (
              <button
                type="button"
                className="icon-button"
                aria-label={
                  revealed.has(variable.occurrence)
                    ? `Ẩn ${variable.key}`
                    : `Hiện ${variable.key}`
                }
                disabled={busy}
                onClick={() =>
                  toggleReveal(variable.occurrence)
                }
              >
                {revealed.has(variable.occurrence)
                  ? <EyeOff size={14} />
                  : <Eye size={14} />}
              </button>
            )}
            <CopyButton
              label={`VALUE ${variable.key}`}
              compact
              onCopy={() =>
                copy(
                  variable.value,
                  `VALUE ${variable.key}`,
                )
              }
            />
            <CopyButton
              label={`KEY=VALUE ${variable.key}`}
              compact
              onCopy={() =>
                copy(
                  assignmentText(variable),
                  `KEY=VALUE ${variable.key}`,
                )
              }
            />
          </div>

          <div className="env-variable-actions">
            {editing === variable.occurrence ? (
              <>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Lưu biến"
                  disabled={busy}
                  onClick={() =>
                    commitEdit(variable.occurrence)
                  }
                >
                  <Check size={15} />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Hủy sửa biến"
                  disabled={busy}
                  onClick={() => setEditing(null)}
                >
                  <X size={15} />
                </button>
              </>
            ) : (
              <details className="env-variable-tools"><summary aria-label={`Thao tác ${variable.key}`}><MoreHorizontal size={18} /></summary><div>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Sửa ${variable.key}`}
                  disabled={busy || variable.multiline}
                  onClick={() =>
                    beginEdit(variable.occurrence)
                  }
                >
                  <Pencil size={15} />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Nhân bản ${variable.key}`}
                  disabled={busy}
                  onClick={() =>
                    onChange(
                      duplicateVariable(
                        parsed,
                        variable.occurrence,
                      ),
                    )
                  }
                >
                  <Copy size={15} />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Di chuyển ${variable.key} lên`}
                  disabled={busy}
                  onClick={() =>
                    onChange(
                      moveVariable(
                        parsed,
                        variable.occurrence,
                        -1,
                      ),
                    )
                  }
                >
                  <ArrowUp size={15} />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Di chuyển ${variable.key} xuống`}
                  disabled={busy}
                  onClick={() =>
                    onChange(
                      moveVariable(
                        parsed,
                        variable.occurrence,
                        1,
                      ),
                    )
                  }
                >
                  <ArrowDown size={15} />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Xóa ${variable.key}`}
                  disabled={busy}
                  onClick={() =>
                    onChange(
                      removeVariable(
                        parsed,
                        variable.occurrence,
                      ),
                    )
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div></details>
            )}
          </div>
        </div>
      ))}

      <div className="env-variable-add">
        <input
          id="env-new-key"
          aria-label="KEY mới"
          placeholder="KEY"
          value={newKey}
          disabled={busy}
          onChange={(event) =>
            setNewKey(event.target.value)
          }
        />
        <input
          id="env-new-value"
          type="password"
          aria-label="VALUE mới"
          placeholder="value"
          value={newValue}
          disabled={busy}
          autoComplete="off"
          onChange={(event) =>
            setNewValue(event.target.value)
          }
        />
        <button
          type="button"
          className="secondary-button"
          disabled={busy || !newKey.trim()}
          onClick={add}
        >
          <Plus size={15} />
          Thêm biến
        </button>
      </div>

      <div className="env-variable-add">
        <input
          id="env-new-comment"
          aria-label="Comment mới"
          placeholder="# comment"
          value={comment}
          disabled={busy}
          onChange={(event) =>
            setComment(event.target.value)
          }
        />
        <button
          type="button"
          className="secondary-button"
          disabled={busy || !comment.trim()}
          onClick={addNote}
        >
          Thêm comment
        </button>
      </div>

      {unsupported > 0 && (
        <p className="form-help">
          {unsupported} đoạn cú pháp chưa được phân tích
          được giữ nguyên trong raw content. Dùng Raw Editor
          nếu cần chỉnh sửa trực tiếp. Dung lượng hiện tại:{" "}
          {new TextEncoder().encode(
            serializeEnv(parsed),
          ).byteLength}{" "}
          bytes.
        </p>
      )}

      {message && (
        <p className="form-help" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
