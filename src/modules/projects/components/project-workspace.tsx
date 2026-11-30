"use client";

import { useState } from "react";
import { ArrowLeft, Archive, ChevronRight, FolderClosed, Link2, MoreHorizontal, Pin, Plus, Search, SlidersHorizontal, Star, Trash2 } from "lucide-react";
import type { useVault } from "@/core/vault/use-vault";
import type { NewProject, Project, VaultDataV3, VaultItem, VaultItemType } from "@/core/vault/schema/types";
import { itemTitle } from "@/core/vault/selectors/selectors";
import { PrivateSheet, useCloseOnBackground } from "@/components/vault/private-item-ui";
import { ProviderIcon } from "@/components/vault/provider-icon";
import { safeWebUrl } from "@/modules/passwords/utils/password-display";
import { PROJECT_ITEM_TYPES, groupWorkspaceItems, itemService, projectServices, visibleProjects, workspaceItems, type ProjectGroup, type ProjectSort } from "../utils/workspace";
import { ProjectForm } from "./project-form";
import { ProjectIcon } from "./project-icon";
import { ProjectSwitch } from "./project-switch";
import { ProjectFilterGroup } from "./project-filter-group";
import { ProjectItem } from "./project-item";
import { LinkItems } from "./link-items";
import { ServiceGroups } from "@/modules/smart-linking/components/service-groups";
import { serviceWorkspaceGroups } from "@/modules/smart-linking/utils/linking";
import { QuickCreate, type QuickTemplate } from "@/components/vault/quick-create";

export interface ProjectLocation { projectId: string | null; unassigned: boolean }

