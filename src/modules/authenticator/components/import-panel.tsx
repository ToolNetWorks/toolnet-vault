"use client";

import {
  useCallback,
  useState,
} from "react";

import {
  Camera,
  Image as ImageIcon,
  Link2,
  X,
  Import,
  LoaderCircle,
  ShieldCheck,
} from "lucide-react";

import type {
  AuthenticatorAccount,
} from "../types";

import type {
  ImportResult,
} from "../import/types";

import { parseImport } from "../import/parser";
import { readQrImage } from "../import/qr-reader";

import {
  prepareImport,
} from "../import/deduplicate";

import { QrCamera } from "./qr-camera";

interface Props {
  existing: AuthenticatorAccount[];
  busy: boolean;
  onClose: () => void;
  onSave: (
    accounts: AuthenticatorAccount[],
  ) => Promise<boolean>;
}

export function ImportPanel({
  existing,
  busy,
  onClose,
  onSave,
}: Props) {
  const [camera, setCamera] = useState(false);
  const [uri, setUri] = useState("");
  const [reading, setReading] = useState(false);

  const [result, setResult] =
    useState<ImportResult | null>(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const closeCamera = useCallback(() => {
    setCamera(false);
  }, []);

  const processQr = useCallback((value: string) => {
    setCamera(false);
    setUri("");
    setResult(null);
    setError("");
    setSuccess("");

    try {
      setResult(parseImport(value));
    } catch {
      setError(
        "QR không hợp lệ hoặc chứa định dạng chưa hỗ trợ.",
      );
    }
  }, []);

  async function importImage(file?: File) {
    if (!file || reading || busy) return;

    setCamera(false);
    setResult(null);
    setError("");
    setSuccess("");
    setReading(true);

    try {
      const value = await readQrImage(file);

      processQr(value);
    } catch {
      setError(
        "Không đọc được QR. Hãy chọn ảnh rõ nét.",
      );
    } finally {
      setReading(false);
    }
  }

  const prepared = prepareImport(
    existing,
    result?.accounts ?? [],
  );

  async function save(now: number) {
    if (
      busy ||
      reading ||
      !prepared.accepted.length
    ) {
      return;
    }

    setError("");

    try {

      const accounts: AuthenticatorAccount[] =
        prepared.accepted.map((item) => ({
          ...item,

          id: crypto.randomUUID(),
          type: "totp",
          category: "",
          favorite: false,
          createdAt: now,
          updatedAt: now,
        }));

      const saved = await onSave(accounts);

      if (!saved) {
        setError("Không thể lưu tài khoản.");
        return;
      }

      setResult(null);

      setSuccess(
        `Đã nhập thành công ${accounts.length} tài khoản.`,
      );
    } catch {
      setError(
        "Không thể nhập tài khoản. Kiểm tra giới hạn và kết nối Vault.",
      );
    }
  }

  return (
    <section className="account-editor">
      <div className="editor-heading">
        <h2>Nhập tài khoản</h2>

        <button
          type="button"
          className="icon-button"
          aria-label="Đóng"
          disabled={busy}
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>

      <div className="import-methods">
        <button
          type="button"
          className="import-method"
          disabled={busy || reading || camera}
          onClick={() => {
            setResult(null);
            setError("");
            setSuccess("");
            setCamera(true);
          }}
        >
          <Camera size={22} />

          <span>
            <strong>Quét mã QR</strong>
            <small>Sử dụng camera</small>
          </span>
        </button>

        <label className="import-method">
          <ImageIcon size={22} />

          <span>
            <strong>Chọn ảnh QR</strong>
            <small>Ảnh từ thư viện thiết bị</small>
          </span>

          <input
            type="file"
            accept="image/*"
            disabled={busy || reading || camera}
            className="import-file-input"
            onChange={(event) => {
              const file = event.target.files?.[0];

              event.target.value = "";

              void importImage(file);
            }}
          />
        </label>
      </div>

      {camera && (
        <QrCamera
          onRead={processQr}
          onClose={closeCamera}
        />
      )}

      <div className="import-uri">
        <label htmlFor="import-uri">
          <Link2 size={16} />
          Nhập URI xác thực
        </label>

        <div className="import-uri-input">
          <input
            id="import-uri"
            type="password"
            value={uri}
            maxLength={262144}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="otpauth://..."
            disabled={busy || reading || camera}
            onChange={(event) =>
              setUri(event.target.value)
            }
          />

          <button
            type="button"
            className="secondary-button"
            disabled={
              !uri.trim() ||
              busy ||
              reading ||
              camera
            }
            onClick={() => processQr(uri)}
          >
            Đọc
          </button>
        </div>

        <p className="form-help">
          Hỗ trợ cả QR xuất tài khoản từ Google Authenticator.
        </p>
      </div>

      {reading && (
        <div className="import-status">
          <LoaderCircle size={18} className="spin" />
          Đang đọc ảnh...
        </div>
      )}

      {result && (
        <div className="import-preview">
          <div className="section-heading">
            <strong>Xem trước</strong>

            <span>
              {prepared.accepted.length} tài khoản mới
            </span>
          </div>

          {result.batch && result.batch.size > 1 && (
            <p className="form-help">
              QR {result.batch.index + 1}/
              {result.batch.size}.
              Hãy nhập lần lượt các QR còn lại.
            </p>
          )}

          {prepared.accepted.map((item, index) => (
            <div
              className="import-preview-row"
              key={index}
            >
              <ShieldCheck size={20} />

              <div>
                <strong>{item.issuer}</strong>

                <small>{item.account}</small>
              </div>
            </div>
          ))}

          {prepared.duplicates > 0 && (
            <p className="form-help">
              Bỏ qua {prepared.duplicates} tài khoản
              trùng hoặc đã tồn tại.
            </p>
          )}

          {result.skipped > 0 && (
            <p className="form-help">
              Bỏ qua {result.skipped} tài khoản không
              tương thích hoặc không hợp lệ.
            </p>
          )}

          <button
            type="button"
            className="primary-button full-width"
            disabled={
              busy ||
              !prepared.accepted.length
            }
            onClick={() => { void save(Date.now()); }}
          >
            {busy
              ? <LoaderCircle size={18} className="spin" />
              : <Import size={18} />}

            Lưu {prepared.accepted.length} tài khoản
          </button>
        </div>
      )}

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {success && (
        <p className="import-success" role="status">
          {success}
        </p>
      )}
    </section>
  );
}
