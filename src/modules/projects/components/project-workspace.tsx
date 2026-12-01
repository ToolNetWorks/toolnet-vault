"use client";

import { useState } from "react";
import { ArrowLeft, Archive, ChevronRight, FolderClosed, Link2, MoreHorizontal, Pin, Plus, Search, SlidersHorizontal, Star, Trash2 } from "lucide-react";
import type { useVault } from "@/core/vault/use-vault";
import type { NewProject, Project, ServiceGroup, VaultDataV3, VaultItem, VaultItemType } from "@/core/vault/schema/types";
import { itemTitle } from "@/core/vault/selectors/selectors";
import { PrivateSheet, useCloseOnBackground } from "@/components/vault/private-item-ui";
import { ProviderIcon } from "@/components/vault/provider-icon";
import { safeWebUrl } from "@/modules/passwords/utils/password-display";
import { PROJECT_ITEM_TYPES, groupWorkspaceItems, itemService, projectServices, visibleProjects, workspaceItems, type ProjectGroup, type ProjectSort } from "../utils/workspace";
import { normalizeSearchText } from "@/modules/global-search/utils/search-engine";
import { ProjectForm } from "./project-form";
import { ProjectIcon } from "./project-icon";
import { ProjectSwitch } from "./project-switch";
import { ProjectFilterGroup } from "./project-filter-group";
import { ProjectItem } from "./project-item";
import { LinkItems } from "./link-items";
import { ServiceGroups } from "@/modules/smart-linking/components/service-groups";
import { serviceWorkspaceGroups } from "@/modules/smart-linking/utils/linking";
import { QuickCreate, type QuickTemplate } from "@/components/vault/quick-create";
import { GlobalSearchButton } from "@/components/vault/global-search-button";

export interface ProjectLocation { projectId: string | null; unassigned: boolean }

