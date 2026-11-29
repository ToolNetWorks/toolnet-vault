"use client";

import {
  useState,
  type FormEvent,
} from "react";

import {
  Vault,
  LockKeyhole,
  Eye,
  EyeOff,
  LoaderCircle,
} from "lucide-react";

interface Props {
  setup: boolean;
  busy: boolean;
  error: string;
  onUnlock: (password: string) => Promise<void>;
}

export function UnlockScreen({
  setup,
  busy,
  error,
  onUnlock,
}: Props) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState(false);
  const [localError, setLocalError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (busy) return;

    setLocalError("");

    if (
      setup &&
      Array.from(password).length < 12
    ) {
      setLocalError(
        "Mật khẩu cần ít nhất 12 ký tự.",
      );

      return;
    }

    if (setup && password !== confirmation) {
      setLocalError(
        "Mật khẩu xác nhận không khớp.",
      );

      return;
    }

    const pending = onUnlock(password);

    setPassword("");
    setConfirmation("");

    await pending;
  }

  return (
    <div className="unlock-screen">
      <div className="unlock-panel">
        <div className="unlock-icon">
          <Vault size={32} strokeWidth={1.5} />
        </div>

        <h1>
          {setup
            ? "Thiết lập Vault"
            : "Mở khóa Vault"}
        </h1>

        <p className="muted">
          {setup
            ? "Tạo Master Password để bảo vệ kho dữ liệu cá nhân."
            : "Nhập Master Password để tiếp tục."}
        </p>

        <form
          className="vault-form"
          autoComplete="off"
          onSubmit={submit}
        >
          <label htmlFor="master-password">
            Master Password
          </label>

          <div className="password-field">
            <input
              id="master-password"
              type={visible ? "text" : "password"}
              value={password}
              maxLength={1024}
              autoComplete="off"
              spellCheck={false}
              autoCapitalize="none"
              required
              disabled={busy}
              onChange={(event) =>
                setPassword(event.target.value)
              }
            />

            <button
              type="button"
              className="icon-button"
              aria-label={
                visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"
              }
              onClick={() => setVisible(!visible)}
            >
              {visible
                ? <EyeOff size={18} />
                : <Eye size={18} />}
            </button>
          </div>

          {setup && (
            <>
              <label htmlFor="confirm-password">
                Xác nhận Master Password
              </label>

              <input
                id="confirm-password"
                type="password"
                value={confirmation}
                maxLength={1024}
                autoComplete="off"
                spellCheck={false}
                required
                disabled={busy}
                onChange={(event) =>
                  setConfirmation(event.target.value)
                }
              />

              <p className="form-help">
                Hãy sử dụng mật khẩu dài, duy nhất.
                Không thể khôi phục dữ liệu nếu
                bạn quên Master Password.
              </p>
            </>
          )}

          {(localError || error) && (
            <p className="form-error" role="alert">
              {localError || error}
            </p>
          )}

          <button
            type="submit"
            className="primary-button full-width"
            disabled={busy || !password}
          >
            {busy
              ? <LoaderCircle size={18} className="spin" />
              : <LockKeyhole size={17} />}

            {busy
              ? "Đang xử lý..."
              : setup
                ? "Tạo Vault"
                : "Mở khóa"}
          </button>
        </form>

        <div className="unlock-footer">
          <LockKeyhole size={13} />
          AES-256-GCM · Argon2id
        </div>
      </div>
    </div>
  );
}
