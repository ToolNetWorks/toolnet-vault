"use client";

import { useContext, useState, type FormEvent } from "react";
import { useRelatedProvider } from "@/components/vault/link-context";
import { FormField, ItemForm, useItemForm } from "@/components/vault/item-form";
import { ProjectField, ProjectFormContext } from "@/components/vault/project-form-context";
import { ProviderPicker } from "@/components/vault/forms/provider-picker";
import { validateVaultItem } from "@/core/vault/data";
import type { EnvironmentItem, ItemEnvironment } from "@/core/vault/schema/types";
import { EnvironmentImport } from "./environment-import";
import { ENVIRONMENTS, environmentLabel, type EnvironmentItemInput } from "../utils/env-display";
import { ENV_FILENAME_PRESETS, isValidEnvFilename, isValidRelativePath } from "../utils/env-filename";
import { parseEnv, serializeEnv } from "../utils/env-parser";
import { VariablesEditor } from "./variables-editor";
import { RawEditor } from "./raw-editor";
import { validateEnv } from "../utils/env-validation";
import { environmentProjects } from "../utils/env-search";

interface Props { initial?: EnvironmentItemInput; items: EnvironmentItem[]; busy: boolean; canUse: () => boolean; onClose: () => void; onSave: (input: EnvironmentItemInput) => Promise<void> }

export function EnvironmentForm({ initial, items, busy, canUse, onClose: dismiss, onSave }: Props) {
  const provider = useRelatedProvider();
  const project = useContext(ProjectFormContext);
  const [form, setForm] = useState<EnvironmentItemInput>(initial ?? { type: "environment", title: "", projectName: project ?? "", serviceName: provider, environment: "development", filename: ".env", relativePath: "", rawContent: "", notes: "", category: "", project: "", tags: [], favorite: false });
  const [error, setError] = useState("");
  const [raw, setRaw] = useState<string | null>(null);
  const [pendingVariable, setPendingVariable] = useState(false);
  const onClose = useItemForm([form, raw, pendingVariable], dismiss, canUse);
  const set = <K extends keyof EnvironmentItemInput>(key: K, value: EnvironmentItemInput[K]) => { if (canUse()) setForm((current) => ({ ...current, [key]: value })); };
  const parsed = parseEnv(form.rawContent);
  const validation = validateEnv(parsed);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !canUse()) return;
    setError("");
    if (pendingVariable) { setError("Nhấn Thêm biến hoặc Lưu biến để giữ dữ liệu đang nhập trước khi lưu file."); return; }
    if (raw !== null) { setError("Áp dụng nội dung Raw vào bản nháp trước khi lưu."); return; }
    if (!isValidEnvFilename(form.filename)) { setError("Tên file ENV không hợp lệ hoặc chứa đường dẫn."); return; }
    if (!isValidRelativePath(form.relativePath ?? "")) { setError("Đường dẫn tương đối không hợp lệ."); return; }
    if (validation.errors > 0) { setError("Nội dung ENV có lỗi. Hãy sửa trước khi lưu."); return; }
    const input = { ...form, title: form.title || form.filename, projectName: form.projectName || form.serviceName || form.filename, tags: form.tags.map((tag) => tag.trim()).filter(Boolean) };
    try { validateVaultItem({ ...input, id: "draft", createdAt: 0, updatedAt: 0 }); await onSave(input); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể lưu file ENV."); }
  }
  return <ItemForm title={initial ? "Chỉnh sửa ENV" : "Thêm ENV"} busy={busy} onClose={onClose} onSubmit={submit} error={error} saveLabel="Lưu ENV"
    main={<>
      <FormField id="env-filename" label="Tên file" value={form.filename} onChange={(value) => set("filename", value)} required maxLength={200} list="env-filename-options" /><datalist id="env-filename-options">{ENV_FILENAME_PRESETS.map((value) => <option key={value} value={value} />)}</datalist>
      <ProviderPicker id="env-service-name" value={form.serviceName ?? ""} onChange={(value) => set("serviceName", value)} />
      <label htmlFor="env-environment">Environment</label><select id="env-environment" value={form.environment} onChange={(event) => set("environment", event.target.value as ItemEnvironment)}>{ENVIRONMENTS.map((value) => <option key={value} value={value}>{environmentLabel(value)}</option>)}</select>
    </>}
    credential={<>
      <div className="credential-segment" aria-label="Chế độ ENV"><button type="button" aria-pressed={raw === null} onClick={() => { if (canUse() && (raw === null || window.confirm("Hủy thay đổi Raw chưa áp dụng?"))) setRaw(null); }}>Variables</button><button type="button" disabled={pendingVariable} aria-pressed={raw !== null} onClick={() => { if (canUse() && raw === null) setRaw(form.rawContent); }}>Raw</button></div>
      {raw === null ? <VariablesEditor parsed={parsed} busy={busy} canUse={canUse} onDraftChange={setPendingVariable} onChange={(next) => set("rawContent", serializeEnv(next))} /> : <RawEditor value={raw} busy={busy} onChange={(value) => { if (canUse()) setRaw(value); }} onApply={() => { if (!canUse()) return; set("rawContent", raw); setRaw(null); }} onCancel={() => setRaw(null)} />}
      <details className="credential-import-disclosure"><summary>Dán nội dung / Nhập file ENV</summary><EnvironmentImport busy={busy} canUse={canUse} onApply={(content) => set("rawContent", content)} /></details>
    </>}
    projects={<ProjectField id="env-project" value={form.project} disabled={busy} onChange={(value) => set("project", value)} />}
    advanced={<>
      <FormField id="env-title" label="Tên hiển thị (tùy chọn)" value={form.title} onChange={(value) => set("title", value)} maxLength={200} />
      <FormField id="env-project-name" label="Tên ứng dụng (tùy chọn)" value={form.projectName} onChange={(value) => set("projectName", value)} maxLength={200} list="env-project-options" /><datalist id="env-project-options">{environmentProjects(items).map((value) => <option key={value} value={value} />)}</datalist>
      <FormField id="env-relative-path" label="Đường dẫn tương đối (tùy chọn)" value={form.relativePath ?? ""} onChange={(value) => set("relativePath", value)} />
      <FormField id="env-category" label="Danh mục" value={form.category} onChange={(value) => set("category", value)} maxLength={200} />
      <FormField id="env-tags" label="Tags (phân cách bằng dấu phẩy)" value={form.tags.join(",")} onChange={(value) => set("tags", value.split(","))} maxLength={1200} />
      <FormField id="env-notes" label="Ghi chú bảo mật" value={form.notes} onChange={(value) => set("notes", value)} multiline />
      <label className="password-check"><input id="env-favorite" type="checkbox" checked={form.favorite} onChange={(event) => set("favorite", event.target.checked)} />Yêu thích</label>
    </>} />;
}
