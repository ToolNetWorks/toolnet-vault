"use client";

import { useState } from "react";

import { SECRET_MASK } from "@/components/vault/secret-field";
import { VAULT_ITEM_TYPES } from "@/core/vault/schema/types";
import type { VaultItemType } from "@/core/vault/schema/types";

import type { ImportAnalysis } from "../utils/import-pipeline";
import type { ConflictDecision } from "../utils/import-conflicts";
import type { NormalizedImportItem } from "../utils/import-normalization";

type StatusFilter = "all" | "valid" | "invalid" | "duplicate" | "conflict" | "unsupported";

interface Props {
  analysis: ImportAnalysis;
  stage: "preview" | "select";
  selected: ReadonlySet<string>;
  decisions: Readonly<Record<string, ConflictDecision>>;
  onToggle: (key: string) => void;
  onDecision: (key: string, decision: ConflictDecision) => void;
  onBack: () => void;
  onNext: () => void;
  busy: boolean;
  blockedReason: string;
}

function statusOf(entry: NormalizedImportItem): StatusFilter {
  if (!entry.targetType) return "unsupported";
  if (entry.validationErrors.length > 0) return "invalid";
  return entry.duplicateStatus === "none" ? "valid" : entry.duplicateStatus;
}

export function ImportPreview({
  analysis,
  stage,
  selected,
  decisions,
  onToggle,
  onDecision,
  onBack,
  onNext,
  busy,
  blockedReason,
}: Props) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [typeFilter, setTypeFilter] = useState<VaultItemType | "all">("all");
  const { summary, batch } = analysis;

  const visible = batch.items.filter((entry) => {
    if (statusFilter !== "all" && statusOf(entry) !== statusFilter) return false;
    if (typeFilter !== "all" && entry.targetType !== typeFilter) return false;
    return true;
  });

  return (
    <div className="ie-step">
      <div className="ie-summary-grid" role="status">
        <div><strong>{summary.total}</strong><span>Nguồn</span></div>
        <div><strong>{summary.valid}</strong><span>Hợp lệ</span></div>
        <div><strong>{summary.invalid}</strong><span>Không hợp lệ</span></div>
        <div><strong>{summary.duplicate}</strong><span>Trùng</span></div>
        <div><strong>{summary.conflict}</strong><span>Xung đột</span></div>
        <div><strong>{summary.unsupported}</strong><span>Không hỗ trợ</span></div>
      </div>

      <div className="ie-type-counts">
        {VAULT_ITEM_TYPES.filter((type) => summary.byType[type] > 0).map((type) => (
          <span key={type}>{type}: {summary.byType[type]}</span>
        ))}
      </div>

      {analysis.warnings.length > 0 && (
        <ul className="ie-note-list">
          {analysis.warnings.map((warning, index) => (
            <li key={`${warning}-${index}`}>{warning}</li>
          ))}
        </ul>
      )}
      {analysis.unsupportedFields.length > 0 && (
        <p className="form-help">
          Trường không thể chuyển đổi: {analysis.unsupportedFields.join(", ")}
        </p>
      )}

      {stage === "select" && (
        <>
          <div className="ie-filters" role="group" aria-label="Lọc item">
            {(["all", "valid", "invalid", "duplicate", "conflict", "unsupported"] as StatusFilter[]).map((status) => (
              <button
                key={status}
                type="button"
                className={statusFilter === status ? "filter-chip active" : "filter-chip"}
                aria-pressed={statusFilter === status}
                onClick={() => setStatusFilter(status)}
              >
                {status}
              </button>
            ))}
            <select
              className="filter-select"
              value={typeFilter}
              aria-label="Lọc theo loại"
              onChange={(event) => setTypeFilter(event.target.value as VaultItemType | "all")}
            >
              <option value="all">Tất cả loại</option>
              {VAULT_ITEM_TYPES.map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </div>

          <div className="ie-item-list">
            {visible.length === 0 && <p className="form-help">Không có item phù hợp bộ lọc.</p>}
            {visible.map((entry) => {
              const status = statusOf(entry);
              const checked = selected.has(entry.key);
              return (
                <div key={entry.key} className="ie-item-row">
                  <label className="ie-item-select">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={status === "invalid" || status === "unsupported" || busy}
                      onChange={() => onToggle(entry.key)}
                    />
                    <span className="ie-item-title">{entry.item?.title ?? entry.validationErrors[0] ?? "Không xác định"}</span>
                  </label>
                  <span className="ie-item-meta">
                    {entry.targetType ?? "unsupported"} · dòng {entry.sourceRow} · {status}
                  </span>
                  <span className="ie-item-secret">{SECRET_MASK}</span>
                  {entry.validationErrors.length > 0 && (
                    <span className="ie-item-error">{entry.validationErrors[0]}</span>
                  )}
                  {entry.warnings.map((warning, index) => (
                    <span key={`${entry.key}-w${index}`} className="ie-item-warning">{warning}</span>
                  ))}
                  {status === "conflict" && (
                    <div className="ie-conflict-controls">
                      <label>
                        <input
                          type="radio"
                          name={`conflict-${entry.key}`}
                          checked={(decisions[entry.key] ?? "skip") === "skip"}
                          onChange={() => onDecision(entry.key, "skip")}
                          disabled={busy}
                        />
                        Bỏ qua (mặc định)
                      </label>
                      <label>
                        <input
                          type="radio"
                          name={`conflict-${entry.key}`}
                          checked={decisions[entry.key] === "keep-both"}
                          onChange={() => onDecision(entry.key, "keep-both")}
                          disabled={busy}
                        />
                        Giữ cả hai
                      </label>
                      <label>
                        <input
                          type="radio"
                          name={`conflict-${entry.key}`}
                          checked={decisions[entry.key] === "replace"}
                          onChange={() => onDecision(entry.key, "replace")}
                          disabled={busy}
                        />
                        Thay thế sau xác nhận
                      </label>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {blockedReason && <p className="form-error" role="alert">{blockedReason}</p>}

      <div className="wizard-actions">
        <button type="button" className="secondary-button" onClick={onBack} disabled={busy}>Quay lại</button>
        <button type="button" className="primary-button" onClick={onNext} disabled={busy}>
          {stage === "preview" ? "Chọn dữ liệu" : "Xác nhận"}
        </button>
      </div>
    </div>
  );
}
