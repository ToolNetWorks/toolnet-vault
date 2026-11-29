"use client";

interface Props {
  title: string;
  detail: string;
  count: number;
  plaintext: boolean;
  password: string;
  onPassword: (value: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
  busy: boolean;
  error: string;
}

export function ExportConfirmation({
  title,
  detail,
  count,
  plaintext,
  password,
  onPassword,
  onConfirm,
  onCancel,
  busy,
  error,
}: Props) {
  return (
    <div className="ie-step">
      <h3>{title}</h3>
      <p className="form-help">{detail}</p>
      <p className="form-help" role="status">Số item: {count}</p>

      {plaintext && (
        <>
          <div className="ie-warning" role="alert">
            <strong>Xuất dữ liệu không mã hóa</strong>
            <p>
              File plaintext có thể tồn tại trong Files, Downloads, bản sao thiết bị hoặc
              clipboard ngoài quyền kiểm soát của Vault. Không tự động tải lên dịch vụ nào.
            </p>
          </div>
          <div className="ie-mapping-row">
            <label htmlFor="ie-export-reauth">Xác thực lại Master Password</label>
            <input
              id="ie-export-reauth"
              type="password"
              autoComplete="off"
              className="secret-hidden"
              value={password}
              maxLength={1024}
              onChange={(event) => onPassword(event.target.value)}
            />
          </div>
        </>
      )}

      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="wizard-actions">
        <button type="button" className="secondary-button" onClick={onCancel} disabled={busy}>Hủy</button>
        <button
          type="button"
          className="primary-button"
          onClick={onConfirm}
          disabled={busy || count === 0 || (plaintext && !password)}
        >
          {busy ? "Đang chuẩn bị..." : "Xác nhận xuất"}
        </button>
      </div>
    </div>
  );
}
