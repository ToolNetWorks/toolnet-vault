"use client";

import type { ReactNode } from "react";
import {
  ArrowUpRight,
  Box,
  Braces,
  Check,
  ChevronRight,
  Code2,
  Copy,
  CopyPlus,
  KeyRound,
  LifeBuoy,
  Link2,
  Pencil,
  Plus,
  Server,
  ShieldCheck,
  Star,
  StickyNote,
  Trash2,
  Users,
} from "lucide-react";
import type { Project, ServiceGroup, VaultItem, VaultItemType } from "@/core/vault/schema/types";
import { PrivateSheet } from "@/components/vault/private-item-ui";
import { StorageItemIcon } from "./storage-views";
import { ProjectFilterGroup } from "@/modules/projects/components/project-filter-group";
import {
  STORAGE_ADD_TYPES,
  STORAGE_CATEGORIES,
  STORAGE_SORT_OPTIONS,
  activeFilterCount,
  environmentLabel,
  type StorageFilters,
  type StorageRow,
  type StorageSort,
} from "./storage-data";

const ADD_ICONS: Record<VaultItemType, typeof KeyRound> = {
  password: KeyRound,
  totp: ShieldCheck,
  api_key: Code2,
  ssh: Server,
  environment: Braces,
  secure_note: StickyNote,
  recovery_codes: LifeBuoy,
  custom: Box,
};

export function StorageAddSheet({ canCreate, onSelect, onClose }: {
  canCreate: (type: VaultItemType) => boolean;
  onSelect: (type: VaultItemType) => void;
  onClose: () => void;
}) {
  return <PrivateSheet title="Thêm mục mới" className="storage-sheet storage-add-sheet" onClose={onClose}>
    <div className="storage-add-list">
      {STORAGE_ADD_TYPES.map((entry) => {
        const Icon = ADD_ICONS[entry.type];
        const disabled = !canCreate(entry.type);
        return <button type="button" className="storage-add-row" key={entry.type} disabled={disabled} onClick={() => onSelect(entry.type)}>
          <span className="storage-category-icon"><Icon size={19} strokeWidth={1.8} aria-hidden="true" /></span>
          <span><strong>{entry.label}</strong><small>{entry.description}</small></span>
          <Plus size={17} aria-hidden="true" />
        </button>;
      })}
    </div>
  </PrivateSheet>;
}

export interface StorageFilterOptions {
  projects: readonly Project[];
  groups: readonly ServiceGroup[];
  providers: readonly string[];
  categories: readonly string[];
  environments: readonly string[];
  showType: boolean;
  hasExpiry: boolean;
  expirySortLabel: string;
}

