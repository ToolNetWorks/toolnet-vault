"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Sparkles, Trash2 } from "lucide-react";
import { validateVaultItem } from "@/core/vault/data";
import type { CustomField, CustomFieldType } from "@/core/vault/schema/types";
import { MetadataFields, cleanTags } from "@/components/vault/metadata-fields";
import { FormField, ItemForm, useItemForm } from "@/components/vault/item-form";
import { ProjectField } from "@/components/vault/project-form-context";
import { useQuickTemplate } from "@/components/vault/quick-create";
import { generatePassword, generateToken } from "@/modules/password-generator";
import {
  CUSTOM_CATEGORIES,
  CUSTOM_FIELD_TYPES,
  CUSTOM_TEMPLATES,
  displayFieldLabel,
  fieldIsSensitive,
  newCustomField,
  normalizeCustomFields,
  templateFields,
  type CustomItemInput,
} from "../utils/custom-item";

interface Props {
  initial?: CustomItemInput;
  busy: boolean;
  canUse: () => boolean;
  onClose: () => void;
  onSave: (input: CustomItemInput) => Promise<void>;
}

function emptyInput(): CustomItemInput {
  return { type: "custom", title: "", category: "", project: "", tags: [], favorite: false, fields: [newCustomField()], notes: "", description: "" };
}

function fieldValueInput(field: CustomField, disabled: boolean, onChange: (value: string) => void) {
  const common = { id: `custom-value-${field.id ?? field.key}`, value: field.value, disabled, onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value) };
  if (fieldIsSensitive(field)) return <textarea {...common} rows={3} className={field.revealed ? undefined : "secret-hidden"} autoCapitalize="none" spellCheck={false} />;
  if (field.type === "multiline" || field.type === "code") return <textarea {...common} rows={field.type === "code" ? 5 : 3} className={field.type === "code" ? "code-field" : undefined} />;
  if (field.type === "boolean") return <label className="password-check"><input type="checkbox" checked={field.value === "true"} disabled={disabled} onChange={(event) => onChange(String(event.target.checked))} />Bật</label>;
  if (field.type === "date") return <input {...common} type="date" />;
  if (field.type === "number") return <input {...common} type="number" inputMode="decimal" />;
  if (field.type === "URL") return <input {...common} type="url" inputMode="url" autoCapitalize="none" />;
  if (field.type === "email") return <input {...common} type="email" autoCapitalize="none" />;
  return <input {...common} type={field.sensitive || field.type === "secret" || field.type === "password" ? (field.revealed ? "text" : "password") : "text"} autoCapitalize="none" spellCheck={false} />;
}

