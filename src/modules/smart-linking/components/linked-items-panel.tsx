"use client";
import { useContext, useEffect, useState } from "react";
import { CurrentProjectContext, useItemLinks } from "@/components/vault/link-context";
import { itemTitle } from "@/core/vault/selectors/selectors";
import { ITEM_RELATIONSHIP_TYPES, type ItemRelationshipType, type VaultItemType } from "@/core/vault/schema/types";
import { PROJECT_ITEM_TYPES } from "@/modules/projects/utils/workspace";
import { itemProviders, linkProviderMap, RELATIONSHIP_LABELS, relationshipEndpoints, suggestLinkItems } from "../utils/linking";
import { ChevronRight, Folder, Link2Off, Plus } from "lucide-react";
import { ProviderIcon } from "@/components/vault/provider-icon";
import { providerMark } from "@/modules/api-keys/utils/providers";

export function LinkedItemsPanel({ itemId }: { itemId: string }) {
  const context = useItemLinks();
  const currentProject = useContext(CurrentProjectContext);
  const [mode, setMode] = useState<"links" | "create" | "projects" | null>(null);
  const [query, setQuery] = useState("");
  const [project, setProject] = useState("");
  const [provider, setProvider] = useState("");
  const [type, setType] = useState<VaultItemType | "all">("all");
  const [favorite, setFavorite] = useState(false);
  const [unlinked, setUnlinked] = useState(true);
  const [relation, setRelation] = useState<ItemRelationshipType>("related_to");
  const [target, setTarget] = useState("");
  const [source, setSource] = useState(currentProject ?? "");
  const [creationProject, setCreationProject] = useState<string | null>(null);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [membershipGroup, setMembershipGroup] = useState("");
  useEffect(() => {
    const open = (event: Event) => {
      const detail = (event as CustomEvent<{ itemId: string; mode: "links" | "projects" }>).detail;
      if (detail.itemId === itemId && context?.vault.canUse()) { setMode(detail.mode); document.getElementById(`item-links-${itemId}`)?.scrollIntoView({ block: "nearest" }); }
    };
    window.addEventListener("vault:item-action", open);
    return () => window.removeEventListener("vault:item-action", open);
  }, [itemId, context]);
  if (!context || context.vault.data?.version !== 3) return null;
  const { vault } = context;
  const data = context.vault.data;
  const item = data.items.find((entry) => entry.id === itemId);
  if (!item) return null;
  const projects = vault.getItemProjects(itemId);
  const records = data.relationships.filter((link) => link.sourceId === itemId || link.targetId === itemId);
  const groups = (data.serviceGroups ?? []).filter((group) => data.serviceMemberships?.some((link) => link.groupId === group.id && link.itemId === itemId));
  const selectedProject = creationProject ?? currentProject ?? projects[0]?.id ?? "";
  const eligibleGroups = groups.filter((group) => !selectedProject || group.projectIds.includes(selectedProject));
  const selectedGroup = groupId ?? (eligibleGroups.length === 1 ? eligibleGroups[0].id : "");
  const readOnly = vault.busy || !vault.v3WriteEnabled || (data.serviceGroups !== undefined && !vault.smartLinkingWriteEnabled);
  function alreadyLinked(targetId: string) {
    const endpoints = relationshipEndpoints(data, itemId, targetId, relation);
    return records.some((link) => link.type === relation && ((link.sourceId === endpoints.sourceId && link.targetId === endpoints.targetId) || (relation === "related_to" && link.sourceId === endpoints.targetId && link.targetId === endpoints.sourceId)));
  }
  async function perform(action: () => Promise<unknown>) {
    if (readOnly || !vault.canUse()) return;
    setError("");
    try { if (!await action()) setError("Không thể lưu. Hãy mở khóa lại Vault."); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể lưu liên kết."); }
  }
  const providers = [...new Set([...linkProviderMap(data).values()].flat())].sort();
  const toggle = (next: typeof mode) => { if (vault.canUse()) { setMode(mode === next ? null : next); setError(""); } };
  return <section id={`item-links-${itemId}`} className="linked-items-panel" aria-label="Liên kết dữ liệu">
    <h3>Dữ liệu liên kết</h3>
    <div className="credential-linked-list">
    {records.map((link) => {
      const other = data.items.find((entry) => entry.id === (link.sourceId === itemId ? link.targetId : link.sourceId));
      const provider = itemProviders(data, other?.id ?? "")[0] ?? "";
      return other && <div className="linked-item-row" key={`${link.sourceId}:${link.targetId}:${link.type}`}><button type="button" className="credential-link-open" onClick={() => { if (vault.canUse()) context.open(other.id); }}><ProviderIcon label={provider || other.type} mark={providerMark(provider || other.type)} /><span><strong>{itemTitle(other)}</strong><small>{PROJECT_ITEM_TYPES.find((entry) => entry.type === other.type)?.label} · {RELATIONSHIP_LABELS[link.type]}</small></span><ChevronRight size={16} /></button><button type="button" className="icon-button" aria-label={`Gỡ liên kết ${itemTitle(other)}`} disabled={readOnly} onClick={() => void perform(() => vault.removeItemRelationship(link.sourceId, link.targetId, link.type))}><Link2Off size={16} /></button></div>;
    })}
    {!records.length && <p className="form-help">Chưa có dữ liệu liên kết.</p>}
    </div>
    <div className="detail-actions"><button type="button" className="secondary-button" disabled={readOnly} onClick={() => toggle("links")}><Plus size={15} />Thêm liên kết</button><button type="button" className="secondary-button" disabled={readOnly} onClick={() => toggle("create")}>Tạo dữ liệu liên quan</button></div>
    <h3>Projects liên quan{projects.length > 1 && <small className="credential-shared-count">Chia sẻ trong {projects.length} Projects</small>}</h3>
    <div className="credential-project-list">{projects.map((entry) => <div className="item-project-link" key={entry.id}><button type="button" className="credential-link-open" onClick={() => { if (vault.canUse()) context.project(entry.id); }}><Folder size={18} /><span><strong>{entry.name}</strong><small>{groups.filter((group) => group.projectIds.includes(entry.id)).map((group) => group.name).join(", ") || "Mục gốc trong Vault"}</small></span><ChevronRight size={16} /></button></div>)}{!projects.length && <p className="form-help">Chưa thuộc Project.</p>}</div>
    <div className="detail-actions"><button type="button" className="secondary-button" disabled={readOnly} onClick={() => toggle("projects")}>Thêm vào Project</button><button type="button" className="secondary-button" disabled={readOnly} onClick={() => toggle("projects")}>Chia sẻ / Di chuyển</button></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {mode === "links" && <div className="link-picker">
      <input aria-label="Tìm dữ liệu liên kết" placeholder="Tìm theo metadata…" value={query} onChange={(event) => setQuery(event.target.value)} />
      <select aria-label="Lọc Project liên kết" value={project} onChange={(event) => setProject(event.target.value)}><option value="">Tất cả Projects</option>{data.projects.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select>
      <select aria-label="Lọc nhà cung cấp" value={provider} onChange={(event) => setProvider(event.target.value)}><option value="">Tất cả nhà cung cấp</option>{providers.map((label) => <option key={label}>{label}</option>)}</select>
      <select aria-label="Lọc loại liên kết" value={type} onChange={(event) => setType(event.target.value as VaultItemType | "all")}><option value="all">Tất cả loại dữ liệu</option>{PROJECT_ITEM_TYPES.map((entry) => <option key={entry.type} value={entry.type}>{entry.label}</option>)}</select>
      <label><input type="checkbox" checked={favorite} onChange={(event) => setFavorite(event.target.checked)} />Yêu thích</label><label><input type="checkbox" checked={unlinked} onChange={(event) => setUnlinked(event.target.checked)} />Chưa liên kết</label>
      <label>Loại quan hệ<select aria-label="Loại quan hệ" value={relation} onChange={(event) => setRelation(event.target.value as ItemRelationshipType)}>{ITEM_RELATIONSHIP_TYPES.map((entry) => <option key={entry} value={entry}>{RELATIONSHIP_LABELS[entry]}</option>)}</select></label>
      <p className="form-help">Gợi ý theo nhà cung cấp và Project trên thiết bị. Chọn “Liên kết” để xác nhận.</p>
      {suggestLinkItems(data, itemId, { query, projectId: project, provider, type, favorite, unlinked }).map((entry) => <div className="linked-item-row" key={entry.id}><span><strong>{entry.title}</strong><small>{entry.type} · {entry.providers.join(", ")}{entry.linked ? " · Đã liên kết" : ""}</small></span><button type="button" className="secondary-button" disabled={readOnly || alreadyLinked(entry.id)} onClick={() => void perform(() => { const endpoints = relationshipEndpoints(data, itemId, entry.id, relation); return vault.createItemRelationship(endpoints.sourceId, endpoints.targetId, relation); })}>Liên kết</button></div>)}
    </div>}
    {mode === "create" && <div className="link-picker">
      <label>Project cho mục mới<select aria-label="Project cho mục liên quan" value={selectedProject} onChange={(event) => { setCreationProject(event.target.value); setGroupId(""); }}><option value="">Không thuộc Project</option>{data.projects.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
      <label>Nhóm dịch vụ<select aria-label="Nhóm cho mục liên quan" value={selectedGroup} onChange={(event) => setGroupId(event.target.value)}><option value="">Không có nhóm</option>{eligibleGroups.map((entry) => <option key={entry.id} value={entry.id}>{entry.provider} · {entry.name}</option>)}</select></label>
      <p className="form-help">Chỉ điền trước nhà cung cấp và Project. Mục mới và liên kết được lưu cùng lúc.{selectedGroup && " Mục mới được chia sẻ trong các Projects của nhóm đã chọn."}</p>
      <div className="project-type-picker">{PROJECT_ITEM_TYPES.map((entry) => <button key={entry.type} type="button" className="secondary-button" disabled={readOnly} onClick={() => { if (vault.canUse()) context.create(entry.type, eligibleGroups.find((group) => group.id === selectedGroup)?.provider ?? itemProviders(data, itemId)[0] ?? "", { sourceId: itemId, projectIds: selectedProject ? [selectedProject] : [], groupId: selectedGroup || undefined, type: entry.type === "totp" ? "authenticates" : entry.type === "recovery_codes" ? "recovery_for" : entry.type === "api_key" ? "token_for" : entry.type === "environment" ? "environment_for" : "related_to" }); }}>Thêm {entry.label}</button>)}</div>
    </div>}
    {mode === "projects" && <div className="link-picker">
      <p className="form-help">Thêm liên kết chia sẻ mục gốc; Di chuyển gỡ khỏi Project nguồn. Gỡ liên kết giữ nguyên mục và các quan hệ. Nhân bản và Xóa vĩnh viễn nằm ở phần thao tác mục.</p>
      <label>Project đích<select aria-label="Project đích" value={target} onChange={(event) => setTarget(event.target.value)}><option value="">Chọn Project</option>{data.projects.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
      <button type="button" className="secondary-button" disabled={readOnly || !target} onClick={() => void perform(() => vault.transferProjectItem(itemId, target))}>Thêm liên kết Project</button>
      <label>Project nguồn<select aria-label="Project nguồn" value={source} onChange={(event) => setSource(event.target.value)}><option value="">Chọn Project</option>{projects.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
      <button type="button" className="secondary-button" disabled={readOnly || !target || !source || source === target} onClick={() => void perform(() => vault.transferProjectItem(itemId, target, source))}>Di chuyển</button>
      {projects.map((entry) => <button type="button" className="secondary-button" disabled={readOnly} key={entry.id} onClick={() => void perform(() => vault.removeItemFromProject(entry.id, itemId))}>Gỡ khỏi {entry.name}</button>)}
      <label>Nhóm dịch vụ<select aria-label="Quản lý nhóm dịch vụ" value={membershipGroup} onChange={(event) => setMembershipGroup(event.target.value)}><option value="">Chọn nhóm dịch vụ</option>{(data.serviceGroups ?? []).map((group) => <option key={group.id} value={group.id}>{group.provider} · {group.name}{groups.some((entry) => entry.id === group.id) ? " · Đã tham gia" : ""}</option>)}</select></label>
      <p className="form-help">Thêm vào nhóm chia sẻ mục gốc trong các Projects của nhóm. Gỡ nhóm giữ nguyên credential và Projects.</p>
      <button type="button" className="secondary-button" disabled={readOnly || !membershipGroup} onClick={() => void perform(() => groups.some((group) => group.id === membershipGroup) ? vault.changeServiceItems(membershipGroup, [], [itemId]) : vault.changeServiceItems(membershipGroup, [itemId]))}>{groups.some((group) => group.id === membershipGroup) ? "Gỡ khỏi nhóm" : "Thêm vào nhóm"}</button>
    </div>}
  </section>;
}
