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

import {
  validateVaultItem,
} from "@/core/vault/data";
import { useCloseOnBackground } from "@/components/vault/private-item-ui";
import { PasswordGeneratorPanel } from "@/modules/password-generator";

import type {
  ApiKeyAuthorizationType,
  ItemEnvironment,
} from "@/core/vault/schema/types";

import {
  safeWebUrl,
} from "@/modules/passwords/utils/password-display";

import {
  PROVIDER_GROUPS,
  PROVIDER_PRESETS,
  providerSuggestion,
} from "../utils/providers";

import {
  ENVIRONMENTS,
  type ApiKeyItemInput,
} from "../utils/api-key-display";

const AUTH_TYPES: readonly ApiKeyAuthorizationType[] = [
  "bearer",
  "basic",
  "header",
  "query",
  "none",
  "custom",
];

function emptyInput(): ApiKeyItemInput {
  return {
    type: "api_key",
    title: "",
    provider: "",
    keyName: "",
    apiKey: "",
    accessToken: "",
    refreshToken: "",
    clientId: "",
    clientSecret: "",
    organizationId: "",
    accountId: "",
    baseUrl: "",
    endpoint: "",
    environment: "development",
    authorizationType: "bearer",
    scopes: "",
    issuedAt: "",
    expirationDate: "",
    notes: "",
    category: "",
    project: "",
    tags: [],
    favorite: false,
    manuallyManaged: false,
  };
}

interface Props {
  initial?: ApiKeyItemInput;
  projects: string[];
  busy: boolean;
  onClose: () => void;
  onSave: (input: ApiKeyItemInput) => Promise<void>;
}

