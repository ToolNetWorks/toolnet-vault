"use client";

import type { CustomItem, SecureNoteItem, RecoveryCodesItem } from "@/core/vault/schema/types";

export interface ItemFilterState {
  query: string;
  category: string;
  project: string;
  provider: string;
  status: string;
  favorite: boolean;
  sort: string;
}
export const DEFAULT_ITEM_FILTERS: ItemFilterState = { query: "", category: "", project: "", provider: "", status: "", favorite: false, sort: "updated" };

export function SearchInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <input type="search" className="search-input" aria-label="Tìm kiếm metadata" placeholder="Tìm tiêu đề, danh mục, project, tags…" value={value} onChange={(e) => onChange(e.target.value)} />;
}

export function ItemFilters({ items, value, onChange, recovery = false }: { items: (SecureNoteItem | RecoveryCodesItem | CustomItem)[]; value: ItemFilterState; onChange: (value: ItemFilterState) => void; recovery?: boolean }) {
  const set = (patch: Partial<ItemFilterState>) => onChange({ ...value, ...patch });
  const options = (field: "category" | "project" | "provider") => [...new Set(items.map((item) => field === "provider" ? (item.type === "recovery_codes" ? item.provider ?? "" : "") : item[field]).filter(Boolean))].sort();
  return <div className="password-filters private-filters">
    <SearchInput value={value.query} onChange={(query) => set({ query })} />
    {(["category", "project", ...(recovery ? ["provider" as const] : [])] as const).map((field) => <select className="filter-select" aria-label={field} key={field} value={value[field]} onChange={(e) => set({ [field]: e.target.value })}>
      <option value="">{field === "category" ? "Mọi danh mục" : field === "project" ? "Mọi project" : "Mọi provider"}</option>
      {options(field).map((option) => <option key={option}>{option}</option>)}
    </select>)}
    {recovery && <select className="filter-select" aria-label="Số mã còn lại" value={value.status} onChange={(e) => set({ status: e.target.value })}>
      <option value="">Mọi trạng thái</option><option value="low">Còn ít mã (1–3)</option><option value="empty">Đã hết mã</option><option value="enough">Còn đủ mã</option>
    </select>}
    <select className="filter-select" aria-label="Sắp xếp" value={value.sort} onChange={(e) => set({ sort: e.target.value })}>
      <option value="updated">Ngày cập nhật</option><option value="created">Ngày tạo</option><option value="name">Tên A–Z</option><option value="favorite">Yêu thích</option>{!recovery && <option value="pinned">Được ghim</option>}
    </select>
    <label className="password-check"><input type="checkbox" checked={value.favorite} onChange={(e) => set({ favorite: e.target.checked })} />Yêu thích</label>
  </div>;
}
