"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArchiveRestore, Download, LoaderCircle, Upload } from "lucide-react";

import type { useVault } from "@/core/vault/use-vault";

import type { VaultBackup } from "@/core/backup/format";

import {
  downloadBackup,
  readBackupFile,
} from "@/core/backup/download";

interface Props {
  vault: ReturnType<typeof useVault>;
}

export function BackupSettings({ vault }: Props) {
  const [prepared, setPrepared] =
    useState<VaultBackup | null>(null);
  const [backup, setBackup] =
    useState<VaultBackup | null>(null);
  const [restorePreview, setRestorePreview] = useState<{ added: number; duplicates: number; conflicts: number; changed: boolean } | null>(null);
  const [filename, setFilename] = useState("");
  const [backupPassword, setBackupPassword] = useState("");
  const [reading, setReading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const mounted = useRef(false);
  const running = useRef(false);
  const busy = vault.busy || reading;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  function canContinue(): boolean {
    return mounted.current && vault.canUse();
  }

  function clearMessages() {
    setError("");
    setMessage("");
  }

  function reportError(cause: unknown) {
    if (!canContinue()) return;
    setError(
      cause instanceof Error
        ? cause.message
        : "Không thể thực hiện thao tác.",
    );
  }

  function start(): boolean {
    if (
      running.current ||
      busy ||
      !canContinue()
    ) {
      return false;
    }
    running.current = true;
    clearMessages();
    return true;
  }

  async function prepareExport() {
    if (!start()) return;
    setPrepared(null);

    try {
      const result = await vault.exportBackup();
      if (!canContinue()) return;
      setPrepared(result);
      setMessage(
        "Backup đã sẵn sàng. Nhấn Tải file để lưu.",
      );
    } catch (cause) {
      setBackupPassword("");
      setRestorePreview(null);
      reportError(cause);
    } finally {
      running.current = false;
    }
  }

  function saveFile() {
    if (
      running.current ||
      busy ||
      !prepared ||
      !canContinue()
    ) {
      return;
    }

    clearMessages();

    try {
      downloadBackup(prepared);
      setMessage(
        "Đã yêu cầu tải file. Kiểm tra thư mục Tải về trên thiết bị.",
      );
    } catch (cause) {
      reportError(cause);
    }
  }

  async function selectBackup(file?: File) {
    if (!file || !start()) return;

    setReading(true);
    setBackup(null);
    setRestorePreview(null);
    setFilename("");
    setBackupPassword("");

    try {
      const result = await readBackupFile(file);
      if (!canContinue()) return;
      setBackup(result);
      setFilename(file.name);
    } catch {
      reportError(
        new Error("Không đọc được file backup hợp lệ."),
      );
    } finally {
      running.current = false;
      if (mounted.current) setReading(false);
    }
  }

  async function restore(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    if (
      !backup ||
      !backupPassword ||
      running.current ||
      busy ||
      !canContinue()
    ) {
      return;
    }

    if (!start()) return;

    const password = backupPassword;

    try {
      if (!restorePreview) {
        const preview = await vault.previewRestoreBackup(backup, password);
        if (!canContinue()) return;
        setRestorePreview(preview);
        setMessage(`Bản xem trước: thêm ${preview.added}, mục trùng ${preview.duplicates}, xung đột ${preview.conflicts}. Chưa có dữ liệu nào được ghi.`);
        return;
      }
      const confirmed = window.confirm(`Khôi phục có xác nhận? Thêm ${restorePreview.added}, bỏ qua ${restorePreview.duplicates} mục trùng và ${restorePreview.conflicts} xung đột. Dữ liệu hiện có sẽ không bị ghi đè.`);
      if (!confirmed) {
        setBackupPassword("");
        setRestorePreview(null);
        setMessage("Đã hủy khôi phục. Chưa có dữ liệu nào được ghi.");
        return;
      }
      const result = await vault.restoreBackup(backup, password);
      if (!canContinue()) return;
      setMessage(
        `Đã thêm ${result.added} tài khoản; bỏ qua ${result.duplicates} mục trùng; ` +
        `${result.conflicts} mục xung đột không được ghi đè.`,
      );
      setBackup(null);
      setRestorePreview(null);
      setFilename("");
      setPrepared(null);
      setBackupPassword("");
    } catch (cause) {
      setBackupPassword("");
      setRestorePreview(null);
      reportError(cause);
    } finally {
      running.current = false;
    }
  }

  return (
    <div className="settings-detail-stack">
      <p className="settings-detail-intro">Tạo hoặc khôi phục bản sao mã hóa của Vault. File không phải plaintext export và không được gửi lên backend.</p>
      <details className="security-section settings-detail-card" open>
        <summary>
          <Download size={19} aria-hidden="true" />
          Xuất bản sao mã hóa
        </summary>

        <div className="security-body">
          <p className="form-help">
            File backup sử dụng Master Password tại thời điểm sao lưu.
          </p>

          <button
            type="button"
            className="secondary-button"
            disabled={busy}
            onClick={() => {
              void prepareExport();
            }}
          >
            <Download size={17} aria-hidden="true" />
            Chuẩn bị backup mới
          </button>

          {prepared && (
            <button
              type="button"
              className="primary-button"
              disabled={busy}
              onClick={saveFile}
            >
              <Download size={17} aria-hidden="true" />
              Tải file .vault
            </button>
          )}
        </div>
      </details>

      <details className="security-section settings-detail-card">
        <summary>
          <Upload size={19} aria-hidden="true" />
          Khôi phục bản sao
        </summary>

        <div className="security-body">
          <p className="form-help">
            Nhập file backup và mật khẩu đã dùng để mã hóa file đó. Dữ liệu hiện có không bị ghi đè.
            Nếu chưa có Vault, hãy tạo Vault mới rồi nhập backup tại đây.
          </p>

          <label className="secondary-button backup-file">
            <Upload size={17} aria-hidden="true" />
            Chọn file backup
            <input
              type="file"
              accept=".vault,.json"
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                void selectBackup(file);
              }}
            />
          </label>

          {filename && (
            <p className="form-help">{filename}</p>
          )}

          {backup && (
            <form
              className="vault-form"
              autoComplete="off"
              onSubmit={restore}
            >
              <label htmlFor="backup-password">
                Mật khẩu của file backup
              </label>
              <input
                id="backup-password"
                type="password"
                autoComplete="off"
                spellCheck={false}
                maxLength={1024}
                value={backupPassword}
                required
                disabled={busy}
                onChange={(event) => {
                  setBackupPassword(event.target.value);
                  if (restorePreview) {
                    setRestorePreview(null);
                    setMessage("Đã cập nhật mật khẩu. Hãy tạo bản xem trước mới trước khi xác nhận.");
                  }
                }}
              />

              <button
                type="submit"
                className="primary-button"
                disabled={busy || !backupPassword}
              >
                <Upload size={17} aria-hidden="true" />
                {restorePreview ? "Xác nhận khôi phục" : "Xem trước khôi phục"}
              </button>
            </form>
          )}
        </div>
      </details>

      {busy && (
        <div className="import-status" role="status">
          <LoaderCircle
            size={17}
            className="spin"
            aria-hidden="true"
          />
          Đang xử lý...
        </div>
      )}

      {message && (
        <p className="form-help" role="status">
          {message}
        </p>
      )}

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <p className="settings-note-block"><ArchiveRestore size={16} aria-hidden="true" /> Restore kiểm tra format, giải mã bằng mật khẩu file và merge theo duplicate/conflict + revision CAS. Chọn file không tự động ghi dữ liệu.</p>
    </div>
  );
}
