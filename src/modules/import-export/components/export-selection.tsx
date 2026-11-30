"use client";

import { useState } from "react";

import { VAULT_ITEM_TYPES } from "@/core/vault/schema/types";
import type { VaultDataWithItems, VaultItemType } from "@/core/vault/schema/types";

import { selectExportItems } from "../utils/export-selection";
import type { ExportScope } from "../utils/export-selection";

interface Props {
  data: VaultDataWithItems | null;
  scope: ExportScope;
  onScope: (scope: ExportScope) => void;
  selectedIds: ReadonlySet<string>;
  onToggle: (id: string) => void;
}

export function ExportSelection({ data, scope, onScope, selectedIds, onToggle }: Props) {
  const [type, setType] = useState<VaultItemType>("password");
  const [project, setProject] = useState("");
  const [category, setCategory] = useState("");
  const items = data?.items ?? [];
  const projects = data?.version === 3 ? [...new Set(data.projects.map((project) => project.name))] : [...new Set(items.map((item) => item.project).filter(Boolean))];
  const categories = [...new Set(items.map((item) => item.category).filter(Boolean))];
  const count = selectExportItems(data, scope).length;

  return (
    <div className="ie-step">
      <div className="ie-scope-grid" role="group" aria-label="Phạm vi xuất">
        <button type="button" className={scope.kind === "all" ? "ie-source active" : "ie-source"} aria-pressed={scope.kind === "all"} onClick={() => onScope({ kind: "all" })}>
          <strong>Toàn bộ Vault</strong><span>Mặc định</span>
        </button>
        <button type="button" className={scope.kind === "favorites" ? "ie-source active" : "ie-source"} aria-pressed={scope.kind === "favorites"} onClick={() => onScope({ kind: "favorites" })}>
          <strong>Yêu thích</strong><span>Item đã đánh dấu</span>
        </button>
        <button type="button" className={scope.kind === "items" ? "ie-source active" : "ie-source"} aria-pressed={scope.kind === "items"} onClick={() => onScope({ kind: "items", ids: [...selectedIds] })}>
          <strong>Item được chọn</strong><span>Chọn thủ công</span>
        </button>
      </div>

      <div className="ie-mapping-row">
        <label htmlFor="ie-export-type">Theo loại item</label>
        <div className="ie-inline">
          <select id="ie-export-type" className="filter-select" value={type} onChange={(event) => setType(event.target.value as VaultItemType)}>
            {VAULT_ITEM_TYPES.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
          </select>
          <button type="button" className="secondary-button" onClick={() => onScope({ kind: "type", type })}>Chọn</button>
        </div>
      </div>

      <div className="ie-mapping-row">
        <label htmlFor="ie-export-project">Theo project</label>
        <div className="ie-inline">
          <select id="ie-export-project" className="filter-select" value={project} onChange={(event) => setProject(event.target.value)}>
            <option value="">--</option>
            {projects.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
          </select>
          <button type="button" className="secondary-button" disabled={!project} onClick={() => onScope({ kind: "project", project })}>Chọn</button>
        </div>
      </div>

      <div className="ie-mapping-row">
        <label htmlFor="ie-export-category">Theo danh mục</label>
        <div className="ie-inline">
          <select id="ie-export-category" className="filter-select" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">--</option>
            {categories.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
          </select>
          <button type="button" className="secondary-button" disabled={!category} onClick={() => onScope({ kind: "category", category })}>Chọn</button>
        </div>
      </div>

      {scope.kind === "items" && (
        <div className="ie-item-list">
          {items.map((item) => (
            <label key={item.id} className="ie-item-row ie-item-select">
              <input
                type="checkbox"
                checked={selectedIds.has(item.id)}
                onChange={() => {
                  const next = new Set(selectedIds);
                  if (next.has(item.id)) next.delete(item.id);
                  else next.add(item.id);
                  onToggle(item.id);
                }}
              />
              <span className="ie-item-title">{item.title}</span>
              <span className="ie-item-meta">{item.type}</span>
            </label>
          ))}
        </div>
      )}

      <p className="form-help" role="status">Đang chọn {count} item.</p>
    </div>
  );
}
