"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  Smartphone,
  Timer,
} from "lucide-react";

import type { useVault } from "@/core/vault/use-vault";
import { validateNewPassword } from "@/core/crypto/key-derivation";
import { AUTO_LOCK_OPTIONS, parseAutoLockSeconds } from "@/core/settings/session-preferences";
import { SettingsRow } from "./settings-row";

interface Props {
  vault: ReturnType<typeof useVault>;
  section?: "auto-lock" | "app-switch" | "quick-unlock" | "master-password";
}

const autoLockLabels: Record<number, string> = {
  0: "Ngay khi rời ứng dụng",
  60: "1 phút",
  300: "5 phút",
  900: "15 phút",
  1800: "30 phút",
  3600: "1 giờ",
};

function PasswordInput({
  id,
  label,
  value,
  onChange,
  disabled,
  autoComplete = "off",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  autoComplete?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="settings-password-field" htmlFor={id}>
      <span>{label}</span>
      <span className="password-field">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          maxLength={1024}
          autoComplete={autoComplete}
          spellCheck={false}
          autoCapitalize="none"
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className="icon-button"
          aria-label={visible ? `Ẩn ${label}` : `Hiện ${label}`}
          disabled={disabled}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </span>
    </label>
  );
}

export function SecuritySettings({ vault, section }: Props) {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [quickPassword, setQuickPassword] = useState("");
  const [quickBusy, setQuickBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const mounted = useRef(false);
  const running = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  function canContinue(): boolean {
    return mounted.current && vault.canUse();
  }

  function clearMessages(): void {
    setError("");
    setMessage("");
  }

  function reportError(cause: unknown): void {
    if (!mounted.current) return;
    setError(cause instanceof Error ? cause.message : "Không thể thực hiện thao tác.");
  }

  async function changePassword(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (running.current || vault.busy || !canContinue()) return;
    clearMessages();

    try {
      validateNewPassword(newPassword);
      if (newPassword !== confirmation) throw new Error("Mật khẩu xác nhận không khớp.");
      if (oldPassword === newPassword) throw new Error("Mật khẩu mới phải khác mật khẩu cũ.");
    } catch (cause) {
      reportError(cause);
      return;
    }

    if (!window.confirm("Đổi Master Password và mã hóa lại Vault? Quick Unlock sẽ bị hủy và cần thiết lập lại.")) return;
    const current = oldPassword;
    const next = newPassword;
    running.current = true;
    setOldPassword("");
    setNewPassword("");
    setConfirmation("");

    try {
      await vault.changeMasterPassword(current, next);
    } catch (cause) {
      reportError(cause);
    } finally {
      running.current = false;
    }
  }

  async function enableQuickUnlock(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (quickBusy || vault.busy || !quickPassword || !canContinue()) return;
    clearMessages();
    const password = quickPassword;
    setQuickPassword("");
    setQuickBusy(true);
    try {
      await vault.registerQuickUnlock(password);
      if (mounted.current && vault.canUse()) setMessage("Quick Unlock đã được thiết lập trên trình duyệt này.");
    } catch (cause) {
      setQuickPassword("");
      reportError(cause);
    } finally {
      setQuickBusy(false);
    }
  }

  async function disableQuickUnlock(): Promise<void> {
    if (quickBusy || !vault.quickUnlockReady) return;
    clearMessages();
    setQuickBusy(true);
    try {
      await vault.revokeQuickUnlock();
      setMessage("Đã xóa cấu hình Quick Unlock trên trình duyệt này.");
    } catch (cause) {
      reportError(cause);
    } finally {
      setQuickBusy(false);
    }
  }

  const busy = vault.busy || quickBusy;
  const showAutoLock = !section || section === "auto-lock";
  const showAppSwitch = !section || section === "app-switch";
  const showQuickUnlock = !section || section === "quick-unlock";
  const showMasterPassword = !section || section === "master-password";

  return (
    <div className="settings-detail-stack">
      {showQuickUnlock && (
        <section className="settings-detail-card" aria-labelledby="quick-unlock-title">
          <div className="detail-card-heading"><span className="settings-feature-icon"><Fingerprint size={21} aria-hidden="true" /></span><div><h2 id="quick-unlock-title">Quick Unlock</h2><p>WebAuthn với user verification. Không lưu Master Password hoặc khóa AES dạng plaintext.</p></div></div>
          {vault.quickUnlockReady ? (
            <>
              <div className="quick-status"><CheckCircle2 size={17} aria-hidden="true" /><strong>Đã thiết lập trên thiết bị này</strong></div>
              <div className="settings-group-surface">
                <SettingsRow icon={Fingerprint} label="Phương thức" description="WebAuthn yêu cầu xác thực người dùng trên thiết bị" value="WebAuthn" />
                <SettingsRow icon={Smartphone} label="Trusted Device" description="Cấu hình cục bộ theo trình duyệt; không phải thu hồi thiết bị từ xa" value="Thiết bị này" />
                {vault.quickUnlockCreatedAt && <SettingsRow icon={Timer} label="Ngày thiết lập" value={new Date(vault.quickUnlockCreatedAt).toLocaleDateString("vi-VN")} />}
              </div>
              <p className="settings-detail-intro">Tắt ở đây chỉ xóa wrapped key và credential reference trong browser context này. Passkey trên thiết bị khác không bị xóa.</p>
              <button type="button" className="secondary-button" disabled={busy} onClick={() => void disableQuickUnlock()}><Fingerprint size={17} aria-hidden="true" /> Tắt Quick Unlock</button>
            </>
          ) : (
            <>
              <p className="settings-detail-intro">Dùng phương thức xác thực của thiết bị để mở Vault mà không cần nhập Master Password mỗi lần.</p>
              <form className="vault-form settings-form" autoComplete="off" onSubmit={(event) => void enableQuickUnlock(event)}>
                <PasswordInput id="quick-unlock-password" label="Xác nhận bằng Master Password" value={quickPassword} onChange={setQuickPassword} disabled={busy} />
                <button type="submit" className="primary-button" disabled={busy || !quickPassword}><Fingerprint size={17} aria-hidden="true" /> Thiết lập Quick Unlock</button>
              </form>
              <p className="form-help">Thiết bị hoặc trình duyệt phải cung cấp PRF output. Nếu không tương thích, Vault vẫn dùng Master Password.</p>
            </>
          )}
        </section>
      )}

      {showAutoLock && (
        <section className="settings-detail-card" aria-labelledby="auto-lock-title">
          <div className="detail-card-heading"><span className="settings-feature-icon"><Timer size={21} aria-hidden="true" /></span><div><h2 id="auto-lock-title">Tự động khóa</h2><p>Vault sẽ xóa trạng thái giải mã sau khoảng thời gian không hoạt động.</p></div></div>
          <div className="settings-choice-list" role="radiogroup" aria-label="Thời gian tự động khóa">
            {AUTO_LOCK_OPTIONS.map((seconds) => {
              const checked = vault.autoLockSeconds === seconds;
              return <label key={seconds} className={`settings-choice${checked ? " active" : ""}`}><input type="radio" name="auto-lock" value={seconds} checked={checked} onChange={(event) => vault.updateAutoLockSeconds(parseAutoLockSeconds(event.target.value))} /><span><strong>{autoLockLabels[seconds]}</strong>{seconds === 0 && <small>Trình duyệt có thể không gửi sự kiện nền đáng tin cậy</small>}</span><span className="choice-mark" aria-hidden="true" /></label>;
            })}
          </div>
        </section>
      )}

      {showAppSwitch && (
        <section className="settings-detail-card" aria-labelledby="app-switch-title">
          <div className="detail-card-heading"><span className="settings-feature-icon"><Smartphone size={21} aria-hidden="true" /></span><div><h2 id="app-switch-title">Khóa khi chuyển ứng dụng</h2><p>Yêu cầu mở khóa lại khi quay về app. Auto-lock vẫn áp dụng khi tùy chọn này tắt.</p></div></div>
          <label className="settings-switch-row"><span><strong>Khóa khi chuyển ứng dụng</strong><small>Áp dụng cho visibilitychange, pagehide và PWA foreground khi trình duyệt cung cấp sự kiện.</small></span><input type="checkbox" checked={vault.lockOnAppSwitch} onChange={(event) => vault.updateLockOnAppSwitch(event.target.checked)} /><span className="switch-visual" aria-hidden="true" /></label>
        </section>
      )}

      {showMasterPassword && (
        <section className="settings-detail-card" aria-labelledby="master-password-title">
          <div className="detail-card-heading"><span className="settings-feature-icon"><KeyRound size={21} aria-hidden="true" /></span><div><h2 id="master-password-title">Đổi Master Password</h2><p>Toàn bộ Vault được mã hóa lại bằng KDF và khóa mới. Quick Unlock sẽ bị vô hiệu hóa sau khi commit thành công.</p></div></div>
          <form className="vault-form settings-form" autoComplete="off" onSubmit={(event) => void changePassword(event)}>
            <PasswordInput id="old-master" label="Master Password hiện tại" value={oldPassword} onChange={setOldPassword} disabled={busy} />
            <PasswordInput id="new-master" label="Master Password mới" value={newPassword} onChange={setNewPassword} disabled={busy} autoComplete="new-password" />
            <p className="form-help">Ít nhất 12 ký tự, tối đa 1.024 byte UTF-8. Không dùng lại mật khẩu cũ.</p>
            <PasswordInput id="confirm-master" label="Xác nhận Master Password mới" value={confirmation} onChange={setConfirmation} disabled={busy} autoComplete="new-password" />
            <button type="submit" className="primary-button" disabled={busy || !oldPassword || !newPassword || !confirmation}><KeyRound size={17} aria-hidden="true" /> Đổi Master Password</button>
          </form>
        </section>
      )}

      {busy && <div className="import-status" role="status"><LoaderCircle size={17} className="spin" aria-hidden="true" /> Đang xử lý...</div>}
      {message && <p className="form-help" role="status">{message}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {section === "quick-unlock" && <p className="settings-note-block"><ShieldCheck size={16} aria-hidden="true" /> Quick Unlock không thay thế Cloudflare Access và không coi WebAuthn authentication thông thường là quyền giải mã Vault.</p>}
      {section === "app-switch" && <p className="settings-note-block"><LockKeyhole size={16} aria-hidden="true" /> Không có lifecycle API nào đảm bảo tuyệt đối hành vi nền của iOS. Khi phiên đã khóa, dữ liệu giải mã không được dùng để tự động mở lại.</p>}
    </div>
  );
}