export function ProjectWorkspace({ vault, location, onLocation, onBack }: {
  vault: ReturnType<typeof useVault>; location: ProjectLocation; onLocation: (location: ProjectLocation) => void; onBack: () => void;
}) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<ProjectGroup>("all");
  const [sort, setSort] = useState<ProjectSort>("updated");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [view, setView] = useState<"type" | "service">("service");
  const [showEmpty, setShowEmpty] = useState(false);
  const [editor, setEditor] = useState<Project | "new" | null>(null);
  const [adding, setAdding] = useState(false);
  const [linking, setLinking] = useState(false);
  const [selected, setSelected] = useState<{ type: VaultItemType; id?: string; template?: QuickTemplate } | null>(null);
  const [sharedId, setSharedId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [upgrading, setUpgrading] = useState(false);
  const [itemQuery, setItemQuery] = useState("");
  const [servicesOpen, setServicesOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  useCloseOnBackground(() => { setEditor(null); setAdding(false); setLinking(false); setSelected(null); setSharedId(null); setServicesOpen(false); setActionsOpen(false); setFiltersOpen(false); setError(""); });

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
    setItemQuery(""); setSelected(null); setSharedId(null); setError(""); setAdding(false); setLinking(false);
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
  const detailItems = isDetail && (!location.projectId || project) ? workspaceItems(data, location.projectId, itemQuery) : [];
  const groups = view === "service" ? serviceWorkspaceGroups(data, project?.id ?? "", detailItems) : groupWorkspaceItems(detailItems, view, showEmpty);
  const sharedProjects = sharedId ? vault.getItemProjects(sharedId) : [];
  const entries = visibleProjects(projectData, query, group, sort, favoritesOnly);
  const filtered = group !== "all" || sort !== "updated" || favoritesOnly;
  const create = () => { if (vault.canUse()) setEditor("new"); };

  return <div className={`project-workspace${!isDetail ? " project-index" : ""}`}>
    <div className="page-heading"><div className="project-heading-title">{project && <ProjectIcon icon={project.icon} color={project.color} />}<div><h1>{isDetail ? location.unassigned ? "Mục chưa thuộc Project" : project?.name ?? "Project không còn tồn tại" : "Projects"}</h1>{isDetail && <p>{`${detailItems.length} mục${project?.archived ? " · Đã lưu trữ" : ""}`}</p>}</div></div>
      <div className="heading-actions">{isDetail && <button type="button" className="secondary-button" aria-label="Quay lại" onClick={() => openProject(null)}><ArrowLeft size={17} /></button>}
        {project ? <button type="button" className="primary-button" disabled={readOnly} onClick={() => { if (vault.canUse()) setAdding(true); }}><Plus size={17} />Thêm mục</button> : !isDetail && <button type="button" className="project-add-button" aria-label="Tạo Project" disabled={readOnly} onClick={create}><Plus size={21} /></button>}
      </div>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {isDetail ? <>
      {project?.description && <p className="project-description">{project.description}</p>}
      {project && <>
        <div className="project-links">{project.repositoryUrl && safeWebUrl(project.repositoryUrl) && <a href={project.repositoryUrl} target="_blank" rel="noopener noreferrer">Repository ↗</a>}{project.websiteUrl && safeWebUrl(project.websiteUrl) && <a href={project.websiteUrl} target="_blank" rel="noopener noreferrer">Website ↗</a>}</div>
        <div className="project-actions">
          <button type="button" className="secondary-button" disabled={readOnly} onClick={() => { if (vault.canUse()) setLinking(true); }}><Link2 size={16} />Liên kết mục có sẵn</button>
          <button type="button" className="secondary-button" onClick={() => { if (vault.canUse()) setServicesOpen(true); }}>Nhóm dịch vụ</button>
          <button type="button" className="icon-button" aria-label="Tùy chọn Project" onClick={() => setActionsOpen(true)}><MoreHorizontal size={19} /></button>
        </div>
        {actionsOpen && <PrivateSheet title="Tùy chọn Project" onClose={() => setActionsOpen(false)}><div className="project-options">
          <button type="button" className="secondary-button" disabled={readOnly} onClick={() => { if (vault.canUse()) { setActionsOpen(false); setEditor(project); } }}>Chỉnh sửa Project</button>
          <button type="button" className="icon-button" aria-label="Ghim Project" aria-pressed={project.pinned} disabled={readOnly} onClick={() => void perform(() => vault.updateProject(project.id, { pinned: !project.pinned }))}><Pin size={17} /></button>
          <button type="button" className="icon-button" aria-label="Yêu thích Project" aria-pressed={project.favorite} disabled={readOnly} onClick={() => void perform(() => vault.updateProject(project.id, { favorite: !project.favorite }))}><Star size={17} /></button>
          <button type="button" className="secondary-button" disabled={readOnly} onClick={() => void perform(() => vault.archiveProject(project.id, !project.archived))}><Archive size={16} />{project.archived ? "Khôi phục Project" : "Lưu trữ Project"}</button>
          <button type="button" className="danger-button" aria-label="Xóa Project" disabled={readOnly} onClick={() => { setActionsOpen(false); void deleteProject(); }}><Trash2 size={17} />Xóa Project</button>
        </div></PrivateSheet>}
      </>}
      <div className="project-filters"><input aria-label="Tìm mục trong Project" placeholder="Tìm mục…" value={itemQuery} onChange={(event) => setItemQuery(event.target.value)} />
        <select aria-label="Chế độ xem Project" value={view} onChange={(event) => setView(event.target.value as "type" | "service")}><option value="type">Theo loại dữ liệu</option><option value="service">Theo nhóm dịch vụ</option></select>
        {view === "type" && <label className="password-check"><input type="checkbox" checked={showEmpty} onChange={(event) => setShowEmpty(event.target.checked)} />Hiện nhóm trống</label>}
      </div>
      {groups.filter((group) => group.items.length || view === "type" && showEmpty).map((group) => <details className="project-item-group" key={`${location.projectId ?? "unassigned"}:${view}:${group.key}`} open={view === "type"}>
        <summary><span>{group.label}</span><span>{group.items.length}</span></summary>
        {group.items.map((item) => {
          const projects = vault.getItemProjects(item.id);
          return <div className="project-item-row" key={item.id}>
            <button type="button" className="project-item-open" onClick={() => openItem(item)}><ProviderIcon label={itemService(item)} mark={itemService(item).slice(0, 2).toUpperCase()} /><span><strong>{itemTitle(item)}</strong><small>{PROJECT_ITEM_TYPES.find((entry) => entry.type === item.type)?.label} · ••••••••</small></span></button>
            <div className="project-item-actions">{projects.length > 1 && <button type="button" className="project-shared" onClick={() => { if (vault.canUse()) setSharedId(item.id); }}>Dùng trong {projects.length} Projects</button>}
              {project && <button type="button" className="icon-button" aria-label={`Gỡ liên kết ${itemTitle(item)}`} disabled={readOnly} onClick={() => void perform(() => vault.changeProjectItems(project.id, [], [item.id]))}><Link2 size={16} /></button>}
            </div>
          </div>;
        })}
        {!group.items.length && <p className="form-help">Chưa có mục.</p>}
      </details>)}
      {!detailItems.length && <div className="empty-state"><FolderClosed size={28} /><h2>{itemQuery ? "Không tìm thấy mục" : "Chưa có mục"}</h2><p>{project ? "Thêm thông tin bảo mật hoặc liên kết mục đã có trong Vault." : "Các mục chưa thuộc Project sẽ xuất hiện tại đây."}</p></div>}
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
    {adding && project && <PrivateSheet title="Thêm mục vào Project" onClose={() => setAdding(false)}><QuickCreate canCreate={() => !readOnly} onSelect={(type, template) => { if (!vault.canUse()) return; setAdding(false); setSelected({ type, template }); }} /></PrivateSheet>}
    {linking && project && <LinkItems data={data} vault={vault} projectId={project.id} onClose={() => setLinking(false)} />}
    {servicesOpen && project && <ServiceGroups vault={vault} projectId={project.id} onClose={() => setServicesOpen(false)} />}
    {selected && <ProjectItem key={`${selected.type}:${selected.id ?? "new"}`} vault={vault} projectId={project?.id} projectName={project?.name} type={selected.type} itemId={selected.id} template={selected.template} onClose={() => setSelected(null)} onOpen={openItem} />}
    {sharedId && <PrivateSheet title="Projects đang sử dụng mục" onClose={() => setSharedId(null)}><div className="project-type-picker">{sharedProjects.map((entry) => <button type="button" className="secondary-button" key={entry.id} onClick={() => openProject(entry.id)}><ProjectIcon icon={entry.icon} color={entry.color} />{entry.name}{entry.archived ? " · Đã lưu trữ" : ""}</button>)}</div></PrivateSheet>}
  </div>;
}
