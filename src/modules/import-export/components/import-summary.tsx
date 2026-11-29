"use client";

interface Props {
  toAdd: number;
  toSkip: number;
  toReplace: number;
  conflicts: number;
  busy: boolean;
  blockedReason: string;
  onBack: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ImportSummary({
  toAdd,
  toSkip,
  toReplace,
  conflicts,
  busy,
  blockedReason,
  onBack,
  onConfirm,
  onCancel,
}: Props) {
  return (
    <div className="ie-step">
      <p className="form-help">
        Chỉ lưu khi bạn xác nhận. Toàn bộ item được mã hóa và ghi trong một thao tác duy nhất.
      </p>
      <div className="ie-summary-grid" role="status">
        <div><strong>{toAdd}</strong><span>Sẽ thêm</span></div>
        <div><strong>{toSkip}</strong><span>Sẽ bỏ qua</span></div>
        <div><strong>{toReplace}</strong><span>Sẽ thay thế</span></div>
        <div><strong>{conflicts}</strong><span>Xung đột đã chọn</span></div>
      </div>
      {blockedReason && <p className="form-error" role="alert">{blockedReason}</p>}
      <div className="wizard-actions">
        <button type="button" className="secondary-button" onClick={onBack} disabled={busy}>Quay lại</button>
        <button type="button" className="secondary-button" onClick={onCancel} disabled={busy}>Hủy</button>
        <button type="button" className="primary-button" onClick={onConfirm} disabled={busy || !!blockedReason}>
          {busy ? "Đang lưu..." : `Xác nhận nhập ${toAdd} item`}
        </button>
      </div>
    </div>
  );
}
