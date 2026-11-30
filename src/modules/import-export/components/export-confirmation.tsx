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
  showSpreadsheetSafe?: boolean;
  spreadsheetSafe?: boolean;
  onSpreadsheetSafe?: (value: boolean) => void;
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
  showSpreadsheetSafe = false,
  spreadsheetSafe = false,
  onSpreadsheetSafe,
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

      {showSpreadsheetSafe && (
        <>
          <label className="ie-check">
            <input
              type="checkbox"
              checked={spreadsheetSafe}
              disabled={busy}
              onChange={(event) => onSpreadsheetSafe?.(event.target.checked)}
            />
            Chế độ an toàn cho bảng tính
          </label>
          <p className="form-help">
            Chế độ này thêm dấu nháy đơn vào giá trị bắt đầu bằng công thức. Dữ liệu
            không còn giống bản gốc và không phù hợp để import lại nguyên bản.
          </p>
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
