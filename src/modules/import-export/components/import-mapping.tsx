"use client";

import { VAULT_ITEM_TYPES } from "@/core/vault/schema/types";
import type { VaultItemType } from "@/core/vault/schema/types";

import type { CustomColumnMapping } from "../adapters";

const TARGET_FIELDS: Record<VaultItemType, readonly string[]> = {
  password: ["title", "serviceName", "username", "email", "password", "websiteUrl", "notes", "category", "project", "tags", "favorite"],
  totp: ["title", "issuer", "account", "secret", "algorithm", "digits", "period", "category", "project"],
  api_key: ["title", "provider", "keyName", "apiKey", "accessToken", "environment", "baseUrl", "notes", "category", "project"],
  ssh: ["title", "serverName", "host", "port", "username", "password", "privateKey", "passphrase", "provider", "notes", "category", "project"],
  environment: ["title", "projectName", "environment", "filename", "rawContent", "serviceName", "relativePath", "notes", "category", "project"],
  secure_note: ["title", "content", "format", "category", "project"],
  recovery_codes: ["title", "service", "account", "codes", "notes", "category", "project"],
  custom: ["title", "fields", "notes", "description", "category", "project"],
};

interface Props {
  headers: readonly string[];
  mapping: CustomColumnMapping;
  onChange: (mapping: CustomColumnMapping) => void;
  onApply: () => void;
  onBack: () => void;
  busy: boolean;
}

export function ImportMapping({ headers, mapping, onChange, onApply, onBack, busy }: Props) {
  const targets = TARGET_FIELDS[mapping.targetType === "unsupported" ? "password" : mapping.targetType];

  return (
    <div className="ie-step">
      <p className="form-help">
        Ánh xạ thủ công từng cột nguồn sang trường đích. Giá trị thực của cột không được lưu cấu hình.
      </p>

      <div className="ie-mapping-row">
        <label htmlFor="ie-target-type">Loại item đích</label>
        <select
          id="ie-target-type"
          className="filter-select"
          value={mapping.targetType}
          onChange={(event) =>
            onChange({
              ...mapping,
              targetType: event.target.value as VaultItemType | "unsupported",
              columns: {},
            })
          }
        >
          {VAULT_ITEM_TYPES.map((type) => (
            <option key={type} value={type}>{type}</option>
          ))}
          <option value="unsupported">Không nhập</option>
        </select>
      </div>

      <div className="ie-mapping-row">
        <label htmlFor="ie-default-category">Danh mục mặc định</label>
        <input
          id="ie-default-category"
          value={mapping.defaultCategory ?? ""}
          onChange={(event) => onChange({ ...mapping, defaultCategory: event.target.value })}
        />
      </div>

      <div className="ie-mapping-row">
        <label htmlFor="ie-default-project">Project mặc định</label>
        <input
          id="ie-default-project"
          value={mapping.defaultProject ?? ""}
          onChange={(event) => onChange({ ...mapping, defaultProject: event.target.value })}
        />
      </div>

      <div className="ie-mapping-table">
        {headers.map((header) => (
          <div key={header} className="ie-mapping-row">
            <span className="ie-mapping-source">{header || "(cột trống)"}</span>
            <select
              className="filter-select"
              aria-label={`Ánh xạ cột ${header}`}
              value={mapping.columns[header] ?? "__ignore__"}
              onChange={(event) =>
                onChange({
                  ...mapping,
                  columns: { ...mapping.columns, [header]: event.target.value },
                })
              }
            >
              <option value="__ignore__">Bỏ qua cột</option>
              {targets.map((field) => (
                <option key={field} value={field}>{field}</option>
              ))}
            </select>
          </div>
        ))}
      </div>

      <div className="wizard-actions">
        <button type="button" className="secondary-button" onClick={onBack} disabled={busy}>Quay lại</button>
        <button type="button" className="primary-button" onClick={onApply} disabled={busy}>Dùng ánh xạ này</button>
      </div>
    </div>
  );
}
