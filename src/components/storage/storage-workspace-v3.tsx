"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, Plus, Search, Star, FolderClosed, Clock3, KeyRound } from "lucide-react";
import type { useVault } from "@/core/vault/use-vault";
import type { NewVaultItem, VaultDataV3, VaultItem, VaultItemType } from "@/core/vault/schema/types";
import type { NavigationTarget } from "@/components/layout/vault-navigation";
import { canQuickCreate } from "@/components/layout/vault-navigation";
import { useCloseOnBackground } from "@/components/vault/private-item-ui";
import { GlobalSearchButton } from "@/components/vault/global-search-button";
import { ProjectItem } from "@/modules/projects/components/project-item";
import {
  DEFAULT_STORAGE_FILTERS,
  STORAGE_CATEGORIES,
  STORAGE_SORT_OPTIONS,
  STORAGE_TYPES,
  activeFilterCount,
  buildStorageRows,
  copyFieldForItem,
  countStorageByType,
  defaultSortFor,
  filterStorageRows,
  isStorageType,
  searchStorageRows,
  sortStorageRows,
  storageViewRows,
  type StorageFilters,
  type StorageRow,
  type StorageSort,
  type StorageView,
} from "./storage-data";
import { StorageHome, StorageList, StorageEmpty, StorageSearchBar } from "./storage-views";
import { StorageActionSheet, StorageAddSheet, StorageFilterSheet, StorageMembershipSheet } from "./storage-sheets";
import "./storage.css";

interface SelectedItem {
  type: VaultItemType;
  projectId?: string;
  itemId?: string;
  startEditing?: boolean;
  initialGenerator?: boolean;
  intent?: "links";
}

interface InitialState {
  view: StorageView;
  sort: StorageSort;
  selected: SelectedItem | null;
}

const NO_RECENT_IDS: readonly string[] = [];

function initialState(data: VaultDataV3, target?: NavigationTarget | null): InitialState {
  if (!target) return { view: "home", sort: "updated-desc", selected: null };
  const item = target.itemId ? data.items.find((entry) => entry.id === target.itemId) : undefined;
  const type = item?.type ?? target.module;
  if (!type || type === "totp" || !isStorageType(type)) return { view: "home", sort: "updated-desc", selected: null };
  if (item) return { view: type, sort: defaultSortFor(type), selected: { type: item.type, itemId: item.id } };
  if (target.action) {
    return {
      view: type,
      sort: defaultSortFor(type),
      selected: { type, startEditing: true, initialGenerator: target.action === "generate" },
    };
  }
  return { view: type, sort: defaultSortFor(type), selected: null };
}

