"use client";
import { useState } from "react";
import type { useVault } from "@/core/vault/use-vault";
import type { ServiceGroup } from "@/core/vault/schema/types";
import { PrivateSheet, useCloseOnBackground } from "@/components/vault/private-item-ui";
import { SERVICE_PROVIDERS, suggestLinkItems } from "../utils/linking";

export function ServiceGroups({ vault, projectId, onClose }: { vault: ReturnType<typeof useVault>; projectId: string; onClose: () => void }) {
  const [editing, setEditing] = useState<ServiceGroup | "new" | null>(null);
  const [name, setName] = useState("");
  const [provider, setProvider] = useState("GitHub");
  const [projects, setProjects] = useState([projectId]);
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [changes, setChanges] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  useCloseOnBackground(onClose);
  if (vault.data?.version !== 3) return null;
  const data = vault.data;
  const groups = (data.serviceGroups ?? []).filter((group) => group.projectIds.includes(projectId));
  const readOnly = vault.busy || !vault.smartLinkingWriteEnabled;
  const active = groups.find((group) => group.id === selected);
  const linked = new Set(data.serviceMemberships?.filter((link) => link.groupId === selected).map((link) => link.itemId));
  function edit(group: ServiceGroup | "new") {
    if (!vault.canUse()) return;
    setEditing(group); setSelected(null); setChanges({}); setName(group === "new" ? "" : group.name); setProvider(group === "new" ? "GitHub" : group.provider); setProjects(group === "new" ? [projectId] : group.projectIds); setError("");
  }
  async function perform(action: () => Promise<boolean>) {
    if (readOnly || !vault.canUse()) return;
    setError("");
    try { if (await action()) { setEditing(null); setChanges({}); } else setError("Không thể lưu. Hãy mở khóa lại Vault."); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể lưu nhóm dịch vụ."); }
  }
  return <PrivateSheet title="Nhóm dịch vụ" onClose={onClose} error={error}>
    <p className="form-help">Mỗi tài khoản hoặc database có nhóm riêng. Nhà cung cấp không quyết định danh tính nhóm. Chia sẻ nhóm liên kết các mục gốc vào Projects đã chọn.</p>
    {!vault.smartLinkingWriteEnabled && <p className="form-help">Quản lý nhóm dịch vụ chưa được kích hoạt.</p>}
    <button type="button" className="secondary-button" disabled={readOnly} onClick={() => edit("new")}>Tạo nhóm dịch vụ</button>
    {groups.map((group) => <div className="service-group-row" key={group.id}><strong>{group.provider} · {group.name}</strong><div className="detail-actions"><button type="button" className="secondary-button" onClick={() => { if (vault.canUse()) { setSelected(group.id); setEditing(null); setChanges({}); } }}>Quản lý mục</button><button type="button" className="secondary-button" disabled={readOnly} onClick={() => edit(group)}>Sửa nhóm</button><button type="button" className="secondary-button" disabled={readOnly} onClick={() => { if (vault.canUse() && window.confirm("Xóa nhóm dịch vụ? Các mục gốc, Project và quan hệ vẫn được giữ.")) void perform(() => vault.deleteServiceGroup(group.id)); }}>Xóa nhóm</button></div></div>)}
    {editing && <form className="link-picker" onSubmit={(event) => { event.preventDefault(); void perform(() => vault.saveServiceGroup({ name, provider, projectIds: projects }, editing === "new" ? undefined : editing.id)); }}>
      <label>Tên nhóm<input aria-label="Tên nhóm dịch vụ" required maxLength={200} value={name} placeholder="Ví dụ: Neon production DB" onChange={(event) => setName(event.target.value)} /></label>
      <label>Nhà cung cấp<input aria-label="Nhà cung cấp nhóm" required maxLength={200} list="service-provider-options" value={provider} onChange={(event) => setProvider(event.target.value)} /></label><datalist id="service-provider-options">{SERVICE_PROVIDERS.map((label) => <option key={label} value={label} />)}</datalist>
      <fieldset><legend>Projects sử dụng nhóm</legend>{data.projects.map((project) => <label key={project.id}><input type="checkbox" checked={projects.includes(project.id)} onChange={(event) => setProjects((previous) => event.target.checked ? [...previous, project.id] : previous.filter((id) => id !== project.id))} />{project.name}</label>)}</fieldset>
      <p className="form-help">Thêm Project sẽ chia sẻ các mục đã có trong nhóm. Bỏ chọn Project chỉ gỡ nhóm khỏi Project; các mục vẫn thuộc Project đó.</p>
      <button type="submit" className="primary-button" disabled={readOnly || !projects.length}>Lưu nhóm dịch vụ</button>
    </form>}
    {active && <section className="link-picker"><h3>{active.provider} · {active.name}</h3><input aria-label="Tìm mục cho nhóm dịch vụ" placeholder="Tìm metadata…" value={query} onChange={(event) => setQuery(event.target.value)} />
      <p className="form-help">Chọn mục để thêm vào các Projects của nhóm. Bỏ chọn chỉ gỡ liên kết nhóm.</p>
      {suggestLinkItems(data, "", { query }).map((entry) => <label key={entry.id} className="linked-item-row"><input type="checkbox" disabled={readOnly} checked={changes[entry.id] ?? linked.has(entry.id)} onChange={(event) => { if (vault.canUse()) setChanges((previous) => ({ ...previous, [entry.id]: event.target.checked })); }} /><span>{entry.title}<small>{entry.type} · {entry.providers.join(", ")}</small></span></label>)}
      <button type="button" className="primary-button" disabled={readOnly || !Object.keys(changes).length} onClick={() => void perform(() => vault.changeServiceItems(active.id, Object.keys(changes).filter((id) => changes[id]), Object.keys(changes).filter((id) => !changes[id])))}>Lưu liên kết nhóm</button>
    </section>}
  </PrivateSheet>;
}