export function StorageFilterSheet({ filters, sort, options, onChange, onSort, onReset, onClose }: {
  filters: StorageFilters;
  sort: StorageSort;
  options: StorageFilterOptions;
  onChange: (filters: StorageFilters) => void;
  onSort: (sort: StorageSort) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const set = <K extends keyof StorageFilters>(key: K, value: StorageFilters[K]) => onChange({ ...filters, [key]: value });
  return <PrivateSheet
    title="Bộ lọc & sắp xếp"
    className="storage-sheet storage-filter-sheet"
    onClose={onClose}
    navigation={<header className="storage-sheet-header"><h2>Bộ lọc & sắp xếp</h2><button type="button" className="storage-sheet-done" onClick={onClose}>Xong</button></header>}
  >
    <div className="storage-filter-content">
      <div className="storage-filter-section storage-radio-group"><ProjectFilterGroup label="Sắp xếp" title="Sắp xếp" value={sort} options={STORAGE_SORT_OPTIONS.filter((option) => options.hasExpiry || option.value !== "expiry-asc").map((option) => option.value === "expiry-asc" ? { ...option, label: options.expirySortLabel } : option)} onChange={onSort} /></div>

      {options.showType && <label className="storage-field">Loại dữ liệu
        <select aria-label="Lọc loại dữ liệu" value={filters.type} onChange={(event) => set("type", event.target.value as VaultItemType | "all")}>
          <option value="all">Tất cả loại</option>
          {STORAGE_CATEGORIES.map((category) => <option key={category.type} value={category.type}>{category.label}</option>)}
        </select>
      </label>}

      {options.providers.length > 0 && <label className="storage-field">Nhà cung cấp
        <select aria-label="Lọc nhà cung cấp" value={filters.provider} onChange={(event) => set("provider", event.target.value)}>
          <option value="">Tất cả nhà cung cấp</option>
          {options.providers.map((provider) => <option key={provider} value={provider}>{provider}</option>)}
        </select>
      </label>}

      {options.projects.length > 0 && <label className="storage-field">Project
        <select aria-label="Lọc Project" value={filters.projectId} onChange={(event) => set("projectId", event.target.value)}>
          <option value="">Tất cả Project</option>
          {options.projects.map((project) => <option key={project.id} value={project.id}>{project.name}{project.archived ? " · Đã lưu trữ" : ""}</option>)}
        </select>
      </label>}

      {options.groups.length > 0 && <label className="storage-field">Nhóm dịch vụ
        <select aria-label="Lọc nhóm dịch vụ" value={filters.serviceGroupId} onChange={(event) => set("serviceGroupId", event.target.value)}>
          <option value="">Tất cả nhóm</option>
          {options.groups.map((group) => <option key={group.id} value={group.id}>{group.provider} · {group.name}</option>)}
        </select>
      </label>}

      {options.environments.length > 0 && <label className="storage-field">Môi trường
        <select aria-label="Lọc môi trường" value={filters.environment} onChange={(event) => set("environment", event.target.value as StorageFilters["environment"])}>
          <option value="">Tất cả môi trường</option>
          {options.environments.map((environment) => <option key={environment} value={environment}>{environmentLabel(environment as never)}</option>)}
        </select>
      </label>}

      {options.categories.length > 0 && <label className="storage-field">Danh mục
        <select aria-label="Lọc danh mục" value={filters.category} onChange={(event) => set("category", event.target.value)}>
          <option value="">Tất cả danh mục</option>
          {options.categories.map((category) => <option key={category} value={category}>{category}</option>)}
        </select>
      </label>}

      <div className="storage-filter-toggles">
        <StorageToggle label="Chỉ mục yêu thích" checked={filters.favorite} onChange={(value) => set("favorite", value)} />
        <StorageToggle label="Đang chia sẻ nhiều Project" checked={filters.shared} onChange={(value) => set("shared", value)} />
        <StorageToggle label="Chưa thuộc Project" checked={filters.unassigned} onChange={(value) => set("unassigned", value)} />
        {options.hasExpiry && <StorageToggle label="Sắp hết hạn hoặc gia hạn" checked={filters.expiring} onChange={(value) => set("expiring", value)} />}
        {options.hasExpiry && <StorageToggle label="Đã hết hạn" checked={filters.expired} onChange={(value) => set("expired", value)} />}
      </div>

      <button type="button" className="storage-text-button storage-filter-reset" disabled={!activeFilterCount(filters)} onClick={onReset}>Xóa bộ lọc</button>
    </div>
  </PrivateSheet>;
}

function StorageToggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <label className="storage-toggle-row">
    <span>{label}</span>
    <input type="checkbox" checked={checked} aria-label={label} onChange={(event) => onChange(event.target.checked)} />
  </label>;
}

