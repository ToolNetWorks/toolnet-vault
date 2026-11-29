"use client";

import {
  useState,
  type FormEvent,
} from "react";

import {
  Eye,
  EyeOff,
  Save,
  X,
} from "lucide-react";

import type {
  TotpItem,
} from "@/core/vault/schema/types";

import {
  validateVaultItem,
} from "@/core/vault/data";
import { useCloseOnBackground } from "@/components/vault/private-item-ui";

import {
  safeWebUrl,
  SUGGESTED_CATEGORIES,
  type PasswordItemInput,
} from "../utils/password-display";

import { PasswordGeneratorPanel } from "@/modules/password-generator/components/password-generator-panel";

interface Props {
  initial?: PasswordItemInput;
  totpAccounts: TotpItem[];
  projects: string[];
  busy: boolean;
  onClose: () => void;
  onSave: (input: PasswordItemInput) => Promise<void>;
  initialGenerator?: boolean;
}

export function PasswordForm({
  initial,
  totpAccounts,
  projects,
  busy,
  onClose,
  onSave,
  initialGenerator = false,
}: Props) {
  useCloseOnBackground(onClose);
  const [title, setTitle] = useState(
    initial?.title ?? "",
  );
  const [service, setService] = useState(
    initial?.serviceName ?? "",
  );
  const [url, setUrl] = useState(
    initial?.websiteUrl ?? "",
  );
  const [username, setUsername] = useState(
    initial?.username ?? "",
  );
  const [email, setEmail] = useState(
    initial?.email ?? "",
  );
  const [password, setPassword] = useState(
    initial?.password ?? "",
  );
  const [category, setCategory] = useState(
    initial?.category ?? "",
  );
  const [project, setProject] = useState(
    initial?.project ?? "",
  );
  const [tags, setTags] = useState(
    initial?.tags.join(", ") ?? "",
  );
  const [notes, setNotes] = useState(
    initial?.notes ?? "",
  );
  const [totpId, setTotpId] = useState(
    initial?.totpId ?? "",
  );
  const [favorite, setFavorite] = useState(
    initial?.favorite ?? false,
  );
  const [visible, setVisible] = useState(false);
  const [generatorOpen, setGeneratorOpen] = useState(initialGenerator);
  const [error, setError] = useState("");

  async function submit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (busy) return;

    setError("");

    if (url.trim() && !safeWebUrl(url)) {
      setError(
        "Website chỉ hỗ trợ http/https và không được chứa thông tin xác thực.",
      );
      return;
    }

    const input: PasswordItemInput = {
      type: "password",
      title,
      serviceName: service || title,
      websiteUrl: url,
      username,
      email,
      password,
      category,
      project,
      tags: tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
      notes,
      totpId: totpId || undefined,
      favorite,
    };

    try {
      validateVaultItem({
        ...input,
        id: "draft",
        createdAt: 0,
        updatedAt: 0,
      });

      await onSave(input);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Không thể lưu mật khẩu.",
      );
    }
  }

  return (
    <div
      className="pw-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        className="pw-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="password-form-title"
      >
        <div className="editor-heading">
          <h2 id="password-form-title">
            {initial ? "Chỉnh sửa mật khẩu" : "Thêm mật khẩu"}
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
          className="vault-form password-form"
          autoComplete="off"
          onSubmit={submit}
        >
          <label htmlFor="pw-title">Tên hiển thị</label>
          <input
            id="pw-title"
            value={title}
            placeholder="GitHub cá nhân"
            maxLength={200}
            required
            disabled={busy}
            onChange={(event) => setTitle(event.target.value)}
          />

          <label htmlFor="pw-service">Tên dịch vụ</label>
          <input
            id="pw-service"
            value={service}
            placeholder="GitHub, Google..."
            maxLength={200}
            disabled={busy}
            onChange={(event) => setService(event.target.value)}
          />

          <label htmlFor="pw-url">Website</label>
          <input
            id="pw-url"
            type="url"
            inputMode="url"
            value={url}
            placeholder="https://example.com"
            maxLength={2048}
            disabled={busy}
            autoCapitalize="none"
            spellCheck={false}
            onChange={(event) => setUrl(event.target.value)}
          />

          <label htmlFor="pw-username">Username</label>
          <input
            id="pw-username"
            value={username}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={200}
            disabled={busy}
            onChange={(event) => setUsername(event.target.value)}
          />

          <label htmlFor="pw-email">Email</label>
          <input
            id="pw-email"
            type="email"
            value={email}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={200}
            disabled={busy}
            onChange={(event) => setEmail(event.target.value)}
          />

          <label htmlFor="pw-password">Mật khẩu</label>
          <div className="password-field">
            <input
              id="pw-password"
              type={visible ? "text" : "password"}
              value={password}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              required
              disabled={busy}
              onChange={(event) => {
                setPassword(event.target.value);
              }}
            />

            <button
              type="button"
              className="icon-button"
              aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              onClick={() => setVisible(!visible)}
            >
              {visible
                ? <EyeOff size={18} />
                : <Eye size={18} />}
            </button>
          </div>

          <button type="button" className="secondary-button generator-toggle" onClick={() => setGeneratorOpen(!generatorOpen)} aria-expanded={generatorOpen}>
            {generatorOpen ? "Ẩn trình tạo mật khẩu" : "Mở trình tạo mật khẩu"}
          </button>
          {generatorOpen && <PasswordGeneratorPanel onUse={(value) => { setPassword(value); setGeneratorOpen(false); setVisible(false); }} />}

          <label htmlFor="pw-category">Danh mục</label>
          <input
            id="pw-category"
            list="password-category-options"
            value={category}
            maxLength={200}
            disabled={busy}
            onChange={(event) => setCategory(event.target.value)}
          />

          <datalist id="password-category-options">
            {SUGGESTED_CATEGORIES.map((value) => (
              <option key={value} value={value} />
            ))}
          </datalist>

          <label htmlFor="pw-project">Project</label>
          <input
            id="pw-project"
            list="password-project-options"
            value={project}
            maxLength={200}
            disabled={busy}
            onChange={(event) => setProject(event.target.value)}
          />

          <datalist id="password-project-options">
            {projects.map((value) => (
              <option key={value} value={value} />
            ))}
          </datalist>

          <label htmlFor="pw-tags">
            Tags (phân cách bằng dấu phẩy)
          </label>
          <input
            id="pw-tags"
            value={tags}
            maxLength={1200}
            disabled={busy}
            onChange={(event) => setTags(event.target.value)}
          />

          <label htmlFor="pw-totp">
            Tài khoản Authenticator liên kết
          </label>
          <select
            id="pw-totp"
            value={totpId}
            disabled={busy}
            onChange={(event) => setTotpId(event.target.value)}
          >
            <option value="">Không liên kết</option>

            {totpAccounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.issuer} — {account.account}
              </option>
            ))}
          </select>

          <label htmlFor="pw-notes">Ghi chú bảo mật</label>
          <textarea
            id="pw-notes"
            rows={3}
            value={notes}
            maxLength={8000}
            disabled={busy}
            onChange={(event) => setNotes(event.target.value)}
          />

          <label className="password-check">
            <input
              type="checkbox"
              checked={favorite}
              disabled={busy}
              onChange={(event) =>
                setFavorite(event.target.checked)
              }
            />
            Yêu thích
          </label>

          {error && (
            <p className="form-error" role="alert">{error}</p>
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
              <Save size={17} />
              Lưu mật khẩu
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
