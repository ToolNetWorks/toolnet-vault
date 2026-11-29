"use client";

import { useState, type FormEvent } from "react";
import { validateVaultItem } from "@/core/vault/validation/validate";
import type { SecureNoteItem } from "@/core/vault/schema/types";
import { MetadataFields, cleanTags } from "@/components/vault/metadata-fields";
import { PrivateSheet, useCloseOnBackground } from "@/components/vault/private-item-ui";
import type { PrivateInput } from "@/components/vault/use-private-manager";
import { NOTE_CATEGORIES } from "../utils/secure-note-search";
import { SecureNoteEditor } from "./secure-note-editor";

export function SecureNoteForm({ initial, busy, canUse, onClose, onSave }: { initial?: PrivateInput<SecureNoteItem>; busy: boolean; canUse: () => boolean; onClose: () => void; onSave: (input: PrivateInput<SecureNoteItem>) => Promise<void> }) {
  const [form, setForm] = useState<PrivateInput<SecureNoteItem>>(initial ?? { type: "secure_note", title: "", content: "", format: "plaintext", pinned: false, category: "", project: "", tags: [], favorite: false });
  const [error, setError] = useState("");
  useCloseOnBackground(onClose);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !canUse()) return;
    try {
      const input = { ...form, tags: cleanTags(form.tags) };
      validateVaultItem({ ...input, id: "draft", createdAt: 0, updatedAt: 0 });
      await onSave(input);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể lưu ghi chú."); }
  }
  return <PrivateSheet title={initial ? "Chỉnh sửa ghi chú" : "Thêm ghi chú"} onClose={onClose}>
    <form className="vault-form password-form" autoComplete="off" onSubmit={submit}>
      <fieldset disabled={busy} className="private-form-fields">
        <MetadataFields prefix="note" value={form} categories={NOTE_CATEGORIES} canUse={canUse} onChange={(patch) => setForm({ ...form, ...patch })} />
        <label className="password-check"><input type="checkbox" checked={Boolean(form.pinned)} onChange={(e) => { if (canUse()) setForm({ ...form, pinned: e.target.checked }); }} />Ghim ghi chú</label>
        <label htmlFor="note-format">Định dạng</label><select id="note-format" value={form.format ?? "plaintext"} onChange={(e) => { if (canUse()) setForm({ ...form, format: e.target.value as "plaintext" | "markdown" }); }}><option value="plaintext">Plain Text</option><option value="markdown">Markdown</option></select>
        <SecureNoteEditor value={form.content} format={form.format ?? "plaintext"} canUse={canUse} onChange={(content) => setForm({ ...form, content })} />
      </fieldset>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-actions private-save-actions"><button type="button" className="secondary-button" onClick={onClose}>Hủy</button><button type="submit" className="primary-button" disabled={busy}>Lưu ghi chú</button></div>
    </form>
  </PrivateSheet>;
}
