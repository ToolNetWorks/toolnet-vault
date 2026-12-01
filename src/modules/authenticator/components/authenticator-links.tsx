"use client";
import { useContext, useState } from "react";
import { ChevronRight, FolderClosed, Link2, Plus, X } from "lucide-react";
import { CurrentProjectContext, useItemLinks } from "@/components/vault/link-context";
import { ProviderIcon } from "@/components/vault/provider-icon";
import { itemTitle } from "@/core/vault/selectors/selectors";
import { relationshipEndpoints, suggestLinkItems } from "@/modules/smart-linking/utils/linking";
import type { ItemRelationshipType } from "@/core/vault/schema/types";
import { authenticatorProvider } from "../utils/presentation";

/** Uses the existing relationship engine and Vault Controller as the only source of truth. */
export function AuthenticatorLinks({ itemId, initialMode = null }: { itemId: string; initialMode?: "projects" | "account" | "data" | null }) {
  const context = useItemLinks();
  const currentProject = useContext(CurrentProjectContext);
  const [mode, setMode] = useState(initialMode);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  if (!context || context.vault.data?.version !== 3) return null;
  const { vault } = context;
  const data = context.vault.data;
  const projects = vault.getItemProjects(itemId);
  const related = vault.getRelatedItems(itemId);
  const projectDisabled = vault.busy || !vault.v3WriteEnabled;
  const relationshipDisabled = projectDisabled || !vault.smartLinkingWriteEnabled;
  async function perform(action: () => Promise<unknown>, relationships = false) {
    if ((relationships ? relationshipDisabled : projectDisabled) || !vault.canUse()) return;
    setError("");
    try { if (!await action()) setError("Không thể lưu. Hãy mở khóa lại Vault."); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể lưu liên kết."); }
  }
  const candidates = mode === "account" || mode === "data" ? suggestLinkItems(data, itemId, { query, type: mode === "account" ? "password" : "all", unlinked: true }).filter((entry) => ["password", "recovery_codes", "api_key"].includes(entry.type)) : [];
  return <section className="auth-links" aria-label="Dữ liệu và dự án liên quan">
    {!initialMode && <>
      <div className="auth-section-label"><h3>Dự án liên quan</h3><button type="button" className="icon-button" aria-label="Thêm vào dự án" disabled={projectDisabled} onClick={() => setMode(mode === "projects" ? null : "projects")}><Plus size={18} /></button></div>
      <div className="auth-related-list">{projects.map((project) => <div className="auth-related-row" key={project.id}><button type="button" onClick={() => { if (vault.canUse()) context.project(project.id); }}><FolderClosed size={19} /><span>{project.name}</span><ChevronRight size={16} /></button><button type="button" className="icon-button" aria-label={`Gỡ khỏi ${project.name}`} disabled={projectDisabled} onClick={() => { if (vault.canUse() && window.confirm(`Gỡ khỏi ${project.name}? Tài khoản 2FA vẫn được giữ trong Vault.`)) void perform(() => vault.removeItemFromProject(project.id, itemId)); }}><X size={15} /></button></div>)}</div>
      {!projects.length && <p className="form-help">Chưa thuộc dự án.</p>}
      <div className="auth-section-label"><h3>Dữ liệu liên kết</h3><button type="button" className="icon-button" aria-label="Thêm liên kết" disabled={relationshipDisabled} onClick={() => setMode(mode === "data" ? null : "data")}><Plus size={18} /></button></div>
      <div className="auth-related-list">{related.map((item) => <div className="auth-related-row" key={item.id}><button type="button" onClick={() => { if (vault.canUse()) context.open(item.id); }}><Link2 size={18} /><span>{itemTitle(item)}</span><ChevronRight size={16} /></button><button type="button" className="icon-button" aria-label={`Gỡ liên kết ${itemTitle(item)}`} disabled={relationshipDisabled} onClick={() => void perform(async () => {
        let ok = true;
        for (const link of data.relationships.filter((link) => link.sourceId === itemId && link.targetId === item.id || link.targetId === itemId && link.sourceId === item.id)) if (!await vault.removeItemRelationship(link.sourceId, link.targetId, link.type)) { ok = false; break; }
        return ok;
      }, true)}><X size={15} /></button></div>)}</div>
      {!related.length && <p className="form-help">Chưa có dữ liệu liên kết.</p>}
    </>}
    {mode === "projects" && <div className="auth-link-picker"><h3>Thêm vào dự án</h3><p className="form-help">Dùng chung tài khoản gốc, giữ nguyên khóa thiết lập.</p>{data.projects.filter((project) => !projects.some((entry) => entry.id === project.id)).map((project) => <button type="button" className="auth-choice-row" key={project.id} disabled={projectDisabled} onClick={() => void perform(() => vault.transferProjectItem(itemId, project.id))}><FolderClosed size={19} /><span>{project.name}</span><Plus size={18} /></button>)}</div>}
    {(mode === "account" || mode === "data") && <div className="auth-link-picker"><h3>{mode === "account" ? "Liên kết tài khoản" : "Liên kết dữ liệu"}</h3><input type="search" aria-label="Tìm dữ liệu liên kết" placeholder="Tìm dữ liệu liên kết..." value={query} onChange={(event) => setQuery(event.target.value)} /><p className="form-help">Chọn Liên kết để xác nhận. Gợi ý chỉ được xử lý trên thiết bị.</p>{candidates.map((entry) => {
      const provider = authenticatorProvider(entry.providers[0] ?? entry.title);
      const type: ItemRelationshipType = entry.type === "password" ? "authenticates" : entry.type === "recovery_codes" ? "recovery_for" : "related_to";
      return <div className="auth-link-candidate" key={entry.id}><ProviderIcon label={provider.label} mark={provider.mark} /><span><strong>{entry.title}</strong><small>{entry.type === "password" ? "Tài khoản" : entry.type === "recovery_codes" ? "Mã khôi phục" : "Khóa API"}</small></span><button type="button" className="auth-text-button" disabled={relationshipDisabled} onClick={() => void perform(() => { const endpoints = relationshipEndpoints(data, itemId, entry.id, type); return vault.createItemRelationship(endpoints.sourceId, endpoints.targetId, type); }, true)}>Liên kết</button></div>;
    })}{!candidates.length && <p className="form-help">Không có mục phù hợp để liên kết.</p>}</div>}
    {currentProject && <span className="sr-only">Giữ ngữ cảnh dự án hiện tại</span>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </section>;
}
