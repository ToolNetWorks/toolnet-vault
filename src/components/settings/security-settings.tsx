"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Fingerprint,
  KeyRound,
  LockKeyhole,
  LoaderCircle,
} from "lucide-react";

import type { useVault } from "@/core/vault/use-vault";

import { validateNewPassword } from "@/core/crypto/key-derivation";

import {
  AUTO_LOCK_OPTIONS,
  parseAutoLockSeconds,
} from "@/core/settings/session-preferences";

interface Props {
  vault: ReturnType<typeof useVault>;
  section?: "auto-lock" | "app-switch" | "quick-unlock" | "master-password";
}

const autoLockLabels: Record<number, string> = {
  0: "Ngay lập tức (khi rời ứng dụng)",
  60: "Sau 1 phút",
  300: "Sau 5 phút",
  900: "Sau 15 phút",
  1800: "Sau 30 phút",
  3600: "Sau 1 giờ",
};

export function SecuritySettings({
  vault,
  section,
}: Props) {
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

  async function changePassword(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    if (
      running.current ||
      vault.busy ||
      !canContinue()
    ) {
      return;
    }

    clearMessages();

    try {
      validateNewPassword(newPassword);
      if (newPassword !== confirmation) {
        throw new Error("Mật khẩu xác nhận không khớp.");
      }
      if (oldPassword === newPassword) {
        throw new Error(
          "Mật khẩu mới phải khác mật khẩu cũ.",
        );
      }
    } catch (cause) {
      reportError(cause);
      return;
    }

    const confirmed = window.confirm(
      "Đổi Master Password và mã hóa lại toàn bộ Vault? " +
      "Mở khóa nhanh sẽ bị hủy, bản sao offline trên thiết bị này sẽ bị xóa. " +
      "Các file backup cũ vẫn dùng mật khẩu cũ.",
    );
    if (!confirmed) return;

    running.current = true;
    setOldPassword("");
    setNewPassword("");
    setConfirmation("");

    try {
      await vault.changeMasterPassword(
        oldPassword,
        newPassword,
      );
    } catch (cause) {
      reportError(cause);
    } finally {
      running.current = false;
    }
  }

  async function enableQuickUnlock(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    if (
      quickBusy ||
      vault.busy ||
      !quickPassword ||
      !canContinue()
    ) {
      return;
    }

    clearMessages();
    setQuickBusy(true);

    try {
      await vault.registerQuickUnlock(quickPassword);
      if (canContinue()) {
        setQuickPassword("");
        setMessage("Đã bật mở khóa nhanh.");
      }
    } catch (cause) {
      // Never leave the Master Password in component state after a failed
      // WebAuthn ceremony (cancel, unsupported PRF, session ended).
      setQuickPassword("");
      reportError(cause);
    } finally {
      setQuickBusy(false);
    }
  }

  async function disableQuickUnlock() {
    if (quickBusy || !vault.quickUnlockReady) return;

    clearMessages();
    setQuickBusy(true);

    try {
      await vault.revokeQuickUnlock();
      setMessage("Đã hủy đăng ký mở khóa nhanh.");
    } catch (cause) {
      reportError(cause);
    } finally {
      setQuickBusy(false);
    }
  }

  return (
    <>
      {(!section || section === "auto-lock") && <div className="settings-row">
        <div>
          <strong>Tự động khóa</strong>
          <p className="form-help">
            Chọn thời gian Vault tự khóa khi không hoạt động.
          </p>
        </div>
        <select
          className="filter-select"
          aria-label="Tự động khóa"
          value={vault.autoLockSeconds}
          onChange={(event) =>
            vault.updateAutoLockSeconds(
              parseAutoLockSeconds(event.target.value),
            )
          }
        >
          {AUTO_LOCK_OPTIONS.map((seconds) => (
            <option key={seconds} value={seconds}>
              {autoLockLabels[seconds]}
            </option>
          ))}
        </select>
      </div>}

      {(!section || section === "app-switch") && <label className="settings-toggle">
        <input
          type="checkbox"
          checked={vault.lockOnAppSwitch}
          onChange={(event) =>
            vault.updateLockOnAppSwitch(
              event.target.checked,
            )
          }
        />
        <span>
          <strong>Khóa khi chuyển ứng dụng</strong>
          <span className="form-help">
            Khóa ngay khi rời Safari hoặc PWA. reload trang luôn yêu cầu mở khóa lại.
          </span>
        </span>
      </label>}

      {!section && <div className="settings-row">
        <div>
          <strong>Khóa Vault</strong>
          <p className="form-help">
            Khóa ngay phiên hiện tại trên thiết bị này.
          </p>
        </div>
        <button
          type="button"
          className="secondary-button"
          aria-label="Khóa Vault"
          onClick={vault.lock}
        >
          <LockKeyhole size={17} aria-hidden="true" />
          Khóa ngay
        </button>
      </div>}

      {(!section || section === "quick-unlock") && <details className="security-section" open={section ? true : undefined}>
        <summary>
          <Fingerprint size={19} aria-hidden="true" />
          Mở khóa nhanh
        </summary>

        <div className="security-body">
          <p className="form-help">
            Face ID, Touch ID hoặc Passkey qua WebAuthn PRF. Passkey có thể được đồng bộ qua iCloud,
            nên không coi đây là thiết bị vật lý cố định. Tính năng tùy thuộc trình duyệt hỗ trợ PRF.
          </p>

          {vault.quickUnlockReady ? (
            <>
              <p className="form-help">
                Đã đăng ký thông tin mở khóa nhanh. Mã giải mã được bảo vệ bằng khóa PRF.
              </p>
              <button
                type="button"
                className="secondary-button"
                disabled={quickBusy}
                onClick={() => {
                  void disableQuickUnlock();
                }}
              >
                <Fingerprint size={17} aria-hidden="true" />
                Hủy đăng ký
              </button>
            </>
          ) : (
            <form
              className="vault-form"
              autoComplete="off"
              onSubmit={enableQuickUnlock}
            >
              <label htmlFor="quick-unlock-password">
                Master Password hiện tại
              </label>
              <input
                id="quick-unlock-password"
                type="password"
                value={quickPassword}
                maxLength={1024}
                autoComplete="off"
                spellCheck={false}
                required
                disabled={quickBusy || vault.busy}
                onChange={(event) =>
                  setQuickPassword(event.target.value)
                }
              />
              <button
                type="submit"
                className="primary-button"
                disabled={
                  quickBusy ||
                  vault.busy ||
                  !quickPassword
                }
              >
                <Fingerprint size={17} aria-hidden="true" />
                Bật mở khóa nhanh
              </button>
            </form>
          )}
        </div>
      </details>}

      {(!section || section === "master-password") && <details className="security-section" open={section ? true : undefined}>
        <summary>
          <KeyRound size={19} aria-hidden="true" />
          Đổi Master Password
        </summary>

        <div className="security-body">
          <p className="form-help">
            Nên tạo backup trước khi đổi mật khẩu.
          </p>

          <form
            className="vault-form"
            autoComplete="off"
            onSubmit={changePassword}
          >
            <label htmlFor="old-master">
              Mật khẩu hiện tại
            </label>
            <input
              id="old-master"
              type="password"
              value={oldPassword}
              maxLength={1024}
              autoComplete="off"
              spellCheck={false}
              required
              disabled={vault.busy}
              onChange={(event) =>
                setOldPassword(event.target.value)
              }
            />

            <label htmlFor="new-master">
              Mật khẩu mới
            </label>
            <input
              id="new-master"
              type="password"
              value={newPassword}
              minLength={12}
              maxLength={1024}
              autoComplete="off"
              spellCheck={false}
              required
              disabled={vault.busy}
              onChange={(event) =>
                setNewPassword(event.target.value)
              }
            />

            <label htmlFor="confirm-master">
              Xác nhận mật khẩu mới
            </label>
            <input
              id="confirm-master"
              type="password"
              value={confirmation}
              maxLength={1024}
              autoComplete="off"
              spellCheck={false}
              required
              disabled={vault.busy}
              onChange={(event) =>
                setConfirmation(event.target.value)
              }
            />

            <button
              type="submit"
              className="primary-button"
              disabled={
                vault.busy ||
                !oldPassword ||
                !newPassword ||
                !confirmation
              }
            >
              <KeyRound size={17} aria-hidden="true" />
              Đổi mật khẩu
            </button>
          </form>
        </div>
      </details>}

      {(vault.busy || quickBusy) && (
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
    </>
  );
}
