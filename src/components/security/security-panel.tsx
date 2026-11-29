"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Download, Upload, KeyRound, ShieldCheck, LoaderCircle } from "lucide-react";
import type { useVault } from "@/core/vault/use-vault";
import type { VaultBackup } from "@/core/backup/format";
import { downloadBackup, readBackupFile } from "@/core/backup/download";
import { validateNewPassword } from "@/core/crypto/key-derivation";

interface Props {
  vault: ReturnType<typeof useVault>;
}

export function SecurityPanel({ vault }: Props) {
  const [prepared, setPrepared] = useState<VaultBackup | null>(null);
  const [backup, setBackup] = useState<VaultBackup | null>(null);
  const [filename, setFilename] = useState("");
  const [backupPassword, setBackupPassword] = useState("");
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [reading, setReading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const mounted = useRef(false);
  const running = useRef(false);
  const busy = vault.busy || reading;

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  function canContinue(): boolean {
    return mounted.current && vault.canUse();
  }
  function clearMessages() {
    setError("");
    setMessage("");
  }
  function reportError(cause: unknown) {
    if (canContinue()) {
      setError(cause instanceof Error ? cause.message : "Không thể thực hiện thao tác.");
    }
  }
  function start(): boolean {
    if (running.current || busy || !canContinue()) return false;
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
      setMessage("Backup đã sẵn sàng. Nhấn Tải file để lưu.");
    } catch (cause) {
      reportError(cause);
    } finally {
      running.current = false;
    }
  }

  function saveFile() {
    if (running.current || busy || !prepared || !canContinue()) return;
    clearMessages();
    try {
      downloadBackup(prepared);
      setMessage("Đã yêu cầu tải file. Kiểm tra thư mục Tải về trên thiết bị.");
    } catch (cause) {
      reportError(cause);
    }
  }

  async function selectBackup(file?: File) {
    if (!file || !start()) return;
    setReading(true);
    setBackup(null);
    setFilename("");
    setBackupPassword("");
    try {
      const result = await readBackupFile(file);
      if (!canContinue()) return;
      setBackup(result);
      setFilename(file.name);
    } catch {
      reportError(new Error("Không đọc được file backup hợp lệ."));
    } finally {
      running.current = false;
      if (mounted.current) setReading(false);
    }
  }

  async function restore(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!backup || !backupPassword || running.current || busy || !canContinue()) return;
    if (!window.confirm(
      "Khôi phục tài khoản từ backup? Các tài khoản đang có sẽ không bị ghi đè.",
    ) || !start()) return;
    const password = backupPassword;
    setBackupPassword("");
    try {
      const result = await vault.restoreBackup(backup, password);
      if (!canContinue()) return;
      setMessage(
        `Đã thêm ${result.added} tài khoản; bỏ qua ${result.duplicates} mục trùng; ` +
        `${result.conflicts} mục xung đột không được ghi đè.`,
      );
      setBackup(null);
      setFilename("");
      setPrepared(null);
    } catch (cause) {
      reportError(cause);
    } finally {
      running.current = false;
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (running.current || busy || !canContinue()) return;
    clearMessages();
    try {
      validateNewPassword(newPassword);
      if (newPassword !== confirmation) throw new Error("Mật khẩu xác nhận không khớp.");
      if (oldPassword === newPassword) throw new Error("Mật khẩu mới phải khác mật khẩu cũ.");
    } catch (cause) {
      reportError(cause);
      return;
    }
    if (!window.confirm(
      "Đổi Master Password và mã hóa lại toàn bộ Vault? " +
      "Bản sao offline trên thiết bị này sẽ bị xóa. Các file backup cũ vẫn dùng mật khẩu cũ.",
    ) || !start()) return;
    const previous = oldPassword;
    const next = newPassword;
    setOldPassword("");
    setNewPassword("");
    setConfirmation("");
    setPrepared(null);
    try {
      await vault.changeMasterPassword(previous, next);
    } catch (cause) {
      reportError(cause);
    } finally {
      running.current = false;
    }
  }

  return (
    <section className="security-panel" aria-labelledby="security-title">
      <div className="offline-heading">
        <ShieldCheck size={22} aria-hidden="true" />
        <div>
          <h2 id="security-title">Sao lưu và bảo mật</h2>
          <p className="muted">Quản lý bản sao và Master Password.</p>
        </div>
      </div>
      <details className="security-section">
        <summary><Download size={19} aria-hidden="true" />Xuất bản sao mã hóa</summary>
        <div className="security-body">
          <p className="form-help">File backup sử dụng Master Password tại thời điểm sao lưu.</p>
          <button type="button" className="secondary-button" disabled={busy}
            onClick={() => { void prepareExport(); }}>
            <Download size={17} aria-hidden="true" />Chuẩn bị backup mới
          </button>
          {prepared && (
            <button type="button" className="primary-button" disabled={busy} onClick={saveFile}>
              <Download size={17} aria-hidden="true" />Tải file .vault
            </button>
          )}
        </div>
      </details>
      <details className="security-section">
        <summary><Upload size={19} aria-hidden="true" />Khôi phục bản sao</summary>
        <div className="security-body">
          <p className="form-help">
            Nhập file backup và mật khẩu đã dùng để mã hóa file đó. Dữ liệu hiện có không bị ghi đè.
            Nếu chưa có Vault, hãy tạo Vault mới rồi nhập backup tại đây.
          </p>
          <label className="secondary-button backup-file">
            <Upload size={17} aria-hidden="true" />Chọn file backup
            <input type="file" accept=".vault,.json" disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                void selectBackup(file);
              }} />
          </label>
          {filename && <p className="form-help">{filename}</p>}
          {backup && (
            <form className="vault-form" autoComplete="off" onSubmit={restore}>
              <label htmlFor="backup-password">Mật khẩu của file backup</label>
              <input id="backup-password" type="password" autoComplete="off" spellCheck={false}
                maxLength={1024} value={backupPassword} required disabled={busy}
                onChange={(event) => setBackupPassword(event.target.value)} />
              <button type="submit" className="primary-button" disabled={busy || !backupPassword}>
                <Upload size={17} aria-hidden="true" />Khôi phục tài khoản
              </button>
            </form>
          )}
        </div>
      </details>
      <details className="security-section">
        <summary><KeyRound size={19} aria-hidden="true" />Đổi Master Password</summary>
        <div className="security-body">
          <p className="form-help">Nên tạo backup trước khi đổi mật khẩu.</p>
          <form className="vault-form" autoComplete="off" onSubmit={changePassword}>
            <label htmlFor="old-master">Mật khẩu hiện tại</label>
            <input id="old-master" type="password" value={oldPassword} maxLength={1024}
              autoComplete="off" spellCheck={false} required disabled={busy}
              onChange={(event) => setOldPassword(event.target.value)} />
            <label htmlFor="new-master">Mật khẩu mới</label>
            <input id="new-master" type="password" value={newPassword} minLength={12} maxLength={1024}
              autoComplete="off" spellCheck={false} required disabled={busy}
              onChange={(event) => setNewPassword(event.target.value)} />
            <label htmlFor="confirm-master">Xác nhận mật khẩu mới</label>
            <input id="confirm-master" type="password" value={confirmation} maxLength={1024}
              autoComplete="off" spellCheck={false} required disabled={busy}
              onChange={(event) => setConfirmation(event.target.value)} />
            <button type="submit" className="primary-button"
              disabled={busy || !oldPassword || !newPassword || !confirmation}>
              <KeyRound size={17} aria-hidden="true" />Đổi mật khẩu
            </button>
          </form>
        </div>
      </details>
      {busy && (
        <div className="import-status" role="status">
          <LoaderCircle size={17} className="spin" aria-hidden="true" />Đang xử lý...
        </div>
      )}
      {message && <p className="form-help" role="status">{message}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </section>
  );
}
