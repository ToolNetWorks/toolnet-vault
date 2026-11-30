"use client";
import { useRelatedProvider } from "@/components/vault/link-context";

import {
  useState,
  type FormEvent,
} from "react";

import {
  X,
  Eye,
  EyeOff,
  Save,
  LoaderCircle,
} from "lucide-react";

import type {
  AuthenticatorAccount,
  TotpAlgorithm,
} from "../types";

import {
  validateAccount,
} from "@/core/vault/data";
import { ProjectFormNotice } from "@/components/vault/project-form-context";

interface Props {
  initial?: AuthenticatorAccount;
  busy: boolean;
  onClose: () => void;
  onSave: (
    account: AuthenticatorAccount,
  ) => Promise<void>;
}

export function AccountForm({
  initial,
  busy,
  onClose,
  onSave,
}: Props) {
  const relatedProvider = useRelatedProvider();
  const [issuer, setIssuer] =
    useState(initial?.issuer ?? relatedProvider);

  const [account, setAccount] =
    useState(initial?.account ?? "");

  const [secret, setSecret] =
    useState(initial?.secret ?? "");

  const [category, setCategory] =
    useState(initial?.category ?? "");

  const [algorithm, setAlgorithm] =
    useState<TotpAlgorithm>(
      initial?.algorithm ?? "SHA-1",
    );

  const [digits, setDigits] =
    useState<6 | 8>(initial?.digits ?? 6);

  const [period, setPeriod] =
    useState(initial?.period ?? 30);

  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");

  async function submit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (busy) return;

    setError("");

    try {
      const now = Date.now();

      const item: AuthenticatorAccount = {
        id: initial?.id ?? crypto.randomUUID(),
        type: "totp",

        issuer: issuer.trim(),
        account: account.trim(),

        secret: secret
          .toUpperCase()
          .replace(/\s+/g, "")
          .replace(/=+$/, ""),

        category: category.trim(),

        algorithm,
        digits,
        period,

        favorite: initial?.favorite ?? false,
        createdAt: initial?.createdAt ?? now,
        updatedAt: now,
      };

      validateAccount(item);

      await onSave(item);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Không thể lưu tài khoản.",
      );
    }
  }

  return (
    <section className="account-editor">
      <div className="editor-heading">
        <h2>
          {initial
            ? "Chỉnh sửa tài khoản"
            : "Thêm tài khoản"}
        </h2>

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

      <form
        className="vault-form"
        autoComplete="off"
        onSubmit={submit}
      >
        <ProjectFormNotice />
        <label htmlFor="issuer">
          Tên dịch vụ
        </label>

        <input
          id="issuer"
          placeholder="Google, GitHub, Cloudflare..."
          value={issuer}
          maxLength={100}
          required
          disabled={busy}
          onChange={(event) =>
            setIssuer(event.target.value)
          }
        />

        <label htmlFor="account">
          Tài khoản
        </label>

        <input
          id="account"
          placeholder="Email hoặc tên tài khoản"
          value={account}
          maxLength={200}
          required
          disabled={busy}
          autoCapitalize="none"
          spellCheck={false}
          onChange={(event) =>
            setAccount(event.target.value)
          }
        />

        <label htmlFor="secret">
          Secret Key
        </label>

        <div className="password-field">
          <input
            id="secret"
            type={visible ? "text" : "password"}
            placeholder="Nhập khóa Base32"
            value={secret}
            maxLength={1024}
            required
            disabled={busy}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            onChange={(event) =>
              setSecret(event.target.value)
            }
          />

          <button
            type="button"
            className="icon-button"
            aria-label={
              visible ? "Ẩn khóa" : "Hiện khóa"
            }
            onClick={() => setVisible(!visible)}
          >
            {visible
              ? <EyeOff size={18} />
              : <Eye size={18} />}
          </button>
        </div>

        <label htmlFor="category">
          Danh mục
        </label>

        <input
          id="category"
          placeholder="Cá nhân, công việc..."
          value={category}
          maxLength={100}
          disabled={busy}
          onChange={(event) =>
            setCategory(event.target.value)
          }
        />

        <details className="advanced-settings">
          <summary>Cài đặt nâng cao</summary>

          <div className="advanced-fields">
            <label htmlFor="algorithm">
              Thuật toán
            </label>

            <select
              id="algorithm"
              value={algorithm}
              disabled={busy}
              onChange={(event) =>
                setAlgorithm(
                  event.target.value as TotpAlgorithm,
                )
              }
            >
              <option value="SHA-1">SHA-1</option>
              <option value="SHA-256">SHA-256</option>
              <option value="SHA-512">SHA-512</option>
            </select>

            <label htmlFor="digits">
              Số chữ số
            </label>

            <select
              id="digits"
              value={digits}
              disabled={busy}
              onChange={(event) =>
                setDigits(
                  event.target.value === "8" ? 8 : 6,
                )
              }
            >
              <option value="6">6 chữ số</option>
              <option value="8">8 chữ số</option>
            </select>

            <label htmlFor="period">
              Chu kỳ (giây)
            </label>

            <input
              id="period"
              type="number"
              min={1}
              max={300}
              step={1}
              value={period}
              disabled={busy}
              onChange={(event) =>
                setPeriod(Number(event.target.value))
              }
            />
          </div>
        </details>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="form-actions">
          <button
            type="button"
            className="secondary-button"
            disabled={busy}
            onClick={onClose}
          >
            Hủy
          </button>

          <button
            type="submit"
            className="primary-button"
            disabled={busy}
          >
            {busy
              ? <LoaderCircle size={17} className="spin" />
              : <Save size={17} />}

            Lưu tài khoản
          </button>
        </div>
      </form>
    </section>
  );
}
