"use client";

import { useState } from "react";
import { ArrowLeft, ChevronRight, MoreHorizontal, Plus, Search, Trash2 } from "lucide-react";
import type { useVault } from "@/core/vault/use-vault";
import type { ServiceGroup, VaultItem } from "@/core/vault/schema/types";
import { PrivateSheet, useCloseOnBackground } from "@/components/vault/private-item-ui";
import { ProviderIcon } from "@/components/vault/provider-icon";
import { itemTitle } from "@/core/vault/selectors/selectors";
import { PROJECT_ITEM_TYPES } from "@/modules/projects/utils/workspace";
import { SERVICE_PROVIDERS } from "../utils/linking";
import { CopyButton } from "@/components/vault/copy-button";
import { copyCredential } from "@/components/vault/copy-credential";
import { normalizeSearchText } from "@/modules/global-search/utils/search-engine";

const DETAIL_SECTIONS = [
  { label: "Tài khoản", types: ["password", "totp"] },
  { label: "Database & máy chủ", types: ["ssh", "custom"] },
  { label: "API Keys & Tokens", types: ["api_key"] },
  { label: "Dữ liệu liên quan", types: ["environment", "secure_note", "recovery_codes"] },
];

function copyLabel(item: VaultItem) {
  if (item.type === "password") return item.password ? "mật khẩu" : undefined;
  if (item.type === "api_key") return item.apiKey ? "API Key" : undefined;
  if (item.type === "ssh") return item.host ? "địa chỉ máy chủ" : undefined;
  return undefined;
}

