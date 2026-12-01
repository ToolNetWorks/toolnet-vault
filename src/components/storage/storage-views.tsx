"use client";

import { memo, type ReactNode } from "react";
import {
  ArrowUpDown,
  Box,
  Braces,
  ChevronRight,
  Clock3,
  Code2,
  FolderClosed,
  KeyRound,
  LifeBuoy,
  List,
  Search,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  StickyNote,
  Pin,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import type { StorageCategory, StorageRow, StorageType, StorageView } from "./storage-data";
import { STORAGE_CATEGORIES } from "./storage-data";
import { ProviderIcon } from "@/components/vault/provider-icon";

const CATEGORY_ICONS: Record<StorageType, LucideIcon> = {
  password: KeyRound,
  api_key: Code2,
  ssh: Server,
  environment: Braces,
  secure_note: StickyNote,
  recovery_codes: LifeBuoy,
  custom: Box,
};

export function StorageSearchBar({ query, onQuery, filterCount, onFilters, onClear, disabled = false }: {
  query: string;
  onQuery: (value: string) => void;
  filterCount: number;
  onFilters: () => void;
  onClear: () => void;
  disabled?: boolean;
}) {
  return <div className="storage-search-toolbar">
    <label className="storage-search">
      <Search size={18} aria-hidden="true" />
      <input
        type="search"
        value={query}
        disabled={disabled}
        aria-label="Tìm trong Vault Storage"
        placeholder="Tìm mục, nhà cung cấp, project…"
        onChange={(event) => onQuery(event.target.value)}
      />
      {query && <button type="button" className="storage-search-clear" aria-label="Xóa tìm kiếm" onClick={onClear}><X size={16} /></button>}
    </label>
    <button
      type="button"
      className="storage-filter-button"
      aria-label={filterCount ? `Bộ lọc và sắp xếp, ${filterCount} bộ lọc đang áp dụng` : "Bộ lọc và sắp xếp"}
      aria-haspopup="dialog"
      data-active={filterCount > 0}
      disabled={disabled}
      onClick={onFilters}
    >
      <SlidersHorizontal size={19} />
      {filterCount > 0 && <span className="storage-filter-count">{filterCount}</span>}
    </button>
  </div>;
}

export const StorageRows = memo(function StorageRows({ rows, onOpen, onAction }: {
  rows: readonly StorageRow[];
  onOpen: (row: StorageRow) => void;
  onAction: (row: StorageRow) => void;
}) {
  return <div className="storage-rows">
    {rows.map((row) => <StorageRowView key={row.id} row={row} onOpen={() => onOpen(row)} onAction={() => onAction(row)} />)}
  </div>;
});

function StorageRowView({ row, onOpen, onAction }: { row: StorageRow; onOpen: () => void; onAction: () => void }) {
  return <article className="storage-row">
    <button type="button" className="storage-row-open" aria-label={`Mở ${row.title}`} onClick={onOpen}>
      <StorageItemIcon row={row} />
      <span className="storage-row-main">
        <span className="storage-row-title">
          <strong>{row.title}</strong>
          {row.favorite && <Star size={13} className="storage-favorite-star" role="img" aria-label="Yêu thích" />}
          {row.pinned && <Pin size={12} className="storage-pinned-icon" role="img" aria-label="Đã ghim" />}
        </span>
        <span className="storage-row-meta">
          <span className="storage-row-meta-text">{row.metadata}</span>
          {row.has2fa && <span className="storage-2fa" title="Đã liên kết 2FA"><ShieldCheck size={12} aria-hidden="true" />2FA</span>}
          {row.sharedLabel && <span className="storage-shared" title={row.sharedLabel} aria-label={row.sharedLabel}><Users size={11} aria-hidden="true" />{row.sharedLabel}</span>}
          {row.recoveryStatus && <span className={`storage-row-status storage-row-status-${row.recoveryStatus}`}>{row.recoveryStatus === "exhausted" ? "Hết mã" : "Ít mã"}</span>}
          {(row.expiryStatus === "expired" || row.expiryStatus === "expiring") && <span className={`storage-row-status storage-row-status-${row.expiryStatus}`} title={row.expiryLabel}>{row.expiryStatus === "expired" ? "Đã hết hạn" : row.expiryKind === "renewal" ? "Sắp gia hạn" : "Sắp hết hạn"}</span>}
        </span>
      </span>
    </button>
    <button type="button" className="storage-row-menu" aria-label={`Thao tác với ${row.title}`} onClick={onAction}>
      <span aria-hidden="true">···</span>
    </button>
  </article>;
}

export function StorageItemIcon({ row }: { row: StorageRow }) {
  const Icon = CATEGORY_ICONS[row.type];
  return row.provider
    ? <ProviderIcon label={row.provider} mark={row.mark} />
    : <span className="service-monogram" aria-hidden="true"><Icon size={20} strokeWidth={1.8} /></span>;
}

export function StorageHome({ rows, favorites, recent, counts, recentCount, onOpenRow, onAction, onView, onAdd, onClearQuery, onClearFilters, filtersActive, query }: {
  rows: readonly StorageRow[];
  favorites: readonly StorageRow[];
  recent: readonly StorageRow[];
  counts: Record<StorageType, number>;
  recentCount: number;
  onOpenRow: (row: StorageRow) => void;
  onAction: (row: StorageRow) => void;
  onView: (view: StorageView) => void;
  onAdd: () => void;
  onClearQuery: () => void;
  onClearFilters: () => void;
  filtersActive: boolean;
  query: string;
}) {
  const total = rows.length;
  const unassigned = rows.filter((row) => row.projects.length === 0).length;
  const favoriteCount = rows.filter((row) => row.favorite).length;
  const searching = Boolean(query.trim()) || filtersActive;

  if (searching) {
    return <section className="storage-home-results" aria-label="Kết quả tìm kiếm">
      <div className="storage-list-meta"><span>{rows.length} kết quả</span><div className="storage-home-reset">{query && <button type="button" className="storage-text-button" onClick={onClearQuery}>Xóa tìm kiếm</button>}{filtersActive && <button type="button" className="storage-text-button" onClick={onClearFilters}>Xóa bộ lọc</button>}</div></div>
      {rows.length > 0
        ? <StorageRows rows={rows} onOpen={onOpenRow} onAction={onAction} />
        : <StorageEmpty icon={Search} title="Không tìm thấy mục" message="Thử từ khóa khác hoặc xóa bộ lọc." actionLabel="Xóa tìm kiếm và bộ lọc" onAction={() => { onClearQuery(); onClearFilters(); }} />}
    </section>;
  }

  if (!total) {
    return <StorageEmpty icon={KeyRound} title="Vault chưa có dữ liệu" message="Thêm mục đầu tiên để bắt đầu." actionLabel="Thêm mục" onAction={onAdd} />;
  }

  return <>
    <nav className="storage-quick-filters" aria-label="Lọc nhanh">
      <button type="button" onClick={() => onView("all")}><List size={16} aria-hidden="true" />Tất cả<span>{total}</span></button>
      <button type="button" onClick={() => onView("favorites")}><Star size={16} aria-hidden="true" />Yêu thích<span>{favoriteCount}</span></button>
      {recentCount > 0 && <button type="button" onClick={() => onView("recent")}><Clock3 size={16} aria-hidden="true" />Gần đây<span>{recentCount}</span></button>}
    </nav>

    {favorites.length > 0 && <section className="storage-section" aria-labelledby="storage-favorites-title">
      <StorageSectionHeading id="storage-favorites-title" title="Yêu thích" action={<button type="button" className="storage-text-button" onClick={() => onView("favorites")}>Xem tất cả</button>} />
      <StorageRows rows={favorites} onOpen={onOpenRow} onAction={onAction} />
    </section>}

    <section className="storage-section" aria-labelledby="storage-categories-title">
      <StorageSectionHeading id="storage-categories-title" title="Danh mục" />
      <div className="storage-category-list">
        {STORAGE_CATEGORIES.map((category) => <StorageCategoryRow key={category.type} category={category} count={counts[category.type]} onClick={() => onView(category.type)} />)}
      </div>
    </section>

    <button type="button" className="storage-shortcut-row" onClick={() => onView("unassigned")}>
      <span className="storage-category-icon"><FolderClosed size={19} aria-hidden="true" /></span>
      <span><strong>Chưa thuộc Project</strong><small>{unassigned} mục</small></span>
      <ChevronRight size={17} aria-hidden="true" />
    </button>

    {recent.length > 0 && <section className="storage-section" aria-labelledby="storage-recent-title">
      <StorageSectionHeading id="storage-recent-title" title="Gần đây" action={<button type="button" className="storage-text-button" onClick={() => onView("recent")}>Xem tất cả</button>} />
      <StorageRows rows={recent} onOpen={onOpenRow} onAction={onAction} />
    </section>}
  </>;
}

function StorageSectionHeading({ id, title, action }: { id: string; title: string; action?: ReactNode }) {
  return <div className="storage-section-heading">
    <h2 id={id}>{title}</h2>
    {action}
  </div>;
}

function StorageCategoryRow({ category, count, onClick }: { category: StorageCategory; count: number; onClick: () => void }) {
  const Icon = CATEGORY_ICONS[category.type];
  return <button type="button" className="storage-category-row" aria-label={`Mở ${category.label}, ${count} mục`} onClick={onClick}>
    <span className="storage-category-icon"><Icon size={19} strokeWidth={1.8} aria-hidden="true" /></span>
    <span className="storage-category-name">{category.label}</span>
    <span className="storage-category-count">{count}</span>
    <ChevronRight size={17} aria-hidden="true" />
  </button>;
}

export function StorageList({ rows, query, onQuery, onSearchClear, filterCount, onFilters, sortLabel, onSort, onOpenRow, onAction, empty }: {
  rows: readonly StorageRow[];
  query: string;
  onQuery: (value: string) => void;
  onSearchClear: () => void;
  filterCount: number;
  onFilters: () => void;
  sortLabel: string;
  onSort: () => void;
  onOpenRow: (row: StorageRow) => void;
  onAction: (row: StorageRow) => void;
  empty: ReactNode;
}) {
  return <>
    <StorageSearchBar query={query} onQuery={onQuery} filterCount={filterCount} onFilters={onFilters} onClear={onSearchClear} />
    <div className="storage-list-meta">
      <span>{rows.length} mục</span>
      <button type="button" className="storage-sort-button" onClick={onSort}><ArrowUpDown size={14} aria-hidden="true" />{sortLabel}</button>
    </div>
    {rows.length > 0 ? <StorageRows rows={rows} onOpen={onOpenRow} onAction={onAction} /> : empty}
  </>;
}

export function StorageEmpty({ icon: Icon, title, message, actionLabel, onAction, secondaryLabel, onSecondary }: {
  icon: LucideIcon;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  return <div className="storage-empty">
    <span className="storage-empty-icon"><Icon size={26} strokeWidth={1.6} aria-hidden="true" /></span>
    <h2>{title}</h2>
    <p>{message}</p>
    {(actionLabel || secondaryLabel) && <div className="storage-empty-actions">
      {actionLabel && onAction && <button type="button" className="storage-primary-button" onClick={onAction}>{actionLabel}</button>}
      {secondaryLabel && onSecondary && <button type="button" className="storage-text-button" onClick={onSecondary}>{secondaryLabel}</button>}
    </div>}
  </div>;
}