export function StorageActionSheet({ row, copyLabel, copyFeedback, linksEnabled, busy, readOnly, error, onCopy, onView, onEdit, onFavorite, onMembership, onLink, onDuplicate, onDelete, onClose }: {
  row: StorageRow;
  copyLabel: string | null;
  copyFeedback: string;
  linksEnabled: boolean;
  busy: boolean;
  readOnly: boolean;
  error: string;
  onCopy: () => void;
  onView: () => void;
  onEdit: () => void;
  onFavorite: () => void;
  onMembership: () => void;
  onLink: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const disabled = busy || readOnly;
  return <PrivateSheet title="Thao tác với mục" className="storage-sheet storage-action-sheet" onClose={onClose} error={error}>
    <div className="storage-action-identity">
      <StorageItemIcon row={row} />
      <span><strong>{row.title}</strong><small>{row.service}</small></span>
    </div>
    <div className="storage-action-list">
      <StorageAction icon={<ArrowUpRight size={18} />} label="Xem chi tiết" onClick={onView} />
      {copyLabel && <StorageAction icon={<Copy size={18} />} label={`Sao chép ${copyLabel}`} onClick={onCopy} disabled={busy} feedback={copyFeedback} />}
      <StorageAction icon={<Pencil size={18} />} label="Chỉnh sửa" onClick={onEdit} disabled={disabled} />
      <StorageAction icon={<Star size={18} />} label={row.favorite ? "Bỏ yêu thích" : "Thêm vào yêu thích"} onClick={onFavorite} disabled={disabled} />
      <StorageAction icon={<Users size={18} />} label={row.projects.length ? "Project & nhóm dịch vụ" : "Thêm vào Project"} onClick={onMembership} disabled={readOnly} />
      {linksEnabled && <StorageAction icon={<Link2 size={18} />} label="Liên kết dữ liệu" onClick={onLink} disabled={disabled} />}
      <StorageAction icon={<CopyPlus size={18} />} label="Nhân bản" onClick={onDuplicate} disabled={disabled} />
    </div>
    <div className="storage-action-danger">
      <p>Xóa vĩnh viễn sẽ bỏ mục khỏi Vault và mọi Project.</p>
      <button type="button" className="storage-danger-button" disabled={disabled} onClick={onDelete}><Trash2 size={17} aria-hidden="true" />Xóa vĩnh viễn</button>
    </div>
  </PrivateSheet>;
}

function StorageAction({ icon, label, onClick, disabled = false, feedback = "" }: { icon: ReactNode; label: string; onClick: () => void; disabled?: boolean; feedback?: string }) {
  return <button type="button" className="storage-action" disabled={disabled} onClick={onClick}>
    <span className="storage-action-icon" aria-hidden="true">{icon}</span>
    <span>{label}</span>
    {feedback && <small role="status">{feedback}</small>}
  </button>;
}

export function StorageMembershipSheet({ item, projects, projectIds, groups, busy, readOnly, error, onToggleProject, onRemoveGroup, onOpenProject, onClose }: {
  item: VaultItem;
  projects: readonly Project[];
  projectIds: readonly string[];
  groups: readonly ServiceGroup[];
  busy: boolean;
  readOnly: boolean;
  error: string;
  onToggleProject: (project: Project, linked: boolean) => void;
  onRemoveGroup: (group: ServiceGroup) => void;
  onOpenProject: (project: Project) => void;
  onClose: () => void;
}) {
  const disabled = busy || readOnly;
  return <PrivateSheet title="Project & nhóm dịch vụ" className="storage-sheet storage-membership-sheet" onClose={onClose} error={error}>
    <p className="storage-membership-note">Thêm hoặc gỡ liên kết Project. Gỡ liên kết không xóa mục khỏi Vault.</p>
    <section className="storage-membership-section" aria-labelledby="storage-membership-projects">
      <h3 id="storage-membership-projects">Projects</h3>
      {projects.length > 0 ? <div className="storage-membership-list">
        {projects.map((project) => {
          const linked = projectIds.includes(project.id);
          return <div className="storage-membership-row" key={project.id}>
            <button type="button" className="storage-membership-toggle" role="checkbox" aria-checked={linked} aria-label={`${linked ? "Gỡ" : "Thêm"} ${item.title} ${linked ? "khỏi" : "vào"} ${project.name}`} disabled={disabled} onClick={() => onToggleProject(project, linked)}>
              <span className="storage-membership-check" data-checked={linked} aria-hidden="true">{linked && <Check size={13} />}</span>
              <span><strong>{project.name}</strong><small>{project.archived ? "Đã lưu trữ" : linked ? "Đang liên kết" : "Chưa liên kết"}</small></span>
            </button>
            <button type="button" className="storage-membership-open" aria-label={`Mở Project ${project.name}`} disabled={busy} onClick={() => onOpenProject(project)}><ChevronRight size={17} /></button>
          </div>;
        })}
      </div> : <p className="storage-muted">Chưa có Project.</p>}
    </section>
    {groups.length > 0 && <section className="storage-membership-section" aria-labelledby="storage-membership-groups">
      <h3 id="storage-membership-groups">Nhóm dịch vụ</h3>
      <p className="storage-muted">Gỡ khỏi nhóm chỉ bỏ liên kết nhóm; các Project hiện tại được giữ nguyên.</p>
      <div className="storage-membership-list">
        {groups.map((group) => <div className="storage-membership-row" key={group.id}>
          <span className="storage-membership-group"><strong>{group.name}</strong><small>{group.provider} · {group.projectIds.length} projects</small></span>
          <button type="button" className="storage-membership-remove" disabled={disabled} onClick={() => onRemoveGroup(group)}>Gỡ khỏi nhóm</button>
        </div>)}
      </div>
    </section>}
    <button type="button" className="storage-text-button storage-sheet-close" onClick={onClose}>Đóng</button>
  </PrivateSheet>;
}