export function CustomItemForm({ initial, busy, canUse, onClose: dismiss, onSave }: Props) {
  const quickTemplate = useQuickTemplate();
  const [form, setForm] = useState<CustomItemInput>(() => initial ? { ...initial, fields: normalizeCustomFields(initial.fields) } : quickTemplate?.fields ? { ...emptyInput(), fields: quickTemplate.fields.map((field, order) => newCustomField({ ...field, order, value: "" })) } : emptyInput());
  const [template, setTemplate] = useState("");
  const [error, setError] = useState("");
  const onClose = useItemForm(form, dismiss, canUse);

  const update = (patch: Partial<CustomItemInput>) => { if (canUse()) setForm((current) => ({ ...current, ...patch })); };
  const updateField = (id: string | undefined, patch: Partial<CustomField>) => update({ fields: form.fields.map((field) => field.id === id ? { ...field, ...patch } : field) });
  const removeField = (id: string | undefined) => {
    if (!canUse() || !window.confirm("Xóa trường và giá trị khỏi bản nháp? Thay đổi chỉ áp dụng khi lưu.") || !canUse()) return;
    update({ fields: form.fields.filter((field) => field.id !== id) });
  };
  const moveField = (index: number, direction: -1 | 1) => {
    const next = index + direction;
    if (next < 0 || next >= form.fields.length) return;
    const fields = [...form.fields];
    [fields[index], fields[next]] = [fields[next], fields[index]];
    update({ fields: fields.map((field, order) => ({ ...field, order })) });
  };

  function applyTemplate(): void {
    const selected = CUSTOM_TEMPLATES.find((entry) => entry.id === template);
    if (!selected || !canUse()) return;
    if (form.fields.some((field) => field.value) && !window.confirm("Áp dụng mẫu sẽ thay các trường đang nhập. Tiếp tục?")) return;
    update({ fields: templateFields(selected), templateId: selected.id });
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy || !canUse()) return;
    setError("");
    const input: CustomItemInput = { ...form, tags: cleanTags(form.tags), fields: form.fields.map((field, order) => ({ ...field, order, revealed: false })) };
    try {
      validateVaultItem({ ...input, id: "draft", createdAt: 0, updatedAt: 0 });
      await onSave(input);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể lưu mục tùy chỉnh.");
    }
  }

  return <ItemForm title={initial ? "Chỉnh sửa mục tùy chỉnh" : "Thêm mục tùy chỉnh"} busy={busy} onClose={onClose} onSubmit={submit} error={error} saveLabel="Lưu mục"
    main={<>
      <FormField id="custom-title" label="Tiêu đề" value={form.title} onChange={(title) => update({ title })} required maxLength={200} />
      {!initial && <div className="custom-template-row"><label htmlFor="custom-template">Mẫu dựng sẵn</label><div><select id="custom-template" value={template} disabled={busy} onChange={(event) => setTemplate(event.target.value)}><option value="">Chọn mẫu…</option>{CUSTOM_TEMPLATES.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}</select><button type="button" className="secondary-button" disabled={busy || !template} onClick={applyTemplate}>Áp dụng</button></div></div>}
    </>}
    projects={<ProjectField id="custom-project" value={form.project} onChange={(project) => update({ project })} />}
    advanced={<>
      <MetadataFields prefix="custom" value={form} advancedOnly categories={CUSTOM_CATEGORIES} canUse={canUse} onChange={update} />
      <label htmlFor="custom-description">Mô tả (tùy chọn)</label><textarea id="custom-description" rows={2} maxLength={8000} value={form.description ?? ""} disabled={busy} onChange={(event) => update({ description: event.target.value })} />
      <label htmlFor="custom-notes">Ghi chú</label><textarea id="custom-notes" rows={4} maxLength={8000} value={form.notes} disabled={busy} onChange={(event) => update({ notes: event.target.value })} />
    </>}
    credential={<>
      <div className="custom-fields-heading"><h3>Trường dữ liệu</h3><button type="button" className="secondary-button" disabled={busy} onClick={() => update({ fields: [...form.fields, newCustomField({ order: form.fields.length })] })}><Plus size={15} />Thêm trường</button></div>
      <div className="custom-field-list">
        {form.fields.map((field, index) => <details className="custom-field-editor" key={field.id ?? `${field.key}-${index}`} open={!initial && index === 0 ? true : undefined}>
          <summary><strong>{displayFieldLabel(field) || `Trường ${index + 1}`}</strong><small>{field.type}{fieldIsSensitive(field) ? " · Được che" : ""}</small></summary>
          <div className="custom-field-grid"><label>Nhãn<input value={displayFieldLabel(field)} disabled={busy} required maxLength={200} onChange={(event) => updateField(field.id, { label: event.target.value })} /></label><label>Key<input value={field.key} disabled={busy} required maxLength={200} onChange={(event) => updateField(field.id, { key: event.target.value })} /></label><label>Kiểu<select value={field.type} disabled={busy} onChange={(event) => { const type = event.target.value as CustomFieldType; if (field.value && type !== field.type) { setError("Để giữ nguyên giá trị, hãy thêm trường mới cho kiểu dữ liệu khác hoặc xóa giá trị trước khi đổi kiểu."); return; } updateField(field.id, { type, sensitive: type === "secret" || type === "password" ? true : field.sensitive }); }} >{CUSTOM_FIELD_TYPES.map((entry) => <option key={entry.value} value={entry.value}>{entry.label}</option>)}</select></label></div>
          <label htmlFor={`custom-value-${field.id ?? field.key}`}>Giá trị</label><div className="custom-value-row">{fieldValueInput(field, busy, (value) => updateField(field.id, { value }))}{fieldIsSensitive(field) && <button type="button" className="icon-button" disabled={busy} aria-label={field.revealed ? "Ẩn giá trị" : "Hiện giá trị"} onClick={() => updateField(field.id, { revealed: !field.revealed })}>{field.revealed ? <EyeOff size={16} /> : <Eye size={16} />}</button>}</div>
          <div className="custom-field-actions">{(field.type === "secret" || field.type === "password") && <button type="button" className="secondary-button" disabled={busy} onClick={() => updateField(field.id, { value: field.type === "password" ? generatePassword({ length: 20 }) : generateToken({ bytes: 24, encoding: "base64url" }), revealed: false })}><Sparkles size={14} />Sinh giá trị</button>}<label className="password-check"><input type="checkbox" checked={field.type === "secret" || field.type === "password" || Boolean(field.sensitive)} disabled={busy || field.type === "secret" || field.type === "password"} onChange={(event) => updateField(field.id, { sensitive: event.target.checked })} />Che giá trị</label></div>
          <div className="custom-field-actions"><button type="button" className="icon-button" disabled={busy || index === 0} aria-label="Đưa trường lên" onClick={() => moveField(index, -1)}><ArrowUp size={16} /></button><button type="button" className="icon-button" disabled={busy || index === form.fields.length - 1} aria-label="Đưa trường xuống" onClick={() => moveField(index, 1)}><ArrowDown size={16} /></button><button type="button" className="icon-button" disabled={busy || form.fields.length <= 1} aria-label="Xóa trường" onClick={() => removeField(field.id)}><Trash2 size={16} /></button></div>
        </details>)}
      </div>
    </>} />;
}