function unique<T>(values: readonly T[], key: (value: T) => string): T[] {
  const seen = new Set<string>();
  return values.filter((value) => {
    const id = key(value);
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

function isCategoryView(view: StorageView): view is (typeof STORAGE_TYPES)[number] {
  return (STORAGE_TYPES as readonly string[]).includes(view);
}

function viewTitle(view: StorageView): string {
  if (view === "all") return "Tất cả mục";
  if (view === "favorites") return "Yêu thích";
  if (view === "unassigned") return "Chưa thuộc Project";
  if (view === "recent") return "Gần đây";
  if (view === "home") return "Vault Storage";
  return STORAGE_CATEGORIES.find((category) => category.type === view)?.label ?? "Vault Storage";
}

function returnLabel(target: NavigationTarget): string {
  if (target.returnTab === "overview") return "Tổng quan";
  if (target.returnTab === "projects") return "Projects";
  if (target.returnTab === "authenticator") return "2FA";
  return "vị trí trước";
}

export function StorageWorkspaceV3({ data, vault, onOpenAuthenticator, navigationTarget, onReturnFromTarget, onOpenProject }: {
  data: VaultDataV3;
  vault: ReturnType<typeof useVault>;
  onOpenAuthenticator?: (id?: string, create?: boolean) => void;
  navigationTarget?: NavigationTarget | null;
  onReturnFromTarget?: () => void;
  onOpenProject?: (projectId: string) => void;
}) {
  const [initial] = useState(() => initialState(data, navigationTarget));
  const [now] = useState(() => Date.now());
  const [view, setView] = useState<StorageView>(initial.view);
  const [sort, setSort] = useState<StorageSort>(initial.sort);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<StorageFilters>(DEFAULT_STORAGE_FILTERS);
  const [sheet, setSheet] = useState<"add" | "filters" | null>(null);
  const [selected, setSelected] = useState<SelectedItem | null>(initial.selected);
  const [actionId, setActionId] = useState<string | null>(null);
  const [membershipId, setMembershipId] = useState<string | null>(null);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [copyFeedback, setCopyFeedback] = useState("");
  const [error, setError] = useState("");
  useCloseOnBackground(() => {
    setSheet(null);
    setSelected(null);
    setActionId(null);
    setMembershipId(null);
    setCopyFeedback("");
    setError("");
    setQuery("");
    setFilters(DEFAULT_STORAGE_FILTERS);
    setRecentIds([]);
  });
  const rows = useMemo(() => buildStorageRows(data, now), [data, now]);
  const counts = useMemo(() => countStorageByType(rows), [rows]);
  const activeRecentIds = view === "recent" ? recentIds : NO_RECENT_IDS;
  const baseRows = useMemo(() => storageViewRows(rows, view, activeRecentIds), [rows, view, activeRecentIds]);
  const filteredRows = useMemo(
    () => sortStorageRows(searchStorageRows(filterStorageRows(baseRows, filters), query), sort),
    [baseRows, filters, query, sort],
  );
  const filterCount = activeFilterCount(filters);
  const searchActive = Boolean(query.trim()) || filterCount > 0;
  const addAllowed = (type: VaultItemType) => vault.canUse() && !vault.busy && canQuickCreate(type, vault.schemaVersion, vault.v2WriteEnabled, vault.v3WriteEnabled);
  const readOnly = vault.busy || !vault.v3WriteEnabled;
  const sortLabel = STORAGE_SORT_OPTIONS.find((option) => option.value === sort)?.label ?? "Cập nhật gần nhất";
  const actionRow = actionId ? rows.find((row) => row.id === actionId) : undefined;
  const membershipRow = membershipId ? rows.find((row) => row.id === membershipId) : undefined;
  const membershipItem = membershipRow?.item;
  const membershipProjects = membershipItem ? vault.getProjects() : [];
  const membershipProjectIds = membershipItem ? vault.getItemProjects(membershipItem.id).map((project) => project.id) : [];

  const providers = unique(baseRows.map((row) => row.provider).filter(Boolean), (value) => value.toLocaleLowerCase("vi")).sort((a, b) => a.localeCompare(b, "vi"));
  const categories = unique(baseRows.map((row) => row.category).filter(Boolean), (value) => value.toLocaleLowerCase("vi")).sort((a, b) => a.localeCompare(b, "vi"));
  const environments = unique(baseRows.map((row) => row.environment).filter(Boolean), (value) => value);
  const projectOptions = unique(baseRows.flatMap((row) => row.projects), (project) => project.id).sort((a, b) => a.name.localeCompare(b.name, "vi"));
  const groupOptions = unique(baseRows.flatMap((row) => row.groups), (group) => group.id).sort((a, b) => a.name.localeCompare(b.name, "vi"));
  const hasExpiry = baseRows.some((row) => row.expiryTimestamp !== null);
  const favorites = rows.filter((row) => row.favorite).sort((a, b) => b.item.updatedAt - a.item.updatedAt).slice(0, 3);
  const recentRows = storageViewRows(rows, "recent", recentIds).slice(0, 3);
  const recentCount = storageViewRows(rows, "recent", recentIds).length;

  useEffect(() => {
    if (selected?.intent !== "links" || !selected.itemId) return;
    const itemId = selected.itemId;
    const timer = window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent("vault:item-action", { detail: { itemId, mode: "links" } }));
    }, 60);
    return () => window.clearTimeout(timer);
  }, [selected]);

  function guard(): boolean {
    return vault.canUse() && !vault.busy;
  }

  function navigate(next: StorageView) {
    if (!vault.canUse()) return;
    setView(next);
    setSort(defaultSortFor(next));
    setFilters((previous) => ({ ...previous, type: "all" }));
    setSelected(null);
    setActionId(null);
    setMembershipId(null);
    setError("");
  }

  function goBack() {
    if (!vault.canUse()) return;
    setView("home");
    setSort("updated-desc");
    setSelected(null);
    setActionId(null);
    setMembershipId(null);
    setError("");
  }

  function recordRecent(row: StorageRow | VaultItem) {
    const id = "item" in row ? row.item.id : row.id;
    setRecentIds((previous) => [id, ...previous.filter((entry) => entry !== id)].slice(0, 8));
  }

  const canUse = vault.canUse;
  const busy = vault.busy;
  const openRow = useCallback((row: StorageRow) => {
    if (!canUse() || busy) return;
    setRecentIds((previous) => [row.id, ...previous.filter((entry) => entry !== row.id)].slice(0, 8));
    setSelected({ type: row.type, itemId: row.id });
  }, [canUse, busy]);

  const openAction = useCallback((row: StorageRow) => {
    if (!canUse() || busy) return;
    setCopyFeedback("");
    setError("");
    setActionId(row.id);
  }, [canUse, busy]);

  function openAdd() {
    if (!vault.canUse()) return;
    setSheet("add");
  }

  function selectAddType(type: VaultItemType) {
    if (!guard()) return;
    setSheet(null);
    if (type === "totp") {
      onOpenAuthenticator?.(undefined, true);
      return;
    }
    setSelected({ type, startEditing: true, projectId: filters.projectId || undefined });
  }

  async function perform(action: () => Promise<boolean>): Promise<boolean> {
    if (!vault.canUse() || vault.busy) return false;
    setError("");
    try {
      if (await action()) return true;
      setError("Không thể lưu. Hãy mở khóa lại để tải dữ liệu mới nhất.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể thực hiện thao tác.");
    }
    return false;
  }

  async function favorite(row: StorageRow) {
    if (await perform(() => vault.toggleFavorite(row.id))) setActionId(null);
  }

  async function duplicate(row: StorageRow) {
    const { id, createdAt, updatedAt, ...input } = row.item;
    void id; void createdAt; void updatedAt;
    const candidate = row.item.type === "totp"
      ? input
      : { ...input, title: `${row.item.title} (bản sao)` };
    if (await perform(() => vault.createItem(candidate as NewVaultItem).then(Boolean))) setActionId(null);
  }

  async function remove(row: StorageRow) {
    if (!guard()) return;
    const confirmed = window.confirm(`Xóa vĩnh viễn “${row.title}” khỏi Vault và tất cả Project? Không thể hoàn tác.`);
    if (!confirmed || !vault.canUse()) return;
    if (await perform(() => vault.deleteItem(row.id))) setActionId(null);
  }

  async function copy(row: StorageRow) {
    const field = copyFieldForItem(row.item);
    if (!field || !vault.canUse()) return;
    const generation = vault.getSessionGeneration();
    try {
      await navigator.clipboard.writeText(field.value);
      if (!vault.canUse() || vault.getSessionGeneration() !== generation) return;
      setCopyFeedback("Đã sao chép");
    } catch {
      setCopyFeedback("Không thể sao chép");
    }
  }

  async function toggleProject(project: { id: string }, linked: boolean) {
    if (!membershipItem) return;
    await perform(() => vault.changeProjectItems(project.id, linked ? [] : [membershipItem.id], linked ? [membershipItem.id] : []));
  }

  async function removeGroup(group: { id: string }) {
    if (!membershipItem) return;
    await perform(() => vault.changeServiceItems(group.id, [], [membershipItem.id]));
  }

  function openRelatedProject(projectId: string) {
    if (!vault.canUse()) return;
    setMembershipId(null);
    onOpenProject?.(projectId);
  }

  function clearQuery() {
    setQuery("");
  }

  function clearFilters() {
    setFilters(DEFAULT_STORAGE_FILTERS);
  }

  function resetFilters() {
    setFilters(DEFAULT_STORAGE_FILTERS);
  }

  const listEmpty = emptyForView({
    view,
    query,
    filterCount,
    onAdd: openAdd,
    onReset: () => { clearQuery(); clearFilters(); },
    onNavigate: navigate,
  });

  const isHome = view === "home";
  const displayTitle = viewTitle(view);

  return <div className="storage-workspace">
    {isHome ? <header className="storage-heading">
      <h1>Vault Storage</h1>
      <div className="heading-actions"><GlobalSearchButton /><button type="button" className="storage-add-button" aria-label="Thêm mục mới" disabled={vault.busy || !vault.canUse()} onClick={openAdd}><Plus size={21} /></button></div>
    </header> : <header className="storage-view-heading">
      <button type="button" className="storage-back" aria-label="Quay lại Vault Storage" onClick={goBack}><ArrowLeft size={19} /><span className="storage-back-label">Vault Storage</span></button>
      <div className="storage-view-title"><h1>{displayTitle}</h1><span>{baseRows.length} mục{view === "all" ? " · 2FA ở tab riêng" : ""}</span></div>
      <button type="button" className="storage-add-button" aria-label="Thêm mục mới" disabled={vault.busy || !vault.canUse()} onClick={openAdd}><Plus size={21} /></button>
    </header>}

    {navigationTarget && <button type="button" className="storage-return-target" onClick={() => { if (vault.canUse()) onReturnFromTarget?.(); }}><ArrowLeft size={15} aria-hidden="true" />Quay lại {returnLabel(navigationTarget)}</button>}

    {error && !sheet && !actionId && !membershipId && <p className="form-error storage-error" role="alert">{error}</p>}

    {isHome
      ? <>
        <StorageSearchBar query={query} onQuery={setQuery} filterCount={filterCount} onFilters={() => setSheet("filters")} onClear={clearQuery} disabled={vault.busy} />
        <StorageHome
          rows={searchActive ? filteredRows : rows}
          favorites={favorites}
          recent={recentRows}
          counts={counts}
          recentCount={recentCount}
          onOpenRow={openRow}
          onAction={openAction}
          onView={navigate}
          onAdd={openAdd}
          onClearQuery={clearQuery}
          onClearFilters={clearFilters}
          filtersActive={filterCount > 0}
          query={query}
        />
      </>
      : <StorageList
        rows={filteredRows}
        query={query}
        onQuery={setQuery}
        onSearchClear={clearQuery}
        filterCount={filterCount}
        onFilters={() => setSheet("filters")}
        sortLabel={sortLabel}
        onSort={() => setSheet("filters")}
        onOpenRow={openRow}
        onAction={openAction}
        empty={listEmpty}
      />}

    {sheet === "add" && <StorageAddSheet canCreate={addAllowed} onSelect={selectAddType} onClose={() => setSheet(null)} />}
    {sheet === "filters" && <StorageFilterSheet
      filters={filters}
      sort={sort}
      options={{ projects: projectOptions, groups: groupOptions, providers, categories, environments, showType: !isCategoryView(view), hasExpiry, expirySortLabel: view === "ssh" ? "Gia hạn sớm nhất" : view === "api_key" ? "Hết hạn sớm nhất" : "Hết hạn / gia hạn sớm nhất" }}
      onChange={setFilters}
      onSort={setSort}
      onReset={resetFilters}
      onClose={() => setSheet(null)}
    />}
    {actionRow && <StorageActionSheet
      row={actionRow}
      copyLabel={copyFieldForItem(actionRow.item)?.label ?? null}
      copyFeedback={copyFeedback}
      linksEnabled={vault.smartLinkingWriteEnabled}
      busy={vault.busy}
      readOnly={readOnly}
      error={error}
      onCopy={() => { void copy(actionRow); }}
      onView={() => { setActionId(null); openRow(actionRow); }}
      onEdit={() => { setActionId(null); setSelected({ type: actionRow.type, itemId: actionRow.id, startEditing: true }); }}
      onFavorite={() => { void favorite(actionRow); }}
      onMembership={() => { setActionId(null); setMembershipId(actionRow.id); }}
      onLink={() => { setActionId(null); setSelected({ type: actionRow.type, itemId: actionRow.id, intent: "links" }); }}
      onDuplicate={() => { void duplicate(actionRow); }}
      onDelete={() => { void remove(actionRow); }}
      onClose={() => setActionId(null)}
    />}
    {membershipItem && <StorageMembershipSheet
      item={membershipItem}
      projects={membershipProjects}
      projectIds={membershipProjectIds}
      groups={membershipRow?.groups ?? []}
      busy={vault.busy}
      readOnly={!vault.v3WriteEnabled}
      error={error}
      onToggleProject={(project, linked) => { void toggleProject(project, linked); }}
      onRemoveGroup={(group) => { void removeGroup(group); }}
      onOpenProject={(project) => openRelatedProject(project.id)}
      onClose={() => setMembershipId(null)}
    />}
    {selected && <ProjectItem
      key={`${selected.type}:${selected.itemId ?? "new"}:${selected.startEditing ? "edit" : "view"}`}
      vault={vault}
      type={selected.type}
      projectId={selected.projectId}
      projectName={selected.projectId ? data.projects.find((project) => project.id === selected.projectId)?.name : undefined}
      itemId={selected.itemId}
      startEditing={selected.startEditing}
      initialGenerator={selected.initialGenerator}
      onClose={() => setSelected(null)}
      onOpen={(item) => {
        if (!vault.canUse()) return;
        if (item.type === "totp") { setSelected(null); onOpenAuthenticator?.(item.id); return; }
        if (!isStorageType(item.type)) return;
        recordRecent(item);
        setSelected({ type: item.type, itemId: item.id });
      }}
    />}
  </div>;
}

