"use client";

import {
  Search,
} from "lucide-react";
import { ImportExportShortcut } from "@/modules/import-export/components/import-export-shortcut";

import type {
  PasswordFilterState,
  PasswordSort,
} from "../utils/password-search";

interface Props {
  filters: PasswordFilterState;
  categories: string[];
  projects: string[];
  shown: number;
  total: number;
  onChange: (filters: PasswordFilterState) => void;
}

const SORT_OPTIONS: { value: PasswordSort; label: string }[] = [
  { value: "title-asc", label: "Tên (A → Z)" },
  { value: "title-desc", label: "Tên (Z → A)" },
  { value: "created-desc", label: "Mới tạo nhất" },
  { value: "created-asc", label: "Cũ nhất" },
  { value: "updated-desc", label: "Cập nhật gần đây" },
  { value: "updated-asc", label: "Cập nhật lâu nhất" },
];

export function PasswordFilters({
  filters,
  categories,
  projects,
  shown,
  total,
  onChange,
}: Props) {
  function patch(
    values: Partial<PasswordFilterState>,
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
            placeholder="Tìm dịch vụ, người dùng, email..."
            aria-label="Tìm kiếm mật khẩu"
            autoComplete="off"
            value={filters.query}
            onChange={(event) =>
              patch({ query: event.target.value })
            }
          />
        </div>

        <select
          className="filter-select"
          aria-label="Sắp xếp mật khẩu"
          value={filters.sort}
          onChange={(event) =>
            patch({
              sort: event.target.value as PasswordSort,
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
          aria-label="Lọc theo danh mục"
          value={filters.category}
          onChange={(event) =>
            patch({ category: event.target.value })
          }
        >
          <option value="all">Tất cả danh mục</option>

          {categories.map((category) => (
            <option key={category} value={category}>
              {category}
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
          <option value="all">Tất cả project</option>

          {projects.map((project) => (
            <option key={project} value={project}>
              {project}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          aria-label="Lọc theo liên kết 2FA"
          value={filters.totp}
          onChange={(event) =>
            patch({
              totp: event.target.value as
                | "all"
                | "linked"
                | "unlinked",
            })
          }
        >
          <option value="all">Mọi liên kết 2FA</option>
          <option value="linked">Có liên kết 2FA</option>
          <option value="unlinked">
            Chưa liên kết 2FA
          </option>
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
        <span>Mật khẩu</span>
        <span>{shown}/{total}</span>
      </div>
    </>
  );
}