export function ServiceGroups({ vault, projectId, onClose, initialGroupId, onAdd, onLink, onOpenItem }: {
  vault: ReturnType<typeof useVault>; projectId: string; onClose: () => void; initialGroupId?: string;
  onAdd?: (group: ServiceGroup) => void; onLink?: (group: ServiceGroup) => void; onOpenItem?: (item: VaultItem, group: ServiceGroup) => void;
}) {
  const [editing, setEditing] = useState<ServiceGroup | "new" | null>(null);
  const [name, setName] = useState("");
  const [provider, setProvider] = useState("GitHub");
  const [customProvider, setCustomProvider] = useState("");
  const [projects, setProjects] = useState([projectId]);
  const [selected, setSelected] = useState<string | null>(initialGroupId ?? null);
  const [error, setError] = useState("");
  const [providerQuery, setProviderQuery] = useState("");
  const [groupActions, setGroupActions] = useState(false);
  useCloseOnBackground(onClose);
  if (vault.data?.version !== 3) return null;
  const data = vault.data;
  const groups = (data.serviceGroups ?? []).filter((group) => group.projectIds.includes(projectId));
  const readOnly = vault.busy || !vault.smartLinkingWriteEnabled;
  const active = groups.find((group) => group.id === selected);
  const items = active ? (data.serviceMemberships ?? []).filter((link) => link.groupId === active.id).flatMap((link) => {
    const item = data.items.find((entry) => entry.id === link.itemId);
    return item && data.memberships.some((membership) => membership.projectId === projectId && membership.itemId === item.id) ? [item] : [];
  }) : [];
  function edit(group: ServiceGroup | "new") {
    if (!vault.canUse()) return;
    const known = group !== "new" && SERVICE_PROVIDERS.some((entry) => entry.toLocaleLowerCase() === group.provider.toLocaleLowerCase());
    setEditing(group); setSelected(null); setGroupActions(false); setName(group === "new" ? "" : group.name);
    setProvider(group === "new" || known ? group === "new" ? "GitHub" : group.provider : "Custom Provider");
    setCustomProvider(group !== "new" && !known ? group.provider : "");
    setProjects(group === "new" ? [projectId] : group.projectIds); setProviderQuery(""); setError("");
  }
  async function perform(action: () => Promise<boolean>, onSuccess?: () => void) {
    if (readOnly || !vault.canUse()) return;
    setError("");
    try { if (await action()) { setEditing(null); onSuccess?.(); } else setError("Không thể lưu. Hãy mở khóa lại Vault."); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể lưu nhóm dịch vụ."); }
  }
  const providerValue = provider === "Custom Provider" ? customProvider.trim() : provider.trim();
  const typeLabel = (type: string) => PROJECT_ITEM_TYPES.find((entry) => entry.type === type)?.label ?? type;

  return <PrivateSheet title={active ? active.name : editing ? editing === "new" ? "Tạo nhóm dịch vụ" : "Sửa nhóm dịch vụ" : "Nhóm dịch vụ"} className="service-groups-sheet" onClose={onClose} error={error}>
    {editing ? <form className="service-group-form" onSubmit={(event) => { event.preventDefault(); void perform(() => vault.saveServiceGroup({ name, provider: providerValue, projectIds: projects }, editing === "new" ? undefined : editing.id), () => setEditing(null)); }}>
      <label>Nhà cung cấp</label>
      <label className="service-provider-search"><Search size={16} /><input type="search" aria-label="Tìm nhà cung cấp" value={providerQuery} onChange={(event) => setProviderQuery(event.target.value)} placeholder="Tìm nhà cung cấp…" /></label>
      <div className="service-provider-grid">{SERVICE_PROVIDERS.filter((value) => value !== "Custom Provider" && normalizeSearchText(value).includes(normalizeSearchText(providerQuery))).map((value) => <button type="button" key={value} className="service-provider-choice" aria-pressed={provider === value} onClick={() => setProvider(value)}><ProviderIcon label={value} mark={value.slice(0, 2).toUpperCase()} /><span>{value}</span></button>)}<button type="button" className="service-provider-choice" aria-pressed={provider === "Custom Provider"} onClick={() => setProvider("Custom Provider")}><ProviderIcon label="Dịch vụ tùy chỉnh" mark="+" /><span>Tùy chỉnh</span></button></div>
      {provider === "Custom Provider" && <label>Tên dịch vụ<input aria-label="Tên dịch vụ tùy chỉnh" required maxLength={200} value={customProvider} onChange={(event) => setCustomProvider(event.target.value)} placeholder="Ví dụ: Internal API" /></label>}
      <label>Tên nhóm<input aria-label="Tên nhóm dịch vụ" required maxLength={200} value={name} placeholder="Ví dụ: Neon Production" onChange={(event) => setName(event.target.value)} /></label>
      <details className="service-group-advanced"><summary>Chia sẻ nhóm với Project khác</summary><fieldset><legend>Projects sử dụng nhóm</legend>{data.projects.map((project) => <label key={project.id}><input type="checkbox" checked={projects.includes(project.id)} onChange={(event) => setProjects((previous) => event.target.checked ? [...previous, project.id] : previous.filter((id) => id !== project.id))} />{project.name}</label>)}</fieldset><p className="form-help">Mục trong nhóm sẽ được liên kết với các Project đã chọn.</p></details>
      <div className="form-actions"><button type="button" className="secondary-button" disabled={readOnly} onClick={() => setEditing(null)}>Hủy</button><button type="submit" className="primary-button" disabled={readOnly || !name.trim() || !providerValue || !projects.length}>Lưu nhóm</button></div>
    </form> : active ? <>
      <div className="service-group-detail-heading"><button type="button" className="icon-button" aria-label="Quay lại nhóm dịch vụ" onClick={() => { setSelected(null); setGroupActions(false); }}><ArrowLeft size={18} /></button><ProviderIcon label={active.provider} mark={active.provider.slice(0, 2).toUpperCase()} /><div><strong>{active.name}</strong><small>{active.provider} · {items.length} mục</small></div><button type="button" className="icon-button" aria-label="Tùy chọn nhóm dịch vụ" aria-expanded={groupActions} onClick={() => setGroupActions(!groupActions)}><MoreHorizontal size={18} /></button></div>
      <div className="service-group-detail-actions"><button type="button" className="secondary-button" disabled={readOnly} onClick={() => onAdd?.(active)}><Plus size={16} />Thêm dữ liệu</button><button type="button" className="secondary-button" disabled={readOnly} onClick={() => onLink?.(active)}>Liên kết dữ liệu</button></div>
      {groupActions && <div className="service-group-detail-actions service-group-management"><button type="button" className="secondary-button" disabled={readOnly} onClick={() => { setGroupActions(false); edit(active); }}>Đổi tên hoặc sửa nhóm</button><button type="button" className="danger-button" disabled={readOnly} onClick={() => { if (vault.canUse() && window.confirm("Xóa nhóm này? Dữ liệu gốc và liên kết Project vẫn được giữ.")) void perform(() => vault.deleteServiceGroup(active.id), () => { setSelected(null); setGroupActions(false); }); }}><Trash2 size={16} />Xóa nhóm</button></div>}
      {items.length ? <div className="service-group-detail-list">{DETAIL_SECTIONS.map((section) => {
        const entries = items.filter((item) => section.types.includes(item.type));
        return entries.length > 0 && <section key={section.label}><h3>{section.label}</h3>{entries.map((item) => <div className="service-group-detail-row" key={item.id}><button type="button" className="service-group-item" onClick={() => { if (vault.canUse()) onOpenItem?.(item, active); }}><span><strong>{itemTitle(item)}</strong><small>{typeLabel(item.type)}{vault.getItemProjects(item.id).length > 1 ? ` · Chia sẻ · ${vault.getItemProjects(item.id).length} Projects` : ""}</small></span><ChevronRight size={17} /></button>{copyLabel(item) && <CopyButton compact label={copyLabel(item)!} onCopy={async () => {
          if (!vault.canUse()) return false;
          const current = vault.getItemById(item.id);
          const value = current?.type === "password" ? current.password : current?.type === "api_key" ? current.apiKey : current?.type === "ssh" ? current.host : "";
          if (!value || !vault.canUse()) return false;
          return copyCredential(value, vault.canUse, vault.getSessionGeneration);
        }} />}</div>)}</section>;
      })}</div> : <div className="service-group-empty"><p>Nhóm này chưa có dữ liệu.</p></div>}
    </> : <>
      <p className="form-help">Nhóm riêng cho từng tài khoản, môi trường hoặc máy chủ. Xóa nhóm không xóa dữ liệu gốc.</p>
      {!vault.smartLinkingWriteEnabled && <p className="form-help">Quản lý nhóm dịch vụ chưa được kích hoạt.</p>}
      <button type="button" className="secondary-button service-group-new" disabled={readOnly} onClick={() => edit("new")}><Plus size={17} />Tạo nhóm dịch vụ</button>
      {groups.length ? <div className="service-group-list">{groups.map((group) => {
        const count = (data.serviceMemberships ?? []).filter((link) => link.groupId === group.id && data.memberships.some((membership) => membership.projectId === projectId && membership.itemId === link.itemId)).length;
        return <button type="button" className="service-group-row" key={group.id} onClick={() => { if (vault.canUse()) { setGroupActions(false); setSelected(group.id); } }}><ProviderIcon label={group.provider} mark={group.provider.slice(0, 2).toUpperCase()} /><span><strong>{group.name}</strong><small>{group.provider} · {count} mục</small></span><ChevronRight size={17} /></button>;
      })}</div> : <div className="service-group-empty"><p>Chưa có nhóm dịch vụ.</p><button type="button" className="project-text-button" onClick={() => edit("new")}>Tạo nhóm dịch vụ</button></div>}
    </>}
  </PrivateSheet>;
}
