"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { KeyRound, LockKeyhole, LoaderCircle } from "lucide-react";

import type { useVault } from "@/core/vault/use-vault";

import { validateNewPassword } from "@/core/crypto/key-derivation";

interface Props {
  vault: ReturnType<typeof useVault>;
  autoLockSeconds: number;
}

export function SecuritySettings({
  vault,
  autoLockSeconds,
}: Props) {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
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
      "Bản sao offline trên thiết bị này sẽ bị xóa. " +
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
      if (canContinue()) {
        setMessage("Đã đổi Master Password.");
      }
    } catch (cause) {
      reportError(cause);
    } finally {
      running.current = false;
    }
  }

  const minutes = Math.max(
    1,
    Math.round(autoLockSeconds / 60),
  );

  return (
    <>
      <div className="settings-row">
        <div>
          <strong>Tự động khóa</strong>
          <p className="form-help">
            Vault khóa sau {minutes} phút không hoạt động hoặc khi rời khỏi tab.
          </p>
        </div>
        <span className="settings-value">{minutes} phút</span>
      </div>

      <div className="settings-row">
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
      </div>

      <details className="security-section">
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
      </details>

      {vault.busy && (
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
