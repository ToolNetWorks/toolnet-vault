"use client";

import {
  Search,
} from "lucide-react";
import { ImportExportShortcut } from "@/modules/import-export/components/import-export-shortcut";

import type {
  SshAuthMethod,
} from "@/core/vault/schema/types";

import {
  SSH_AUTH_METHODS,
  authMethodLabel,
} from "../utils/ssh-display";

import {
  SSH_PROVIDER_GROUPS,
  SSH_PROVIDER_PRESETS,
} from "../utils/ssh-providers";

import {
  RENEWAL_STATUSES,
  renewalLabel,
  type RenewalStatus,
} from "../utils/ssh-renewal";

import type {
  SshFilterState,
  SshSort,
} from "../utils/ssh-search";

const SORT_OPTIONS: { value: SshSort; label: string }[] = [
  { value: "title-asc", label: "Tên (A → Z)" },
  { value: "title-desc", label: "Tên (Z → A)" },
  { value: "created-desc", label: "Mới tạo nhất" },
  { value: "created-asc", label: "Cũ nhất" },
  { value: "updated-desc", label: "Cập nhật gần đây" },
  { value: "updated-asc", label: "Cập nhật lâu nhất" },
  { value: "renewal-asc", label: "Gia hạn sớm nhất" },
  { value: "renewal-desc", label: "Gia hạn muộn nhất" },
];

interface Props {
  filters: SshFilterState;
  providers: string[];
  projects: string[];
  regions: string[];
  operatingSystems: string[];
  shown: number;
  total: number;
  onChange: (filters: SshFilterState) => void;
}

export function SshFilters({
  filters,
  providers,
  projects,
  regions,
  operatingSystems,
  shown,
  total,
  onChange,
}: Props) {
  function patch(
    values: Partial<SshFilterState>,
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
            placeholder="Tên VPS, IP, host, provider..."
            aria-label="Tìm kiếm VPS"
            autoComplete="off"
            value={filters.query}
            onChange={(event) =>
              patch({ query: event.target.value })
            }
          />
        </div>

        <select
          className="filter-select"
          aria-label="Sắp xếp VPS"
          value={filters.sort}
          onChange={(event) =>
            patch({
              sort: event.target.value as SshSort,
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

      <div className="password-filters ssh-filters">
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
          aria-label="Lọc theo project"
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
          aria-label="Lọc theo region"
          value={filters.region}
          onChange={(event) =>
            patch({ region: event.target.value })
          }
        >
          <option value="all">Mọi region</option>
          {regions.map((region) => (
            <option key={region} value={region}>
              {region}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          aria-label="Lọc theo hệ điều hành"
          value={filters.operatingSystem}
          onChange={(event) =>
            patch({ operatingSystem: event.target.value })
          }
        >
          <option value="all">Mọi OS</option>
          {operatingSystems.map((os) => (
            <option key={os} value={os}>
              {os}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          aria-label="Lọc theo phương thức xác thực"
          value={filters.authMethod}
          onChange={(event) =>
            patch({
              authMethod: event.target.value as
                | "all"
                | SshAuthMethod,
            })
          }
        >
          <option value="all">Mọi xác thực</option>
          {SSH_AUTH_METHODS.map((method) => (
            <option key={method} value={method}>
              {authMethodLabel(method)}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          aria-label="Lọc theo trạng thái gia hạn"
          value={filters.renewal}
          onChange={(event) =>
            patch({
              renewal: event.target.value as
                | "all"
                | "expiring"
                | RenewalStatus,
            })
          }
        >
          <option value="all">Mọi gia hạn</option>
          <option value="expiring">Sắp hết hạn</option>
          {RENEWAL_STATUSES.map((status) => (
            <option key={status} value={status}>
              {renewalLabel(status)}
            </option>
          ))}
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

        <label className="password-check">
          <input
            type="checkbox"
            checked={filters.showHost}
            onChange={(event) =>
              patch({ showHost: event.target.checked })
            }
          />
          Hiện IP / Hostname
        </label>
      </div>

      <datalist id="ssh-provider-presets">
        {SSH_PROVIDER_GROUPS.map((group) => (
          <optgroup key={group} label={group}>
            {SSH_PROVIDER_PRESETS.filter(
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

      <div className="section-heading">
        <span>VPS & SSH</span>
        <span>{shown}/{total}</span>
      </div>
    </>
  );
}
