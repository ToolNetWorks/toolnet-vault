"use client";
import { useRelatedProvider } from "@/components/vault/link-context";
import { ProjectField, ProjectFormContext } from "@/components/vault/project-form-context";

import {
  useContext,
  useState,
  type FormEvent,
} from "react";

import {
  Eye,
  EyeOff,
  Save,
  X,
} from "lucide-react";

import {
  validateVaultItem,
} from "@/core/vault/data";

import type {
  EnvironmentItem,
  ItemEnvironment,
} from "@/core/vault/schema/types";

import {
  SUGGESTED_CATEGORIES,
} from "@/modules/passwords/utils/password-display";

import {
  EnvironmentImport,
} from "./environment-import";

import {
  ENVIRONMENTS,
  environmentLabel,
  type EnvironmentItemInput,
} from "../utils/env-display";

import {
  ENV_FILENAME_PRESETS,
  isValidEnvFilename,
  isValidRelativePath,
} from "../utils/env-filename";

import {
  parseEnv,
} from "../utils/env-parser";

import {
  validateEnv,
} from "../utils/env-validation";

import {
  environmentProjects,
} from "../utils/env-search";

interface Props {
  initial?: EnvironmentItemInput;
  items: EnvironmentItem[];
  busy: boolean;
  canUse: () => boolean;
  onClose: () => void;
  onSave: (input: EnvironmentItemInput) => Promise<void>;
}

