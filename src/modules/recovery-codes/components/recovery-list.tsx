"use client";
import { ProjectItem } from "@/modules/projects/components/project-item";
import { useItemLinks } from "@/components/vault/link-context";

import { useState } from "react";
import { ItemFilters, DEFAULT_ITEM_FILTERS } from "@/components/vault/item-filters";
import { PrivateListHeading } from "@/components/vault/private-list-heading";
import { usePrivateManager, toPrivateInput, type PrivateVault } from "@/components/vault/use-private-manager";
import { RecoveryForm } from "./recovery-form";
import { RecoveryDetail } from "./recovery-detail";
import { RecoveryRow } from "./recovery-row";
import { searchRecoveryCodes } from "../utils/recovery-search";
import { recoveryEntries } from "../utils/recovery-validation";
import { RECOVERY_INDEPENDENT_WARNING } from "../utils/recovery-export";

export function RecoveryList({ vault, onBack, initialId, initialCreate, onOpenPassword, onOpenAuthenticator }: { vault: PrivateVault; onBack: () => void; initialId?: string; initialCreate?: boolean; onOpenPassword: (id: string) => void; onOpenAuthenticator: (id?: string) => void }) {
  const manager = usePrivateManager(vault, initialId, initialCreate);
  const links = useItemLinks();
  const [filters, setFilters] = useState(DEFAULT_ITEM_FILTERS);
  const items = vault.getItemsByType("recovery_codes");
  const passwords = vault.getItemsByType("password");
  const totps = vault.getTotpItems();
  const selected = items.find((item) => item.id === manager.detailId);
  const visible = searchRecoveryCodes(items, filters);
  return <>
    <PrivateListHeading title="Recovery Codes" addLabel="Thêm Recovery Codes" vault={vault} upgrading={manager.upgrading} onBack={onBack} onAdd={() => manager.setEditor("new")} onUpgrade={() => void manager.upgrade()} />
    <ItemFilters items={items} value={filters} onChange={setFilters} recovery />
    {manager.error && <p className="form-error" role="alert">{manager.error}</p>}
    {!visible.length && <div className="empty-state"><h2>{items.length ? "Không tìm thấy nhóm mã" : "Chưa có Recovery Codes"}</h2><p>Thêm nhóm mã hoặc thay đổi bộ lọc.</p></div>}
    <div className="password-list">{visible.map((item) => <RecoveryRow key={item.id} item={item} busy={vault.busy} onOpen={() => { if (vault.canUse()) manager.setDetailId(item.id); }} onFavorite={() => void manager.perform(() => vault.toggleFavorite(item.id))} />)}</div>
    <p className="form-help">{RECOVERY_INDEPENDENT_WARNING}</p>
    {manager.editor && (vault.data?.version === 3 ? <ProjectItem vault={vault} type="recovery_codes" itemId={manager.editor === "new" ? undefined : manager.editor.id} startEditing onClose={() => manager.setEditor(null)} onOpen={(item) => links?.open(item.id)} /> : <RecoveryForm initial={manager.editor !== "new" && manager.editor.type === "recovery_codes" ? toPrivateInput({ ...manager.editor, codes: recoveryEntries(manager.editor) }) : undefined} passwords={passwords} totps={totps} busy={vault.busy} canUse={vault.canUse} onClose={() => manager.setEditor(null)} onSave={manager.save} />)}
    {selected && <RecoveryDetail key={selected.id} item={selected} error={manager.error} password={passwords.find((item) => item.id === selected.passwordId)} totp={totps.find((item) => item.id === selected.totpId)} busy={vault.busy} canUse={vault.canUse} onClose={() => manager.setDetailId(null)} onEdit={() => { if (!vault.canUse()) return; manager.setDetailId(null); manager.setEditor({ ...selected, codes: recoveryEntries(selected) }); }}
      onSaveCodes={(codes) => manager.perform(() => vault.updateItem(selected.id, { codes }))}
      onDelete={() => void manager.perform(async () => { const ok = await vault.deleteItem(selected.id); if (ok) manager.setDetailId(null); return ok; })}
      onDuplicate={() => void manager.perform(() => vault.createItem({ ...toPrivateInput(selected), title: `${selected.title} (bản sao)`, codes: recoveryEntries(selected).map((entry) => ({ ...entry, id: crypto.randomUUID() })) }))}
      onFavorite={() => void manager.perform(() => vault.toggleFavorite(selected.id))}
      onOpenPassword={onOpenPassword} onOpenAuthenticator={onOpenAuthenticator} />}
  </>;
}
