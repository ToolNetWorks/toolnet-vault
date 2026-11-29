"use client";

import {
  useState,
} from "react";

import {
  Eye,
  EyeOff,
  X,
} from "lucide-react";

import type {
  EnvironmentItem,
} from "@/core/vault/schema/types";

import {
  environmentTitle,
} from "../utils/env-display";

import {
  compareEnv,
  missingKeysText,
  revealValue,
  statusLabel,
} from "../utils/env-comparison";

import {
  parseEnv,
} from "../utils/env-parser";

interface Props {
  items: EnvironmentItem[];
  currentId: string;
  busy: boolean;
  canUse: () => boolean;
  onClose: () => void;
}

export function EnvironmentCompare({
  items,
  currentId,
  busy,
  canUse,
  onClose,
}: Props) {
  const [aId, setAId] = useState(currentId);
  const [bId, setBId] = useState(
    items.find((item) => item.id !== currentId)?.id ?? currentId,
  );
  const [revealed, setRevealed] = useState<
    Set<string>
  >(new Set());
  const [message, setMessage] = useState("");

  const left = items.find((item) => item.id === aId);
  const right = items.find((item) => item.id === bId);

  const parsedA = parseEnv(left?.rawContent ?? "");
  const parsedB = parseEnv(right?.rawContent ?? "");
  const comparison = compareEnv(parsedA, parsedB);

  function toggle(key: string): void {
    if (!canUse()) return;
    setRevealed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function copyMissing(): Promise<void> {
    if (busy || !canUse()) return;
    if (
      !window.confirm(
        "Sao chép chỉ tên biến còn thiếu với giá trị trống; không sao chép secret và không ghi đè file B. Tiếp tục?",
      )
    ) {
      return;
    }
    const text = missingKeysText(parsedA, parsedB);
    if (!text) {
      setMessage("Không có biến thiếu.");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Đã sao chép các KEY còn thiếu");
    } catch {
      setMessage("Không thể sao chép");
    }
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
        className="pw-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="environment-compare-title"
      >
        <div className="editor-heading">
          <h2 id="environment-compare-title">
            So sánh ENV
          </h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Đóng so sánh"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        <div className="env-compare-selects">
          <select
            aria-label="File ENV A"
            value={aId}
            onChange={(event) =>
              setAId(event.target.value)
            }
          >
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {environmentTitle(item)}
              </option>
            ))}
          </select>

          <select
            aria-label="File ENV B"
            value={bId}
            onChange={(event) =>
              setBId(event.target.value)
            }
          >
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {environmentTitle(item)}
              </option>
            ))}
          </select>
        </div>

        <p className="form-help">
          {comparison.common.length} giống nhau ·{" "}
          {comparison.changed.length} khác giá trị ·{" "}
          {comparison.onlyA.length} chỉ có trong A ·{" "}
          {comparison.onlyB.length} chỉ có trong B ·{" "}
          {comparison.duplicatesA.length +
            comparison.duplicatesB.length}{" "}
          trùng tên · {comparison.emptyA.length}/
          {comparison.emptyB.length} giá trị trống
        </p>

        <div className="env-compare-list">
          {comparison.rows.map((row) => (
            <div
              className="env-compare-row"
              key={`${row.status}-${row.key}`}
            >
              <code>{row.key}</code>
              <span>{statusLabel(row.status)}</span>
              {row.emptyInA && <span>trống ở A</span>}
              {row.emptyInB && <span>trống ở B</span>}

              <button
                type="button"
                className="icon-button"
                aria-label={
                  revealed.has(row.key)
                    ? `Ẩn giá trị ${row.key}`
                    : `Hiện giá trị ${row.key}`
                }
                disabled={busy}
                onClick={() => toggle(row.key)}
              >
                {revealed.has(row.key)
                  ? <EyeOff size={14} />
                  : <Eye size={14} />}
              </button>

              {revealed.has(row.key) && (
                <span className="env-compare-values">
                  A: {String(revealValue(parsedA, row.key) ?? "")}
                  {" · "}B:{" "}
                  {String(revealValue(parsedB, row.key) ?? "")}
                </span>
              )}
            </div>
          ))}
        </div>

        <button
          type="button"
          className="secondary-button"
          disabled={busy || left?.id === right?.id}
          onClick={() => {
            void copyMissing();
          }}
        >
          Copy Missing Keys (giá trị trống)
        </button>

        {message && (
          <p className="form-help" role="status">
            {message}
          </p>
        )}

        <p className="form-help">
          Bảng so sánh chỉ hiển thị KEY và trạng thái. Giá
          trị chỉ hiện khi bạn chủ động bấm; không tự động
          merge hay sao chép từ sang.
        </p>
      </section>
    </div>
  );
}