export function EnvironmentForm({
  initial,
  items,
  busy,
  canUse,
  onClose,
  onSave,
}: Props) {
  const relatedProvider = useRelatedProvider();
  const workspaceProject = useContext(ProjectFormContext);
  const [form, setForm] =
    useState<EnvironmentItemInput>(
      initial ?? {
        type: "environment",
        title: "",
        projectName: workspaceProject ?? "",
        serviceName: relatedProvider,
        environment: "development",
        filename: ".env",
        relativePath: "",
        rawContent: "",
        notes: "",
        category: "",
        project: "",
        tags: [],
        favorite: false,
      },
    );
  const [tags, setTags] = useState(
    initial?.tags.join(", ") ?? "",
  );
  const [showRaw, setShowRaw] = useState(false);
  const [error, setError] = useState("");

  const parsed = parseEnv(form.rawContent);
  const validation = validateEnv(parsed);

  function set<K extends keyof EnvironmentItemInput>(
    field: K,
    value: EnvironmentItemInput[K],
  ): void {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  async function submit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    if (busy || !canUse()) return;

    setError("");

    if (!isValidEnvFilename(form.filename)) {
      setError(
        "Tên file ENV không hợp lệ hoặc chứa đường dẫn.",
      );
      return;
    }

    if (!isValidRelativePath(form.relativePath ?? "")) {
      setError(
        "Đường dẫn tương đối không hợp lệ.",
      );
      return;
    }

    if (validation.errors > 0) {
      setError(
        "Nội dung ENV có lỗi. Hãy mở Raw Editor để sửa trước khi lưu.",
      );
      return;
    }

    const input: EnvironmentItemInput = {
      ...form,
      tags: tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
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
          : "Không thể lưu file ENV.",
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
        aria-labelledby="environment-form-title"
      >
        <div className="editor-heading">
          <h2 id="environment-form-title">
            {initial ? "Chỉnh sửa ENV" : "Thêm ENV"}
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
          className="vault-form password-form env-form"
          autoComplete="off"
          onSubmit={submit}
        >
          <section className="env-form-section">
            <h3>Thông tin file</h3>

            <label htmlFor="env-title">Tên hiển thị</label>
            <input
              id="env-title"
              value={form.title}
              placeholder="ToolNet API — Production"
              required
              maxLength={200}
              disabled={busy}
              onChange={(event) =>
                set("title", event.target.value)
              }
            />

            <label htmlFor="env-project-name">
              Project name
            </label>
            <input
              id="env-project-name"
              list="env-project-options"
              value={form.projectName}
              placeholder="ToolNet API"
              required
              maxLength={200}
              disabled={busy}
              onChange={(event) =>
                set("projectName", event.target.value)
              }
            />

            <datalist id="env-project-options">
              {environmentProjects(items).map(
                (project) => (
                  <option
                    key={project}
                    value={project}
                  />
                ),
              )}
            </datalist>

            <label htmlFor="env-service-name">
              Service name
            </label>
            <input
              id="env-service-name"
              value={form.serviceName ?? ""}
              placeholder="backend"
              maxLength={200}
              disabled={busy}
              onChange={(event) =>
                set("serviceName", event.target.value)
              }
            />

            <label htmlFor="env-environment">
              Environment
            </label>
            <select
              id="env-environment"
              value={form.environment}
              disabled={busy}
              onChange={(event) =>
                set(
                  "environment",
                  event.target.value as ItemEnvironment,
                )
              }
            >
              {ENVIRONMENTS.map((environment) => (
                <option
                  key={environment}
                  value={environment}
                >
                  {environmentLabel(environment)}
                </option>
              ))}
            </select>

            <label htmlFor="env-filename">Filename</label>
            <input
              id="env-filename"
              list="env-filename-options"
              value={form.filename}
              required
              maxLength={200}
              disabled={busy}
              onChange={(event) =>
                set("filename", event.target.value)
              }
            />

            <datalist id="env-filename-options">
              {ENV_FILENAME_PRESETS.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>

            <label htmlFor="env-relative-path">
              Relative file path (tùy chọn)
            </label>
            <input
              id="env-relative-path"
              value={form.relativePath ?? ""}
              placeholder="backend/.env.production"
              disabled={busy}
              onChange={(event) =>
                set("relativePath", event.target.value)
              }
            />
          </section>

          <section className="env-form-section">
            <h3>Nội dung ENV</h3>

            <EnvironmentImport
              busy={busy}
              canUse={canUse}
              onApply={(raw) =>
                set("rawContent", raw)
              }
            />

            <label htmlFor="env-raw-content">
              Raw content
            </label>
            <div className="password-field secret-textarea">
              <textarea
                id="env-raw-content"
                rows={showRaw ? 8 : 2}
                value={form.rawContent}
                disabled={busy}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className={`env-monospace ${
                  showRaw ? "secret-visible" : "secret-hidden"
                }`}
                onChange={(event) =>
                  set("rawContent", event.target.value)
                }
              />

              <button
                type="button"
                className="icon-button"
                aria-label={
                  showRaw
                    ? "Ẩn nội dung ENV"
                    : "Hiện nội dung ENV"
                }
                disabled={busy}
                onClick={() => setShowRaw(!showRaw)}
              >
                {showRaw
                  ? <EyeOff size={18} />
                  : <Eye size={18} />}
              </button>
            </div>

            <p className="form-help">
              {parsed.variables.length} biến ·{" "}
              {validation.errors} lỗi ·{" "}
              {validation.warnings} cảnh báo · rawContent là
              nguồn dữ liệu duy nhất, không lưu bản sao biến.
            </p>
          </section>

          <section className="env-form-section">
            <h3>Project & Notes</h3>

            <label htmlFor="env-category">Danh mục</label>
            <input
              id="env-category"
              list="env-category-options"
              value={form.category}
              maxLength={200}
              disabled={busy}
              onChange={(event) =>
                set("category", event.target.value)
              }
            />

            <datalist id="env-category-options">
              {SUGGESTED_CATEGORIES.map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>

            <ProjectField id="env-project" value={form.project} disabled={busy} onChange={(project) => set("project", project)} />

            <label htmlFor="env-tags">
              Tags (phân cách bằng dấu phẩy)
            </label>
            <input
              id="env-tags"
              value={tags}
              maxLength={1200}
              disabled={busy}
              onChange={(event) =>
                setTags(event.target.value)
              }
            />

            <label htmlFor="env-notes">Ghi chú bảo mật</label>
            <textarea
              id="env-notes"
              rows={3}
              value={form.notes}
              disabled={busy}
              onChange={(event) =>
                set("notes", event.target.value)
              }
            />

            <label className="password-check">
              <input
                id="env-favorite"
                type="checkbox"
                checked={form.favorite}
                disabled={busy}
                onChange={(event) =>
                  set("favorite", event.target.checked)
                }
              />
              Yêu thích
            </label>
          </section>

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
              Lưu ENV
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
