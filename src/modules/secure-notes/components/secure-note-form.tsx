"use client";

import { useState, type FormEvent } from "react";
import { validateVaultItem } from "@/core/vault/validation/validate";
import type { SecureNoteItem } from "@/core/vault/schema/types";
import { MetadataFields, cleanTags } from "@/components/vault/metadata-fields";
import { FormField, ItemForm, useItemForm } from "@/components/vault/item-form";
import { ProjectField } from "@/components/vault/project-form-context";
import type { PrivateInput } from "@/components/vault/use-private-manager";
import { NOTE_CATEGORIES } from "../utils/secure-note-search";
import { SecureNoteEditor } from "./secure-note-editor";

export function SecureNoteForm({ initial, busy, canUse, onClose: dismiss, onSave }: { initial?: PrivateInput<SecureNoteItem>; busy: boolean; canUse: () => boolean; onClose: () => void; onSave: (input: PrivateInput<SecureNoteItem>) => Promise<void> }) {
  const [form, setForm] = useState<PrivateInput<SecureNoteItem>>(initial ?? { type: "secure_note", title: "", content: "", format: "plaintext", pinned: false, category: "", project: "", tags: [], favorite: false });
  const [error, setError] = useState("");
  const onClose = useItemForm(form, dismiss, canUse);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !canUse()) return;
    try {
      const input = { ...form, tags: cleanTags(form.tags) };
      validateVaultItem({ ...input, id: "draft", createdAt: 0, updatedAt: 0 });
      await onSave(input);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể lưu ghi chú."); }
  }
  return <ItemForm title={initial ? "Chỉnh sửa ghi chú" : "Thêm ghi chú"} busy={busy} onClose={onClose} onSubmit={submit} error={error} saveLabel="Lưu ghi chú"
      main={<FormField id="note-title" label="Tiêu đề" value={form.title} onChange={(title) => { if (canUse()) setForm({ ...form, title }); }} required maxLength={200} />}
      credential={<SecureNoteEditor value={form.content} format={form.format ?? "plaintext"} canUse={canUse} onChange={(content) => setForm({ ...form, content })} />}
      projects={<ProjectField id="note-project" value={form.project} onChange={(project) => setForm({ ...form, project })} />}
      advanced={<>
        <MetadataFields prefix="note" value={form} advancedOnly categories={NOTE_CATEGORIES} canUse={canUse} onChange={(patch) => setForm({ ...form, ...patch })} />
        <label className="password-check"><input type="checkbox" checked={Boolean(form.pinned)} onChange={(e) => { if (canUse()) setForm({ ...form, pinned: e.target.checked }); }} />Ghim ghi chú</label>
        <label htmlFor="note-format">Định dạng</label><select id="note-format" value={form.format ?? "plaintext"} onChange={(e) => { if (canUse()) setForm({ ...form, format: e.target.value as "plaintext" | "markdown" }); }}><option value="plaintext">Plain Text</option><option value="markdown">Markdown</option></select>
      </>} />;
}
