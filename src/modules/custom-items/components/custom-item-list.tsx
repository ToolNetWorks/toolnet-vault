"use client";
import { ProjectItem } from "@/modules/projects/components/project-item";
import { useItemLinks } from "@/components/vault/link-context";

import { useState } from "react";
import type { useVault } from "@/core/vault/use-vault";
import type { CustomItem } from "@/core/vault/schema/types";
import { ItemFilters, DEFAULT_ITEM_FILTERS } from "@/components/vault/item-filters";
import { PrivateListHeading } from "@/components/vault/private-list-heading";
import { usePrivateManager } from "@/components/vault/use-private-manager";
import { CustomItemDetail } from "./custom-item-detail";
import { CustomItemForm } from "./custom-item-form";
import { CustomItemRow } from "./custom-item-row";
import { duplicateCustomInput, toCustomInput, type CustomItemInput } from "../utils/custom-item";
import { searchCustomItems } from "../utils/custom-item-search";

export function CustomItemList({ vault, onBack, initialId, initialCreate }: { vault: ReturnType<typeof useVault>; onBack: () => void; initialId?: string; initialCreate?: boolean }) {
  const manager = usePrivateManager(vault, initialId, initialCreate);
  const links = useItemLinks();
  const [filters, setFilters] = useState(DEFAULT_ITEM_FILTERS);
  const items: CustomItem[] = vault.getItemsByType("custom");
  const selected = items.find((item) => item.id === manager.detailId);
  const visible = searchCustomItems(items, filters);
  return <>
    <PrivateListHeading title="Kho tùy chỉnh" addLabel="Thêm mục tùy chỉnh" vault={vault} upgrading={manager.upgrading} onBack={onBack} onAdd={() => manager.setEditor("new")} onUpgrade={() => void manager.upgrade()} />
    <ItemFilters items={items} value={filters} onChange={setFilters} />
    {manager.error && <p className="form-error" role="alert">{manager.error}</p>}
    {!visible.length && <div className="empty-state"><h2>{items.length ? "Không tìm thấy mục" : "Chưa có mục tùy chỉnh"}</h2><p>Thêm mục, chọn mẫu hoặc thay đổi bộ lọc.</p></div>}
    <div className="password-list">{visible.map((item) => <CustomItemRow key={item.id} item={item} busy={vault.busy} onOpen={() => { if (vault.canUse()) manager.setDetailId(item.id); }} onFavorite={() => void manager.perform(() => vault.toggleFavorite(item.id))} />)}</div>
    {manager.editor && (vault.data?.version === 3 ? <ProjectItem vault={vault} type="custom" itemId={manager.editor === "new" ? undefined : manager.editor.id} startEditing onClose={() => manager.setEditor(null)} onOpen={(item) => links?.open(item.id)} /> : <CustomItemForm initial={manager.editor !== "new" && manager.editor.type === "custom" ? toCustomInput(manager.editor) : undefined} busy={vault.busy} canUse={vault.canUse} onClose={() => manager.setEditor(null)} onSave={(input: CustomItemInput) => manager.save(input)} />)}
    {selected && <CustomItemDetail key={selected.id} item={selected} error={manager.error} busy={vault.busy} canUse={vault.canUse} onClose={() => manager.setDetailId(null)} onEdit={() => { if (!vault.canUse()) return; manager.setDetailId(null); manager.setEditor(selected); }} onDelete={() => void manager.perform(async () => { const ok = await vault.deleteItem(selected.id); if (ok) manager.setDetailId(null); return ok; })} onDuplicate={() => void manager.perform(() => vault.createItem({ ...duplicateCustomInput(selected), title: `${selected.title} (bản sao)` }))} onFavorite={() => void manager.perform(() => vault.toggleFavorite(selected.id))} />}
  </>;
}
