"use client";

import { SECRET_MASK } from "@/components/vault/secret-field";

import type { ConflictDecision } from "../utils/import-conflicts";
import type { NormalizedImportItem } from "../utils/import-normalization";

interface Props {
  conflicts: readonly NormalizedImportItem[];
  decisions: Readonly<Record<string, ConflictDecision>>;
  onDecision: (key: string, decision: ConflictDecision) => void;
  onBack: () => void;
  onNext: () => void;
}

export function ImportConflicts({ conflicts, decisions, onDecision, onBack, onNext }: Props) {
  return (
    <div className="ie-step">
      <p className="form-help">
        Cùng danh tính nhưng giá trị khác nhau. Mặc định là bỏ qua; thay thế chỉ xảy ra
        khi bạn chọn rõ và xác nhận ở bước cuối. Secret luôn được che.
      </p>

      {conflicts.length === 0 && <p className="form-help">Không có xung đột cần xử lý.</p>}

      {conflicts.map((entry) => (
        <div key={entry.key} className="ie-conflict-card">
          <strong>{entry.item?.title ?? "Item"}</strong>
          <span>{entry.targetType} · dòng {entry.sourceRow}</span>
          <span className="ie-item-secret">{SECRET_MASK}</span>
          <div className="ie-conflict-controls" role="radiogroup" aria-label={`Xử lý ${entry.item?.title ?? "item"}`}>
            {(["skip", "keep-both", "replace"] as ConflictDecision[]).map((decision) => (
              <label key={decision}>
                <input
                  type="radio"
                  name={`review-${entry.key}`}
                  checked={(decisions[entry.key] ?? "skip") === decision}
                  onChange={() => onDecision(entry.key, decision)}
                />
                {decision === "skip" ? "Bỏ qua" : decision === "keep-both" ? "Giữ cả hai" : "Thay thế"}
              </label>
            ))}
          </div>
        </div>
      ))}

      <div className="wizard-actions">
        <button type="button" className="secondary-button" onClick={onBack}>Quay lại</button>
        <button type="button" className="primary-button" onClick={onNext}>Tiếp tục</button>
      </div>
    </div>
  );
}
