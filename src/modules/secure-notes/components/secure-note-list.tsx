"use client";
import { ProjectItem } from "@/modules/projects/components/project-item";
import { useItemLinks } from "@/components/vault/link-context";

import { useState } from "react";
import { ItemFilters, DEFAULT_ITEM_FILTERS } from "@/components/vault/item-filters";
import { PrivateListHeading } from "@/components/vault/private-list-heading";
import { usePrivateManager, toPrivateInput, type PrivateVault } from "@/components/vault/use-private-manager";
import { SecureNoteForm } from "./secure-note-form";
import { SecureNoteDetail } from "./secure-note-detail";
import { SecureNoteRow } from "./secure-note-row";
import { searchSecureNotes } from "../utils/secure-note-search";

export function SecureNoteList({ vault, onBack, initialId, initialCreate }: { vault: PrivateVault; onBack: () => void; initialId?: string; initialCreate?: boolean }) {
  const manager = usePrivateManager(vault, initialId, initialCreate);
  const links = useItemLinks();
  const [filters, setFilters] = useState(DEFAULT_ITEM_FILTERS);
  const items = vault.getItemsByType("secure_note");
  const selected = items.find((item) => item.id === manager.detailId);
  const visible = searchSecureNotes(items, filters);
  return <>
    <PrivateListHeading title="Ghi chú bảo mật" addLabel="Thêm ghi chú" vault={vault} upgrading={manager.upgrading} onBack={onBack} onAdd={() => manager.setEditor("new")} onUpgrade={() => void manager.upgrade()} />
    <ItemFilters items={items} value={filters} onChange={setFilters} />
    {manager.error && <p className="form-error" role="alert">{manager.error}</p>}
    {!visible.length && <div className="empty-state"><h2>{items.length ? "Không tìm thấy ghi chú" : "Chưa có ghi chú bảo mật"}</h2><p>Tạo ghi chú hoặc thay đổi bộ lọc.</p></div>}
    <div className="password-list">{visible.map((item) => <SecureNoteRow key={item.id} item={item} busy={vault.busy} onOpen={() => { if (vault.canUse()) manager.setDetailId(item.id); }} onFavorite={() => void manager.perform(() => vault.toggleFavorite(item.id))} onPin={() => void manager.perform(() => vault.updateItem(item.id, { pinned: !item.pinned }))} />)}</div>
    {manager.editor && (vault.data?.version === 3 ? <ProjectItem vault={vault} type="secure_note" itemId={manager.editor === "new" ? undefined : manager.editor.id} startEditing onClose={() => manager.setEditor(null)} onOpen={(item) => links?.open(item.id)} /> : <SecureNoteForm initial={manager.editor !== "new" && manager.editor.type === "secure_note" ? toPrivateInput(manager.editor) : undefined} busy={vault.busy} canUse={vault.canUse} onClose={() => manager.setEditor(null)} onSave={manager.save} />)}
    {selected && <SecureNoteDetail key={selected.id} item={selected} error={manager.error} busy={vault.busy} canUse={vault.canUse} onClose={() => manager.setDetailId(null)} onEdit={() => { if (!vault.canUse()) return; manager.setDetailId(null); manager.setEditor(selected); }}
      onDelete={() => void manager.perform(async () => { const ok = await vault.deleteItem(selected.id); if (ok) manager.setDetailId(null); return ok; })}
      onDuplicate={() => void manager.perform(() => vault.createItem({ ...toPrivateInput(selected), title: `${selected.title} (bản sao)` }))}
      onFavorite={() => void manager.perform(() => vault.toggleFavorite(selected.id))}
      onPin={() => void manager.perform(() => vault.updateItem(selected.id, { pinned: !selected.pinned }))} />}
  </>;
}
