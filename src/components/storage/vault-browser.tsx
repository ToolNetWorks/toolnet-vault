"use client";

import { useState } from "react";
import { ChevronRight, Plus, Search } from "lucide-react";
import type { VaultDataWithItems, VaultItem, VaultItemType } from "@/core/vault/schema/types";
import { itemTitle } from "@/core/vault/selectors/selectors";
import { itemTypeLabel } from "@/modules/global-search/components/global-search";
import { itemService, PROJECT_ITEM_TYPES } from "@/modules/projects/utils/workspace";
import { ProviderIcon } from "@/components/vault/provider-icon";
import { PrivateSheet } from "@/components/vault/private-item-ui";

export function VaultBrowser({ data, onOpen, onCreate, onManage, canCreate }: { data: VaultDataWithItems; onOpen: (item: VaultItem) => void; onCreate: (type: VaultItemType) => void; onManage: (type: VaultItemType) => void; canCreate: (type: VaultItemType) => boolean }) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState("all");
  const [facet, setFacet] = useState("");
  const [adding, setAdding] = useState(false);
  const projects = data.version === 3 ? data.projects.map((project) => ({ id: project.id, name: project.name })) : [...new Set(data.items.map((item) => item.project).filter(Boolean))].map((name) => ({ id: name, name }));
  const providers = [...new Set(data.items.map(itemService))].sort();
  const hasProject = (item: VaultItem, projectId?: string) => data.version === 3 ? data.memberships.some((membership) => membership.itemId === item.id && (!projectId || membership.projectId === projectId)) : Boolean(item.project && (!projectId || item.project === projectId));
  const items = data.items.filter((item) => {
    if (view === "favorite" && !item.favorite) return false;
    if (view === "unassigned" && hasProject(item)) return false;
    if (facet && view === "type" && item.type !== facet) return false;
    if (facet && view === "provider" && itemService(item) !== facet) return false;
    if (facet && view === "project" && !hasProject(item, facet)) return false;
    return `${itemTitle(item)} ${itemService(item)} ${item.category} ${(item.tags ?? []).join(" ")}`.toLowerCase().includes(query.trim().toLowerCase());
  }).sort((a, b) => itemTitle(a).localeCompare(itemTitle(b)));
  return <div className="vault-browser">
    <div className="page-heading"><h1>Vault</h1><button className="primary-button" type="button" onClick={() => setAdding(true)}><Plus size={18} />Thêm</button></div>
    <nav className="vault-type-shortcuts" aria-label="Mở nhóm dữ liệu">{PROJECT_ITEM_TYPES.map((entry) => { const label = entry.type === "password" ? "Mở mật khẩu" : entry.type === "api_key" ? "Mở API Keys" : entry.type === "ssh" ? "Mở VPS & SSH" : entry.type === "environment" ? "Mở Environment Variables" : entry.type === "custom" ? "Mở Kho tùy chỉnh" : `Mở ${entry.label}`; const ariaLabel = entry.type === "password" ? "Mở Mật khẩu" : entry.type === "api_key" ? "Mở API Keys & Tokens" : label; return <button type="button" key={entry.type} aria-label={ariaLabel} onClick={() => onManage(entry.type)}>{label}</button>; })}</nav>
    <div className="browser-toolbar"><div className="search-box"><Search size={18} /><input aria-label="Tìm trong Vault" placeholder="Tìm mục…" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
      <select className="filter-select" aria-label="Xem Vault" value={view} onChange={(event) => { setView(event.target.value); setFacet(""); }}><option value="all">Tất cả mục</option><option value="type">Theo loại dữ liệu</option><option value="provider">Theo nhà cung cấp</option><option value="project">Theo Project</option><option value="favorite">Yêu thích</option><option value="unassigned">Chưa thuộc Project</option></select>
      {["type", "provider", "project"].includes(view) && <select className="filter-select" aria-label="Lọc danh sách Vault" value={facet} onChange={(event) => setFacet(event.target.value)}><option value="">Tất cả</option>{view === "type" ? PROJECT_ITEM_TYPES.map((entry) => <option key={entry.type} value={entry.type}>{entry.label}</option>) : view === "provider" ? providers.map((provider) => <option key={provider}>{provider}</option>) : projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select>}
    </div>
    {view === "type" && facet && <button type="button" className="secondary-button type-tools" onClick={() => onManage(facet as VaultItemType)}>Công cụ {itemTypeLabel(facet as VaultItemType)}</button>}
    <div className="section-heading"><span>{items.length} mục</span></div>
    <div className="vault-item-list">{items.map((item) => <button type="button" className="vault-item-row" key={item.id} onClick={() => onOpen(item)}><ProviderIcon label={itemService(item)} mark={itemService(item).slice(0, 2).toUpperCase()} /><span><strong>{itemTitle(item)}</strong><small>{itemTypeLabel(item.type)} · {itemService(item)}</small></span><ChevronRight size={16} aria-hidden="true" /></button>)}</div>
    {!items.length && <div className="empty-state"><Search size={26} /><h2>{query || view !== "all" ? "Không tìm thấy mục" : "Vault chưa có mục"}</h2><p>Thêm mục mới hoặc thay đổi bộ lọc.</p></div>}
    {adding && <PrivateSheet title="Thêm vào Vault" onClose={() => setAdding(false)}><div className="project-type-picker">{PROJECT_ITEM_TYPES.map((entry) => <button className="secondary-button" type="button" key={entry.type} disabled={!canCreate(entry.type)} onClick={() => { setAdding(false); onCreate(entry.type); }}>{entry.label}<Plus size={17} /></button>)}</div></PrivateSheet>}
  </div>;
}
