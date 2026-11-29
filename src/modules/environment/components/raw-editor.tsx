"use client";

import {
  Check,
  X,
} from "lucide-react";

interface Props {
  value: string;
  busy: boolean;
  onChange: (value: string) => void;
  onApply: () => void;
  onCancel: () => void;
}

export function RawEditor({
  value,
  busy,
  onChange,
  onApply,
  onCancel,
}: Props) {
  const lines = value.split(/\r?\n/).length;

  return (
    <section className="env-raw-editor">
      <div className="env-raw-heading">
        <h3>Raw Editor</h3>
        <p className="form-help">
          Nội dung được giữ dưới dạng văn bản, không thực
          thi và không gửi đi đâu. Chỉ áp dụng vào bản nháp
          khi bạn bấm nút bên dưới.
        </p>
      </div>

      <div className="env-raw-body">
        <div
          className="env-line-numbers"
          aria-hidden="true"
        >
          {Array.from(
            { length: lines },
            (_, index) => (
              <span key={index}>{index + 1}</span>
            ),
          )}
        </div>

        <textarea
          id="env-raw-editor"
          aria-label="Nội dung ENV thô"
          className="env-monospace"
          value={value}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="none"
          disabled={busy}
          onChange={(event) =>
            onChange(event.target.value)
          }
        />
      </div>

      <div className="form-actions">
        <button
          type="button"
          className="secondary-button"
          disabled={busy}
          onClick={onCancel}
        >
          <X size={16} />
          Hủy
        </button>

        <button
          type="button"
          className="primary-button"
          disabled={busy}
          onClick={onApply}
        >
          <Check size={16} />
          Áp dụng vào bản nháp
        </button>
      </div>
    </section>
  );
}
