"use client";

import { IMPORT_SOURCES } from "../utils/import-sources";

interface Props {
  value: string | null;
  onSelect: (id: string) => void;
  onNext: () => void;
}

export function ImportSourcePicker({ value, onSelect, onNext }: Props) {
  const supported = IMPORT_SOURCES.filter((source) => source.supported);
  const unsupported = IMPORT_SOURCES.filter((source) => !source.supported);

  return (
    <div className="ie-step">
      <p className="form-help">
        Chọn nguồn dữ liệu. Ứng dụng chỉ đọc file bạn cung cấp trên thiết bị;
        không tải nội dung lên máy chủ.
      </p>

      <div className="ie-source-grid">
        {supported.map((source) => (
          <button
            key={source.id}
            type="button"
            className={value === source.id ? "ie-source active" : "ie-source"}
            aria-pressed={value === source.id}
            onClick={() => onSelect(source.id)}
          >
            <strong>{source.label}</strong>
            <span>{source.detail}</span>
          </button>
        ))}
      </div>

      <div className="ie-unsupported">
        <h3>Chưa hỗ trợ</h3>
        {unsupported.map((source) => (
          <div key={source.id} className="ie-unsupported-row">
            <strong>{source.label}</strong>
            <span>{source.note}</span>
          </div>
        ))}
      </div>

      <div className="wizard-actions">
        <button type="button" className="primary-button" disabled={!value} onClick={onNext}>
          Tiếp tục
        </button>
      </div>
    </div>
  );
}