export function ApiKeyForm({
  initial,
  projects,
  busy,
  onClose,
  onSave,
}: Props) {
  const [form, setForm] =
    useState<ApiKeyItemInput>(
      initial ?? emptyInput(),
    );
  const [tags, setTags] = useState(
    initial?.tags.join(", ") ?? "",
  );
  const [visible, setVisible] = useState(false);
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [error, setError] = useState("");
  useCloseOnBackground(onClose);

  function set<K extends keyof ApiKeyItemInput>(
    field: K,
    value: ApiKeyItemInput[K],
  ): void {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function changeProvider(value: string): void {
    const suggestion = providerSuggestion(value);
    setForm((current) => ({
      ...current,
      provider: value,
      baseUrl:
        current.baseUrl || suggestion.baseUrl,
      authorizationType:
        current.authorizationType === "bearer"
          ? suggestion.authorizationType ?? "bearer"
          : current.authorizationType,
    }));
  }

  async function submit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (busy) return;

    setError("");

    for (const url of [form.baseUrl, form.endpoint]) {
      if (url && !safeWebUrl(url)) {
        setError(
          "Base URL và Endpoint chỉ hỗ trợ http/https không kèm userinfo.",
        );
        return;
      }
    }

    const input: ApiKeyItemInput = {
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
          : "Không thể lưu API Key.",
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
        aria-labelledby="api-key-form-title"
      >
        <div className="editor-heading">
          <h2 id="api-key-form-title">
            {initial ? "Chỉnh sửa API Key" : "Thêm API Key"}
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
          <label htmlFor="ak-title">Tên hiển thị</label>
          <input
            id="ak-title"
            value={form.title}
            placeholder="ToolNet API production"
            required
            maxLength={200}
            disabled={busy}
            onChange={(event) =>
              set("title", event.target.value)
            }
          />

          <label htmlFor="ak-provider">Provider</label>
          <input
            id="ak-provider"
            list="api-provider-options"
            value={form.provider}
            placeholder="OpenAI hoặc tên tùy chỉnh"
            required
            maxLength={200}
            disabled={busy}
            onChange={(event) =>
              changeProvider(event.target.value)
            }
          />

          <datalist id="api-provider-options">
            {PROVIDER_GROUPS.map((group) => (
              <optgroup key={group} label={group}>
                {PROVIDER_PRESETS.filter(
                  (preset) => preset.group === group,
                ).map((preset) => (
                  <option
                    key={preset.name}
                    value={preset.name}
                  />
                ))}
              </optgroup>
            ))}
          </datalist>

          <label htmlFor="ak-key-name">Key name</label>
          <input
            id="ak-key-name"
            value={form.keyName}
            placeholder="production-key"
            required
            maxLength={200}
            disabled={busy}
            onChange={(event) =>
              set("keyName", event.target.value)
            }
          />

          <label htmlFor="ak-api-key">API Key</label>
          <div className="password-field secret-textarea">
            <textarea
              id="ak-api-key"
              rows={visible ? 4 : 1}
              value={form.apiKey}
              required
              disabled={busy}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className={
                visible ? "secret-visible" : "secret-hidden"
              }
              onChange={(event) =>
                set("apiKey", event.target.value)
              }
            />

            <button
              type="button"
              className="icon-button"
              aria-label={visible ? "Ẩn API Key" : "Hiện API Key"}
              onClick={() => setVisible(!visible)}
            >
              {visible
                ? <EyeOff size={18} />
                : <Eye size={18} />}
            </button>
          </div>

          <button type="button" className="secondary-button generator-toggle" aria-expanded={generatorOpen} onClick={() => setGeneratorOpen(!generatorOpen)}>{generatorOpen ? "Ẩn trình tạo token" : "Tạo API secret"}</button>
          {generatorOpen && <PasswordGeneratorPanel onUse={(value) => { set("apiKey", value); setGeneratorOpen(false); setVisible(false); }} />}

          <label htmlFor="ak-access-token">
            Access Token
          </label>
          <textarea
            id="ak-access-token"
            rows={2}
            value={form.accessToken ?? ""}
            disabled={busy}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) =>
              set("accessToken", event.target.value)
            }
          />

          <label htmlFor="ak-refresh-token">
            Refresh Token
          </label>
          <textarea
            id="ak-refresh-token"
            rows={2}
            value={form.refreshToken ?? ""}
            disabled={busy}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) =>
              set("refreshToken", event.target.value)
            }
          />

          <label htmlFor="ak-client-id">Client ID</label>
          <input
            id="ak-client-id"
            value={form.clientId ?? ""}
            disabled={busy}
            onChange={(event) =>
              set("clientId", event.target.value)
            }
          />

          <label htmlFor="ak-client-secret">
            Client Secret
          </label>
          <textarea
            id="ak-client-secret"
            rows={2}
            value={form.clientSecret ?? ""}
            disabled={busy}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) =>
              set("clientSecret", event.target.value)
            }
          />

          <label htmlFor="ak-organization-id">
            Organization ID
          </label>
          <input
            id="ak-organization-id"
            value={form.organizationId ?? ""}
            disabled={busy}
            onChange={(event) =>
              set("organizationId", event.target.value)
            }
          />

          <label htmlFor="ak-account-id">Account ID</label>
          <input
            id="ak-account-id"
            value={form.accountId ?? ""}
            disabled={busy}
            onChange={(event) =>
              set("accountId", event.target.value)
            }
          />

          <label htmlFor="ak-base-url">Base URL</label>
          <input
            id="ak-base-url"
            type="url"
            value={form.baseUrl ?? ""}
            disabled={busy}
            onChange={(event) =>
              set("baseUrl", event.target.value)
            }
          />

          <label htmlFor="ak-endpoint">API Endpoint</label>
          <input
            id="ak-endpoint"
            type="url"
            value={form.endpoint ?? ""}
            disabled={busy}
            onChange={(event) =>
              set("endpoint", event.target.value)
            }
          />

          <label htmlFor="ak-environment">
            Environment
          </label>
          <select
            id="ak-environment"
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
                {environment}
              </option>
            ))}
          </select>

          <label htmlFor="ak-auth-type">
            Authorization type
          </label>
          <select
            id="ak-auth-type"
            value={form.authorizationType ?? "bearer"}
            disabled={busy}
            onChange={(event) =>
              set(
                "authorizationType",
                event.target.value as ApiKeyAuthorizationType,
              )
            }
          >
            {AUTH_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>

          <label htmlFor="ak-scopes">
            Scopes / Permissions
          </label>
          <textarea
            id="ak-scopes"
            rows={2}
            value={form.scopes ?? ""}
            disabled={busy}
            onChange={(event) =>
              set("scopes", event.target.value)
            }
          />

          <label htmlFor="ak-issued">Ngày cấp</label>
          <input
            id="ak-issued"
            type="date"
            value={form.issuedAt ?? ""}
            disabled={busy}
            onChange={(event) =>
              set("issuedAt", event.target.value)
            }
          />

          <label htmlFor="ak-expiration">
            Ngày hết hạn
          </label>
          <input
            id="ak-expiration"
            type="date"
            value={form.expirationDate ?? ""}
            disabled={busy}
            onChange={(event) =>
              set("expirationDate", event.target.value)
            }
          />

          <label htmlFor="ak-category">Danh mục</label>
          <input
            id="ak-category"
            value={form.category}
            maxLength={200}
            disabled={busy}
            onChange={(event) =>
              set("category", event.target.value)
            }
          />

          <label htmlFor="ak-project">Project</label>
          <input
            id="ak-project"
            list="api-project-options"
            value={form.project}
            maxLength={200}
            disabled={busy}
            onChange={(event) =>
              set("project", event.target.value)
            }
          />

          <datalist id="api-project-options">
            {projects.map((project) => (
              <option key={project} value={project} />
            ))}
          </datalist>

          <label htmlFor="ak-tags">
            Tags (phân cách bằng dấu phẩy)
          </label>
          <input
            id="ak-tags"
            value={tags}
            maxLength={1200}
            disabled={busy}
            onChange={(event) =>
              setTags(event.target.value)
            }
          />

          <label htmlFor="ak-notes">Ghi chú bảo mật</label>
          <textarea
            id="ak-notes"
            rows={3}
            value={form.notes ?? ""}
            disabled={busy}
            onChange={(event) =>
              set("notes", event.target.value)
            }
          />

          <label className="password-check">
            <input
              type="checkbox"
              checked={form.favorite}
              disabled={busy}
              onChange={(event) =>
                set("favorite", event.target.checked)
              }
            />
            Yêu thích
          </label>

          <label className="password-check">
            <input
              type="checkbox"
              checked={form.manuallyManaged ?? false}
              disabled={busy}
              onChange={(event) =>
                set("manuallyManaged", event.target.checked)
              }
            />
            Quản lý thủ công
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
              Lưu API Key
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