function emptyForView({ view, query, filterCount, onAdd, onReset, onNavigate }: {
  view: StorageView;
  query: string;
  filterCount: number;
  onAdd: () => void;
  onReset: () => void;
  onNavigate: (view: StorageView) => void;
}): ReactNode {
  const filtered = Boolean(query.trim()) || filterCount > 0;
  if (filtered) {
    return <StorageEmpty icon={Search} title="Không tìm thấy mục" message="Thử từ khóa khác hoặc xóa bộ lọc." actionLabel="Xóa tìm kiếm và bộ lọc" onAction={onReset} secondaryLabel="Thêm mục" onSecondary={onAdd} />;
  }
  if (view === "favorites") return <StorageEmpty icon={Star} title="Chưa có mục yêu thích" message="Đánh dấu mục bằng ngôi sao để xem lại tại đây." actionLabel="Xem tất cả mục" onAction={() => onNavigate("all")} />;
  if (view === "unassigned") return <StorageEmpty icon={FolderClosed} title="Tất cả mục đã thuộc Project" message="Các mục chưa gán Project sẽ xuất hiện tại đây." actionLabel="Xem tất cả mục" onAction={() => onNavigate("all")} />;
  if (view === "recent") return <StorageEmpty icon={Clock3} title="Chưa có mục gần đây" message="Mở một mục để xem lại tại đây." actionLabel="Xem tất cả mục" onAction={() => onNavigate("all")} />;
  if (view === "all") return <StorageEmpty icon={KeyRound} title="Vault chưa có dữ liệu" message="Thêm mục đầu tiên để bắt đầu." actionLabel="Thêm mục" onAction={onAdd} />;
  const category = STORAGE_CATEGORIES.find((entry) => entry.type === view);
  return <StorageEmpty icon={KeyRound} title={`Chưa có ${category?.label.toLowerCase() ?? "mục"}`} message="Thêm mục mới để bắt đầu." actionLabel="Thêm mục" onAction={onAdd} />;
}