export function ProjectWorkspace({ vault, location, onLocation, onBack }: {
  vault: ReturnType<typeof useVault>; location: ProjectLocation; onLocation: (location: ProjectLocation) => void; onBack: () => void;
}) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<ProjectGroup>("all");
  const [sort, setSort] = useState<ProjectSort>("updated");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [view, setView] = useState<"type" | "service">("service");
  const [typeFilter, setTypeFilter] = useState<VaultItemType | "all">("all");
  const [providerFilter, setProviderFilter] = useState("all");
  const [serviceGroupFilter, setServiceGroupFilter] = useState("all");
  const [favoriteFilter, setFavoriteFilter] = useState(false);
  const [sharedFilter, setSharedFilter] = useState(false);
  const [ungroupedFilter, setUngroupedFilter] = useState(false);
  const [itemFiltersOpen, setItemFiltersOpen] = useState(false);
  const [editor, setEditor] = useState<Project | "new" | null>(null);
  const [adding, setAdding] = useState(false);
  const [linking, setLinking] = useState(false);
  const [linkingGroupId, setLinkingGroupId] = useState<string | undefined>();
  const [addingGroup, setAddingGroup] = useState<string | undefined>();
  const [selected, setSelected] = useState<{ type: VaultItemType; id?: string; template?: QuickTemplate; groupId?: string; groupProvider?: string; startEditing?: boolean } | null>(null);
  const [itemActionId, setItemActionId] = useState<string | null>(null);
  const [sharedId, setSharedId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [upgrading, setUpgrading] = useState(false);
  const [itemQuery, setItemQuery] = useState("");
  const [servicesOpen, setServicesOpen] = useState(false);
  const [serviceGroupFocus, setServiceGroupFocus] = useState<string | undefined>();
  const [actionsOpen, setActionsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  useCloseOnBackground(() => { setEditor(null); setAdding(false); setLinking(false); setLinkingGroupId(undefined); setAddingGroup(undefined); setSelected(null); setSharedId(null); setServicesOpen(false); setServiceGroupFocus(undefined); setActionsOpen(false); setFiltersOpen(false); setItemFiltersOpen(false); setItemActionId(null); setError(""); });

  const data = vault.data;
  async function upgrade() {
    if (vault.busy || upgrading || !vault.v3WriteEnabled || !vault.canUse()) return;
    setUpgrading(true);
    setError("");
    try {
      if (!await vault.migrateToV3()) setError("Không thể nâng cấp Vault. Hãy mở khóa lại để tải dữ liệu mới nhất.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể nâng cấp Vault.");
    } finally {
      setUpgrading(false);
    }
  }
  if (!data || data.version !== 3) return <>
    <div className="page-heading"><h1>Projects</h1><button type="button" className="secondary-button" onClick={onBack}><ArrowLeft size={17} />Quay lại</button></div>
    <div className="empty-state"><FolderClosed size={30} /><h2>Project Workspace</h2><p>Nâng cấp Vault lên V3 để sử dụng Projects, nhóm dịch vụ và các mục dùng chung. Các mục hiện tại được giữ nguyên; Master Password không thay đổi.</p>
      {data && vault.v3WriteEnabled ? <button type="button" className="primary-button" disabled={vault.busy || upgrading} onClick={upgrade}>{upgrading ? "Đang nâng cấp…" : "Nâng cấp Vault lên V3"}</button> : <p>Ghi Schema V3 chưa được kích hoạt cho bản dựng này.</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  </>;
  const projectData: VaultDataV3 = data;
  const project = data.projects.find((entry) => entry.id === location.projectId);
  const isDetail = Boolean(location.projectId) || location.unassigned;
  const readOnly = vault.busy || !vault.v3WriteEnabled;
  const openProject = (id: string | null, unassigned = false) => {
    if (!vault.canUse()) return;
    setItemQuery(""); setSelected(null); setSharedId(null); setError(""); setAdding(false); setLinking(false); setLinkingGroupId(undefined); setAddingGroup(undefined); setItemActionId(null);
    onLocation({ projectId: id, unassigned });
  };
  const openItem = (item: VaultItem) => { if (vault.canUse()) setSelected({ type: item.type, id: item.id }); };
  async function perform(action: () => Promise<unknown>): Promise<boolean> {
    if (readOnly || !vault.canUse()) return false;
    setError("");
    try {
      if (await action()) return true;
      setError("Không thể lưu. Hãy mở khóa lại để tải dữ liệu mới nhất.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể thực hiện thao tác."); }
    return false;
  }
  async function saveProject(input: NewProject) {
    const ok = await perform(() => editor && editor !== "new" ? vault.updateProject(editor.id, input) : vault.createProject(input));
    if (!ok) throw new Error("Không thể lưu Project.");
    setEditor(null);
  }
  async function deleteProject() {
    if (!project || !vault.canUse() || !window.confirm(`Xóa Project “${project.name}”? Tất cả mục vẫn được giữ trong Vault.`)) return;
    if (await perform(() => vault.deleteProject(project.id))) openProject(null);
  }
  const allDetailItems = isDetail && (!location.projectId || project) ? workspaceItems(data, location.projectId) : [];
  const queryTerms = normalizeSearchText(itemQuery).split(" ").filter(Boolean);
  const itemMatches = new Set(itemQuery ? workspaceItems(data, location.projectId, itemQuery).map((item) => item.id) : allDetailItems.map((item) => item.id));
  const detailItems = allDetailItems.filter((item) => {
    const provider = itemService(item);
    const itemGroups = (data.serviceMemberships ?? []).filter((membership) => membership.itemId === item.id).map((membership) => data.serviceGroups?.find((entry) => entry.id === membership.groupId)).filter((entry): entry is ServiceGroup => Boolean(entry));
    const groupText = itemGroups.map((entry) => `${entry.provider} ${entry.name}`).join(" ");
    const queryMatch = !queryTerms.length || itemMatches.has(item.id) || queryTerms.every((term) => normalizeSearchText(`${groupText} ${provider}`).includes(term));
    const hasGroup = itemGroups.some((entry) => entry.projectIds.includes(project?.id ?? ""));
    return queryMatch && (typeFilter === "all" || item.type === typeFilter) && (providerFilter === "all" || normalizeSearchText(provider) === normalizeSearchText(providerFilter)) && (serviceGroupFilter === "all" || itemGroups.some((entry) => entry.id === serviceGroupFilter)) && (!favoriteFilter || item.favorite) && (!sharedFilter || vault.getItemProjects(item.id).length > 1) && (!ungroupedFilter || !hasGroup);
  });
  const groups = view === "service" ? serviceWorkspaceGroups(data, project?.id ?? "", detailItems) : groupWorkspaceItems(detailItems, view);
  const sharedProjects = sharedId ? vault.getItemProjects(sharedId) : [];
  const entries = visibleProjects(projectData, query, group, sort, favoritesOnly);
  const filtered = group !== "all" || sort !== "updated" || favoritesOnly;
  const itemFiltersActive = typeFilter !== "all" || providerFilter !== "all" || serviceGroupFilter !== "all" || favoriteFilter || sharedFilter || ungroupedFilter;
  const availableGroups = (data.serviceGroups ?? []).filter((entry) => entry.projectIds.includes(project?.id ?? ""));
  const serviceCount = availableGroups.length;
  const itemAction = itemActionId ? data.items.find((item) => item.id === itemActionId) : undefined;
  const create = () => { if (vault.canUse()) setEditor("new"); };

  return <div className={`project-workspace${!isDetail ? " project-index" : ""}`}>
    {isDetail ? <header className="project-detail-heading"><button type="button" className="project-back-button" aria-label="Quay lại" onClick={() => openProject(null)}><ArrowLeft size={19} /><span>Projects</span></button><div className="project-heading-title">{project && <ProjectIcon icon={project.icon} color={project.color} />}<div><h1>{location.unassigned ? "Mục chưa thuộc Project" : project?.name ?? "Project không còn tồn tại"}</h1></div></div>{project ? <button type="button" className="icon-button" aria-label="Tùy chọn Project" onClick={() => setActionsOpen(true)}><MoreHorizontal size={20} /></button> : <span />}</header> : <div className="page-heading"><div className="project-heading-title"><div><h1>Projects</h1></div></div><div className="heading-actions"><GlobalSearchButton /><button type="button" className="project-add-button" aria-label="Tạo Project" disabled={readOnly} onClick={create}><Plus size={21} /></button></div></div>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {isDetail ? <>
      {project && <>
        <div className="project-overview-meta"><span>{serviceCount} dịch vụ</span><span>{allDetailItems.length} mục</span>{project.pinned && <span><Pin size={13} />Đã ghim</span>}{project.favorite && <span><Star size={13} />Yêu thích</span>}{project.archived && <span>Đã lưu trữ</span>}</div>
        {project.description && <p className="project-description">{project.description}</p>}
        {(project.repositoryUrl && safeWebUrl(project.repositoryUrl) || project.websiteUrl && safeWebUrl(project.websiteUrl)) && <div className="project-links">{project.repositoryUrl && safeWebUrl(project.repositoryUrl) && <a href={project.repositoryUrl} target="_blank" rel="noopener noreferrer">Repository ↗</a>}{project.websiteUrl && safeWebUrl(project.websiteUrl) && <a href={project.websiteUrl} target="_blank" rel="noopener noreferrer">Website ↗</a>}</div>}
        {actionsOpen && <PrivateSheet title="Tùy chọn Project" onClose={() => setActionsOpen(false)}><div className="project-options">
          <button type="button" className="secondary-button" disabled={readOnly} onClick={() => { if (vault.canUse()) { setActionsOpen(false); setEditor(project); } }}>Chỉnh sửa Project</button>
          <button type="button" className="icon-button" aria-label="Ghim Project" aria-pressed={project.pinned} disabled={readOnly} onClick={() => void perform(() => vault.updateProject(project.id, { pinned: !project.pinned }))}><Pin size={17} /></button>
          <button type="button" className="icon-button" aria-label="Yêu thích Project" aria-pressed={project.favorite} disabled={readOnly} onClick={() => void perform(() => vault.updateProject(project.id, { favorite: !project.favorite }))}><Star size={17} /></button>
          <button type="button" className="secondary-button" disabled={readOnly} onClick={() => void perform(() => vault.archiveProject(project.id, !project.archived))}><Archive size={16} />{project.archived ? "Khôi phục Project" : "Lưu trữ Project"}</button>
          <button type="button" className="danger-button" aria-label="Xóa Project" disabled={readOnly} onClick={() => { setActionsOpen(false); void deleteProject(); }}><Trash2 size={17} />Xóa Project</button>
        </div></PrivateSheet>}
      </>}
      {(project || location.unassigned) && <div className={`project-quick-actions${project ? "" : " project-unassigned-quick-actions"}`}>{project && <><button type="button" className="primary-button" disabled={readOnly} onClick={() => { if (vault.canUse()) { setAddingGroup(undefined); setAdding(true); } }}><Plus size={16} />Thêm mới</button><button type="button" className="secondary-button" disabled={readOnly} onClick={() => { if (vault.canUse()) { setLinkingGroupId(undefined); setLinking(true); } }}><Link2 size={16} />Liên kết dữ liệu</button></>}<label className="project-search"><Search size={17} aria-hidden="true" /><input aria-label="Tìm trong Project" placeholder="Tìm dữ liệu…" value={itemQuery} onChange={(event) => setItemQuery(event.target.value)} /></label>{allDetailItems.length > 0 && <button type="button" className="project-filter-button" aria-label="Bộ lọc dữ liệu" aria-haspopup="dialog" aria-expanded={itemFiltersOpen} data-active={itemFiltersActive} onClick={() => setItemFiltersOpen(true)}><SlidersHorizontal size={19} />{itemFiltersActive && <span className="project-filter-dot" />}</button>}</div>}
      {(project || location.unassigned) && <div className="project-view-toolbar"><div className="project-view-segment" role="group" aria-label="Chế độ xem Project"><button type="button" aria-pressed={view === "service"} onClick={() => setView("service")}>Theo dịch vụ</button><button type="button" aria-pressed={view === "type"} onClick={() => setView("type")}>Theo loại dữ liệu</button></div>{project && <button type="button" className="project-group-manage" onClick={() => { if (vault.canUse()) { setServiceGroupFocus(undefined); setServicesOpen(true); } }}>Nhóm dịch vụ{availableGroups.length > 0 && <small>{availableGroups.length}</small>}</button>}</div>}
      {!(isDetail && !allDetailItems.length) && groups.map((group) => {
        const serviceGroup = view === "service" ? availableGroups.find((entry) => entry.id === group.key) : undefined;
        const groupProvider = serviceGroup?.provider ?? (group.items[0] ? itemService(group.items[0]) : group.label);
        return <details className="project-item-group" key={`${location.projectId ?? "unassigned"}:${view}:${group.key}`} open>
        <summary><span className="project-group-title">{view === "service" && <ProviderIcon label={groupProvider} mark={groupProvider.slice(0, 2).toUpperCase()} />}<span>{group.label}</span></span><span className="project-group-count">{group.items.length} mục</span>{serviceGroup && <button type="button" className="icon-button project-group-menu" aria-label={`Tùy chọn ${serviceGroup.name}`} onClick={(event) => { event.preventDefault(); event.stopPropagation(); setServiceGroupFocus(serviceGroup.id); setServicesOpen(true); }}><MoreHorizontal size={18} /></button>}</summary>
        {group.items.map((item) => {
          const projects = vault.getItemProjects(item.id);
          return <div className="project-item-row" key={item.id}>
            <button type="button" className="project-item-open" onClick={() => openItem(item)}><ProviderIcon label={itemService(item)} mark={itemService(item).slice(0, 2).toUpperCase()} /><span><strong>{itemTitle(item)}</strong><small>{PROJECT_ITEM_TYPES.find((entry) => entry.type === item.type)?.label}</small></span><ChevronRight size={17} aria-hidden="true" /></button>
            <div className="project-item-actions">{projects.length > 1 && <button type="button" className="project-shared" onClick={() => { if (vault.canUse()) setSharedId(item.id); }}>Chia sẻ · {projects.length} Projects</button>}
              {project && <button type="button" className="icon-button project-item-menu-button" aria-label={`Thao tác với ${itemTitle(item)}`} onClick={() => setItemActionId(item.id)}><MoreHorizontal size={18} /></button>}
            </div>
          </div>;
        })}
        {!group.items.length && <p className="form-help">Chưa có dữ liệu trong nhóm này.</p>}
      </details>;
      })}
      {project && !allDetailItems.length && <div className="project-empty-state"><FolderClosed size={32} /><h2>Chưa có dữ liệu trong Project</h2><p>Thêm dữ liệu mới hoặc liên kết mục đã có.</p><div><button type="button" className="primary-button" disabled={readOnly} onClick={() => setAdding(true)}><Plus size={16} />Thêm dữ liệu</button><button type="button" className="secondary-button" disabled={readOnly} onClick={() => setLinking(true)}><Link2 size={16} />Liên kết dữ liệu</button></div></div>}
      {location.unassigned && !allDetailItems.length && <div className="project-empty-state"><FolderClosed size={32} /><h2>Chưa có mục chưa thuộc Project</h2><p>Các mục chưa thuộc Project sẽ xuất hiện tại đây.</p></div>}
      {isDetail && allDetailItems.length > 0 && !detailItems.length && <div className="project-empty-state"><Search size={28} /><h2>{itemQuery ? "Không tìm thấy dữ liệu" : "Không có mục phù hợp"}</h2><p>Thử từ khóa khác hoặc xóa bộ lọc.</p><button type="button" className="project-text-button" onClick={() => { setItemQuery(""); setTypeFilter("all"); setProviderFilter("all"); setServiceGroupFilter("all"); setFavoriteFilter(false); setSharedFilter(false); setUngroupedFilter(false); }}>Xóa tìm kiếm và bộ lọc</button></div>}
      {project && allDetailItems.length > 0 && view === "service" && !availableGroups.length && <div className="project-no-groups"><span>Chưa có nhóm dịch vụ</span><button type="button" className="project-text-button" onClick={() => { setServiceGroupFocus(undefined); setServicesOpen(true); }}>Tạo nhóm dịch vụ</button></div>}
      {itemFiltersOpen && <PrivateSheet title="Lọc dữ liệu" className="project-item-filter-sheet" onClose={() => setItemFiltersOpen(false)}><div className="project-item-filter-options"><label>Loại dữ liệu<select aria-label="Lọc loại dữ liệu" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as VaultItemType | "all")}><option value="all">Tất cả loại</option>{PROJECT_ITEM_TYPES.map((entry) => <option key={entry.type} value={entry.type}>{entry.label}</option>)}</select></label><label>Nhà cung cấp<select aria-label="Lọc nhà cung cấp" value={providerFilter} onChange={(event) => setProviderFilter(event.target.value)}><option value="all">Tất cả nhà cung cấp</option>{[...new Set(allDetailItems.map(itemService))].filter((value) => value !== "Khác").sort().map((value) => <option key={value}>{value}</option>)}</select></label><label>Nhóm dịch vụ<select aria-label="Lọc nhóm dịch vụ" value={serviceGroupFilter} onChange={(event) => setServiceGroupFilter(event.target.value)}><option value="all">Tất cả nhóm</option>{availableGroups.map((entry) => <option value={entry.id} key={entry.id}>{entry.name}</option>)}</select></label><label className="project-filter-check"><input type="checkbox" checked={favoriteFilter} onChange={(event) => setFavoriteFilter(event.target.checked)} />Yêu thích</label><label className="project-filter-check"><input type="checkbox" checked={sharedFilter} onChange={(event) => setSharedFilter(event.target.checked)} />Đang chia sẻ</label><label className="project-filter-check"><input type="checkbox" checked={ungroupedFilter} onChange={(event) => setUngroupedFilter(event.target.checked)} />Chưa có nhóm</label><div className="form-actions"><button type="button" className="secondary-button" onClick={() => { setTypeFilter("all"); setProviderFilter("all"); setServiceGroupFilter("all"); setFavoriteFilter(false); setSharedFilter(false); setUngroupedFilter(false); }}>Xóa bộ lọc</button><button type="button" className="primary-button" onClick={() => setItemFiltersOpen(false)}>Xong</button></div></div></PrivateSheet>}
    </> : <>
      {data.projects.length > 0 && <div className="project-search-toolbar"><label className="project-search"><Search size={19} aria-hidden="true" /><input type="search" aria-label="Tìm Project" placeholder="Tìm dự án…" value={query} onChange={(event) => setQuery(event.target.value)} /></label><button type="button" className="project-filter-button" aria-label="Bộ lọc dự án" aria-haspopup="dialog" aria-expanded={filtersOpen} data-active={filtered} onClick={() => setFiltersOpen(true)}><SlidersHorizontal size={20} />{filtered && <span className="project-filter-dot" />}</button></div>}
      <div className="project-list">{[true, false].map((pinned) => {
        const section = entries.filter((entry) => entry.pinned === pinned);
        return section.length > 0 && <section className="project-list-section" key={String(pinned)} aria-label={pinned ? "Đã ghim" : "Tất cả dự án"}><h2 className="project-list-heading">{pinned && <Pin size={14} />}{pinned ? "Đã ghim" : "Tất cả dự án"}<span>{section.length}</span></h2><div className="project-rows">{section.map((entry) => {
          const items = workspaceItems(data, entry.id);
          const services = projectServices(items).filter((service) => service !== "Khác");
          return <article className="project-card" key={entry.id}><button type="button" className="project-card-open" onClick={() => openProject(entry.id)}><ProjectIcon icon={entry.icon} color={entry.color} /><span className="project-row-info"><strong>{entry.name}</strong><span className="project-row-meta"><small>{items.length} mục{entry.archived ? " · Đã lưu trữ" : ""}</small>{services.length > 0 && <span className="project-service-icons">{services.slice(0, 3).map((service) => <ProviderIcon key={service} label={service} mark={service.slice(0, 2).toUpperCase()} />)}{services.length > 3 && <small>+{services.length - 3}</small>}</span>}</span></span>{entry.favorite && <Star className="project-row-star" size={15} aria-label="Yêu thích" />}<ChevronRight className="project-row-chevron" size={18} aria-hidden="true" /></button></article>;
        })}</div></section>;
      })}</div>
      {!entries.length && <div className="empty-state project-empty-state"><FolderClosed size={40} strokeWidth={1.4} /><h2>{data.projects.length ? "Không tìm thấy dự án" : "Chưa có dự án"}</h2><p>{data.projects.length ? "Thử từ khóa khác hoặc điều chỉnh bộ lọc." : "Gom các mục liên quan vào một nơi."}</p>{data.projects.length ? <button type="button" className="project-text-button" onClick={() => { setQuery(""); setGroup("all"); setFavoritesOnly(false); setSort("updated"); }}>Xóa tìm kiếm và bộ lọc</button> : <button type="button" className="primary-button" disabled={readOnly} onClick={create}><Plus size={17} />Tạo dự án đầu tiên</button>}</div>}
      {(data.projects.length > 0 || workspaceItems(data, null).length > 0) && <section className="project-unclassified"><h2 className="project-list-heading">Chưa phân loại</h2><button type="button" className="unclassified-row" onClick={() => openProject(null, true)}><ProjectIcon icon="folder" /><span>Mục chưa thuộc dự án<small>{workspaceItems(data, null).length} mục</small></span><ChevronRight size={18} aria-hidden="true" /></button></section>}
      {filtersOpen && <PrivateSheet title="Bộ lọc dự án" className="project-filter-sheet" onClose={() => setFiltersOpen(false)} navigation={<header className="project-filter-header"><h2>Bộ lọc & sắp xếp</h2><button type="button" className="project-text-button" onClick={() => setFiltersOpen(false)}>Xong</button></header>}>
        <div className="project-filter-options"><ProjectFilterGroup label="Nhóm dự án" title="Hiển thị" value={group} options={[{ value: "all", label: "Tất cả dự án" }, { value: "pinned", label: "Đã ghim" }, { value: "active", label: "Đang hoạt động" }, { value: "archived", label: "Đã lưu trữ" }]} onChange={setGroup} />
        <ProjectFilterGroup label="Sắp xếp dự án" title="Sắp xếp" value={sort} options={[{ value: "updated", label: "Cập nhật gần nhất" }, { value: "name", label: "Tên A–Z" }, { value: "count", label: "Số lượng mục" }]} onChange={setSort} />
        <ProjectSwitch label="Chỉ dự án yêu thích" checked={favoritesOnly} onChange={setFavoritesOnly} /><button type="button" className="project-text-button project-filter-reset" onClick={() => { setGroup("all"); setSort("updated"); setFavoritesOnly(false); }}>Đặt lại bộ lọc</button></div>
      </PrivateSheet>}
    </>}
    {editor && <ProjectForm initial={editor === "new" ? undefined : editor} busy={readOnly} canUse={vault.canUse} onClose={() => setEditor(null)} onSave={saveProject} />}
    {adding && project && <PrivateSheet title={addingGroup ? "Thêm dữ liệu vào nhóm" : "Thêm dữ liệu vào Project"} className="project-add-sheet" onClose={() => { setAdding(false); setAddingGroup(undefined); }}><QuickCreate canCreate={() => !readOnly} onServiceGroup={!addingGroup && vault.smartLinkingWriteEnabled ? () => { setAdding(false); setAddingGroup(undefined); setServiceGroupFocus(undefined); setServicesOpen(true); } : undefined} onSelect={(type, template) => { if (!vault.canUse()) return; setAdding(false); setSelected({ type, template, groupId: addingGroup, groupProvider: addingGroup ? data.serviceGroups?.find((entry) => entry.id === addingGroup)?.provider : undefined }); }} /></PrivateSheet>}
    {linking && project && <LinkItems data={data} vault={vault} projectId={project.id} groupId={linkingGroupId} onClose={() => { setLinking(false); setLinkingGroupId(undefined); }} />}
    {servicesOpen && project && !adding && !linking && !selected && <ServiceGroups vault={vault} projectId={project.id} initialGroupId={serviceGroupFocus} onClose={() => { setServicesOpen(false); setServiceGroupFocus(undefined); }} onAdd={(serviceGroup) => { setServiceGroupFocus(serviceGroup.id); setAddingGroup(serviceGroup.id); setAdding(true); }} onLink={(serviceGroup) => { setServiceGroupFocus(serviceGroup.id); setLinkingGroupId(serviceGroup.id); setLinking(true); }} onOpenItem={(item, serviceGroup) => { setServiceGroupFocus(serviceGroup.id); openItem(item); }} />}
    {selected && <ProjectItem key={`${selected.type}:${selected.id ?? "new"}`} vault={vault} projectId={project?.id} projectName={project?.name} type={selected.type} itemId={selected.id} template={selected.template} groupId={selected.groupId} groupProvider={selected.groupProvider} startEditing={selected.startEditing} onClose={() => setSelected(null)} onOpen={openItem} />}
    {itemAction && <PrivateSheet title="Thao tác với dữ liệu" className="project-item-actions-sheet" onClose={() => setItemActionId(null)}><p className="project-action-item-title">{itemTitle(itemAction)}</p><div className="project-item-action-list"><button type="button" onClick={() => { setItemActionId(null); openItem(itemAction); }}>Xem chi tiết</button><button type="button" onClick={() => { setItemActionId(null); setSelected({ type: itemAction.type, id: itemAction.id, startEditing: true }); }}>Sửa dữ liệu</button><button type="button" disabled={readOnly} onClick={() => { setItemActionId(null); void perform(() => vault.toggleFavorite(itemAction.id)); }}>{itemAction.favorite ? "Bỏ yêu thích" : "Thêm vào yêu thích"}</button><button type="button" disabled={readOnly} onClick={() => { setItemActionId(null); setLinkingGroupId(undefined); setLinking(true); }}>Liên kết dữ liệu khác</button>{project && <button type="button" disabled={readOnly} onClick={() => { setItemActionId(null); void perform(() => vault.changeProjectItems(project.id, [], [itemAction.id])); }}>Gỡ khỏi Project</button>}</div></PrivateSheet>}
    {sharedId && <PrivateSheet title="Projects đang sử dụng mục" onClose={() => setSharedId(null)}><div className="project-type-picker">{sharedProjects.map((entry) => <button type="button" className="secondary-button" key={entry.id} onClick={() => openProject(entry.id)}><ProjectIcon icon={entry.icon} color={entry.color} />{entry.name}{entry.archived ? " · Đã lưu trữ" : ""}</button>)}</div></PrivateSheet>}
  </div>;
}
