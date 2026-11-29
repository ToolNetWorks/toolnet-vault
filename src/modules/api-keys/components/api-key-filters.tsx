"use client";

import {
  Search,
} from "lucide-react";
import { ImportExportShortcut } from "@/modules/import-export/components/import-export-shortcut";

import type {
  ItemEnvironment,
} from "@/core/vault/schema/types";

import {
  ENVIRONMENTS,
  environmentLabel,
} from "../utils/api-key-display";

import type {
  ApiKeyFilterState,
  ApiKeySort,
} from "../utils/api-key-search";

const SORT_OPTIONS: { value: ApiKeySort; label: string }[] = [
  { value: "title-asc", label: "Tên (A → Z)" },
  { value: "title-desc", label: "Tên (Z → A)" },
  { value: "created-desc", label: "Mới tạo nhất" },
  { value: "created-asc", label: "Cũ nhất" },
  { value: "updated-desc", label: "Cập nhật gần đây" },
  { value: "updated-asc", label: "Cập nhật lâu nhất" },
  { value: "expiration-asc", label: "Hết hạn sớm nhất" },
  { value: "expiration-desc", label: "Hết hạn muộn nhất" },
];

interface Props {
  filters: ApiKeyFilterState;
  providers: string[];
  projects: string[];
  shown: number;
  total: number;
  onChange: (filters: ApiKeyFilterState) => void;
}

export function ApiKeyFilters({
  filters,
  providers,
  projects,
  shown,
  total,
  onChange,
}: Props) {
  function patch(
    values: Partial<ApiKeyFilterState>,
  ): void {
    onChange({ ...filters, ...values });
  }

  return (
    <>
      <div className="toolbar password-toolbar">
        <div className="search-box">
          <Search size={18} aria-hidden="true" />

          <input
            type="search"
            placeholder="Tìm API Key, provider, project..."
            aria-label="Tìm kiếm API Key"
            autoComplete="off"
            value={filters.query}
            onChange={(event) =>
              patch({ query: event.target.value })
            }
          />
        </div>

        <select
          className="filter-select"
          aria-label="Sắp xếp API Key"
          value={filters.sort}
          onChange={(event) =>
            patch({
              sort: event.target.value as ApiKeySort,
            })
          }
        >
          {SORT_OPTIONS.map((option) => (
            <option
              key={option.value}
              value={option.value}
            >
              {option.label}
            </option>
          ))}
        </select>
        <ImportExportShortcut />
      </div>

      <div className="password-filters">
        <select
          className="filter-select"
          aria-label="Lọc theo provider"
          value={filters.provider}
          onChange={(event) =>
            patch({ provider: event.target.value })
          }
        >
          <option value="all">Mọi provider</option>
          {providers.map((provider) => (
            <option key={provider} value={provider}>
              {provider}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          aria-label="Lọc API Key theo project"
          value={filters.project}
          onChange={(event) =>
            patch({ project: event.target.value })
          }
        >
          <option value="all">Mọi project</option>
          {projects.map((project) => (
            <option key={project} value={project}>
              {project}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          aria-label="Lọc theo environment"
          value={filters.environment}
          onChange={(event) =>
            patch({
              environment: event.target.value as
                | "all"
                | ItemEnvironment,
            })
          }
        >
          <option value="all">Mọi environment</option>
          {ENVIRONMENTS.map((environment) => (
            <option
              key={environment}
              value={environment}
            >
              {environmentLabel(environment)}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          aria-label="Lọc theo hạn sử dụng"
          value={filters.expiration}
          onChange={(event) =>
            patch({
              expiration: event.target.value as
                | "all"
                | "expiring"
                | "expired",
            })
          }
        >
          <option value="all">Mọi trạng thái hạn</option>
          <option value="expiring">Sắp hết hạn</option>
          <option value="expired">Đã hết hạn</option>
        </select>

        <label className="password-check">
          <input
            type="checkbox"
            checked={filters.favoriteOnly}
            onChange={(event) =>
              patch({ favoriteOnly: event.target.checked })
            }
          />
          Yêu thích
        </label>
      </div>

      <div className="section-heading">
        <span>API Keys & Tokens</span>
        <span>{shown}/{total}</span>
      </div>
    </>
  );
}
