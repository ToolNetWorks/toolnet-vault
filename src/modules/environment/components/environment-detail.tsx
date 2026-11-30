"use client";

import { useState } from "react";
import type { EnvironmentItem } from "@/core/vault/schema/types";
import { ItemDetail, DetailField, type ItemDetailActions } from "@/components/vault/item-detail";
import { confirmItemNavigation, useItemForm } from "@/components/vault/item-form";
import { SecretField } from "@/components/vault/secret-field";
import { EnvironmentCompare } from "./environment-compare";
import { EnvironmentExport } from "./environment-export";
import { RawEditor } from "./raw-editor";
import { VariablesEditor } from "./variables-editor";
import { environmentLabel } from "../utils/env-display";
import { parseEnv, serializeEnv, type ParsedEnv } from "../utils/env-parser";
import { validateEnv } from "../utils/env-validation";

interface Props extends ItemDetailActions { item: EnvironmentItem; items: EnvironmentItem[]; onSave: (rawContent: string) => Promise<boolean> }

export function EnvironmentDetail({ item, items, onSave, onClose: dismiss, ...actions }: Props) {
  const [draft, setDraft] = useState<ParsedEnv>(() => parseEnv(item.rawContent));
  const [dirty, setDirty] = useState(false);
  const [rawEditorOpen, setRawEditorOpen] = useState(false);
  const [rawDraft, setRawDraft] = useState("");
  const [message, setMessage] = useState("");
  const [compareOpen, setCompareOpen] = useState(false);
  const onClose = useItemForm([dirty, rawDraft], dismiss, actions.canUse);
  const validation = validateEnv(draft);
  function changeDraft(next: ParsedEnv) { if (actions.canUse()) { setDraft(next); setDirty(true); } }
  async function save() {
    if (actions.busy || !actions.canUse()) return;
    if (validation.errors > 0) { setMessage("ENV còn lỗi; hãy sửa trước khi lưu."); return; }
    setMessage("");
    if (await onSave(serializeEnv(draft))) { setDirty(false); setMessage("Đã lưu nội dung ENV vào Vault."); }
    else setMessage("Không thể lưu ENV. Vault có thể đã thay đổi.");
  }
  return <ItemDetail item={item} {...actions} onEdit={() => { if (confirmItemNavigation()) actions.onEdit(); }} onClose={onClose} extraActions={<button type="button" disabled={actions.busy || items.length < 2} onClick={() => { if (actions.canUse()) setCompareOpen(true); }}>So sánh</button>}
    metadata={<>
      <DetailField label="Tên ứng dụng" value={item.projectName} canUse={actions.canUse} /><DetailField label="Dịch vụ" value={item.serviceName ?? ""} canUse={actions.canUse} /><DetailField label="Đường dẫn tương đối" value={item.relativePath ?? ""} canUse={actions.canUse} />
      <p>{environmentLabel(item.environment)} · {draft.variables.length} biến · {new TextEncoder().encode(serializeEnv(draft)).byteLength} bytes · {validation.errors} lỗi · {validation.warnings} cảnh báo</p>
      <SecretField label="Ghi chú" value={item.notes} canUse={actions.canUse} multiline />
      <EnvironmentExport parsed={draft} filename={item.filename} busy={actions.busy} canUse={actions.canUse} />
    </>}>
    <DetailField label="Filename" value={item.filename} canUse={actions.canUse} />
    <SecretField label="Nội dung ENV" value={serializeEnv(draft)} canUse={actions.canUse} multiline />
    <div className="env-editor-switch"><button type="button" className="secondary-button" disabled={actions.busy} onClick={() => { if (actions.canUse()) { setRawEditorOpen(false); setRawDraft(""); } }}>Variables Editor</button><button type="button" className="secondary-button" disabled={actions.busy} onClick={() => { if (actions.canUse()) { setRawDraft(serializeEnv(draft)); setRawEditorOpen(true); } }}>Raw Editor</button></div>
    {rawEditorOpen ? <RawEditor value={rawDraft} busy={actions.busy} onChange={setRawDraft} onApply={() => { if (actions.canUse()) { changeDraft(parseEnv(rawDraft)); setRawEditorOpen(false); setRawDraft(""); } }} onCancel={() => { setRawEditorOpen(false); setRawDraft(""); }} /> : <VariablesEditor parsed={draft} busy={actions.busy} canUse={actions.canUse} onChange={changeDraft} />}
    <div className="form-actions env-save-actions"><button type="button" className="secondary-button" disabled={actions.busy} onClick={() => { setDraft(parseEnv(item.rawContent)); setRawEditorOpen(false); setRawDraft(""); setDirty(false); setMessage("Đã hủy thay đổi chưa lưu."); }}>Hủy thay đổi</button><button type="button" className="primary-button" disabled={actions.busy || !dirty || rawEditorOpen} onClick={() => void save()}>Lưu ENV</button></div>
    {message && <p role="status">{message}</p>}
    {compareOpen && <EnvironmentCompare items={items} currentId={item.id} busy={actions.busy} canUse={actions.canUse} onClose={() => setCompareOpen(false)} />}
  </ItemDetail>;
}
