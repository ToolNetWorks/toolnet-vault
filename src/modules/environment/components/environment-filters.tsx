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
} from "../utils/env-display";

import type {
  EnvironmentFilterState,
  EnvironmentSort,
} from "../utils/env-search";

const SORT_OPTIONS: {
  value: EnvironmentSort;
  label: string;
}[] = [
  { value: "title-asc", label: "Tên (A → Z)" },
  { value: "title-desc", label: "Tên (Z → A)" },
  { value: "created-desc", label: "Mới tạo nhất" },
  { value: "created-asc", label: "Cũ nhất" },
  { value: "updated-desc", label: "Cập nhật gần đây" },
  { value: "updated-asc", label: "Cập nhật lâu nhất" },
  { value: "variables-desc", label: "Nhiều biến nhất" },
  { value: "variables-asc", label: "Ít biến nhất" },
];

interface Props {
  filters: EnvironmentFilterState;
  projects: string[];
  services: string[];
  shown: number;
  total: number;
  onChange: (filters: EnvironmentFilterState) => void;
}

export function EnvironmentFilters({
  filters,
  projects,
  services,
  shown,
  total,
  onChange,
}: Props) {
  function patch(
    values: Partial<EnvironmentFilterState>,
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
            placeholder="Project, service, filename, KEY..."
            aria-label="Tìm kiếm ENV"
            autoComplete="off"
            value={filters.query}
            onChange={(event) =>
              patch({ query: event.target.value })
            }
          />
        </div>

        <select
          className="filter-select"
          aria-label="Sắp xếp ENV"
          value={filters.sort}
          onChange={(event) =>
            patch({
              sort: event.target.value as EnvironmentSort,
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
          aria-label="Lọc theo service"
          value={filters.service}
          onChange={(event) =>
            patch({ service: event.target.value })
          }
        >
          <option value="all">Mọi service</option>
          {services.map((service) => (
            <option key={service} value={service}>
              {service}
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
            checked={filters.duplicatesOnly}
            onChange={(event) =>
              patch({ duplicatesOnly: event.target.checked })
            }
          />
          Có duplicate keys
        </label>

        <label className="password-check">
          <input
            type="checkbox"
            checked={filters.warningsOnly}
            onChange={(event) =>
              patch({ warningsOnly: event.target.checked })
            }
          />
          Có cảnh báo
        </label>
      </div>

      <div className="section-heading">
        <span>Environment Variables</span>
        <span>{shown}/{total}</span>
      </div>
    </>
  );
}
