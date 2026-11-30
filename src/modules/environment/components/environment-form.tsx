"use client";

import { useContext, useState, type FormEvent } from "react";
import { useRelatedProvider } from "@/components/vault/link-context";
import { FormField, ItemForm, useItemForm } from "@/components/vault/item-form";
import { ProjectField, ProjectFormContext } from "@/components/vault/project-form-context";
import { validateVaultItem } from "@/core/vault/data";
import type { EnvironmentItem, ItemEnvironment } from "@/core/vault/schema/types";
import { EnvironmentImport } from "./environment-import";
import { ENVIRONMENTS, environmentLabel, type EnvironmentItemInput } from "../utils/env-display";
import { ENV_FILENAME_PRESETS, isValidEnvFilename, isValidRelativePath } from "../utils/env-filename";
import { parseEnv } from "../utils/env-parser";
import { validateEnv } from "../utils/env-validation";
import { environmentProjects } from "../utils/env-search";

interface Props { initial?: EnvironmentItemInput; items: EnvironmentItem[]; busy: boolean; canUse: () => boolean; onClose: () => void; onSave: (input: EnvironmentItemInput) => Promise<void> }

export function EnvironmentForm({ initial, items, busy, canUse, onClose: dismiss, onSave }: Props) {
  const provider = useRelatedProvider();
  const project = useContext(ProjectFormContext);
  const [form, setForm] = useState<EnvironmentItemInput>(initial ?? { type: "environment", title: "", projectName: project ?? "", serviceName: provider, environment: "development", filename: ".env", relativePath: "", rawContent: "", notes: "", category: "", project: "", tags: [], favorite: false });
  const [error, setError] = useState("");
  const onClose = useItemForm(form, dismiss, canUse);
  const set = <K extends keyof EnvironmentItemInput>(key: K, value: EnvironmentItemInput[K]) => { if (canUse()) setForm((current) => ({ ...current, [key]: value })); };
  const parsed = parseEnv(form.rawContent);
  const validation = validateEnv(parsed);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !canUse()) return;
    setError("");
    if (!isValidEnvFilename(form.filename)) { setError("Tên file ENV không hợp lệ hoặc chứa đường dẫn."); return; }
    if (!isValidRelativePath(form.relativePath ?? "")) { setError("Đường dẫn tương đối không hợp lệ."); return; }
    if (validation.errors > 0) { setError("Nội dung ENV có lỗi. Hãy sửa trước khi lưu."); return; }
    const input = { ...form, tags: form.tags.map((tag) => tag.trim()).filter(Boolean) };
    try { validateVaultItem({ ...input, id: "draft", createdAt: 0, updatedAt: 0 }); await onSave(input); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể lưu file ENV."); }
  }
  return <ItemForm title={initial ? "Chỉnh sửa ENV" : "Thêm ENV"} busy={busy} onClose={onClose} onSubmit={submit} error={error} saveLabel="Lưu ENV"
    main={<>
      <FormField id="env-title" label="Tên hiển thị" value={form.title} onChange={(value) => set("title", value)} required maxLength={200} />
      <FormField id="env-project-name" label="Tên ứng dụng" value={form.projectName} onChange={(value) => set("projectName", value)} required maxLength={200} list="env-project-options" /><datalist id="env-project-options">{environmentProjects(items).map((value) => <option key={value} value={value} />)}</datalist>
      <label htmlFor="env-environment">Environment</label><select id="env-environment" value={form.environment} onChange={(event) => set("environment", event.target.value as ItemEnvironment)}>{ENVIRONMENTS.map((value) => <option key={value} value={value}>{environmentLabel(value)}</option>)}</select>
    </>}
    credential={<>
      <FormField id="env-raw-content" label="Nội dung ENV" value={form.rawContent} onChange={(value) => set("rawContent", value)} multiline secret maxLength={200000} />
      <EnvironmentImport busy={busy} canUse={canUse} onApply={(raw) => set("rawContent", raw)} />
      <p className="form-help">{parsed.variables.length} biến · {validation.errors} lỗi · {validation.warnings} cảnh báo</p>
    </>}
    projects={<ProjectField id="env-project" value={form.project} disabled={busy} onChange={(value) => set("project", value)} />}
    advanced={<>
      <FormField id="env-service-name" label="Dịch vụ" value={form.serviceName ?? ""} onChange={(value) => set("serviceName", value)} maxLength={200} />
      <FormField id="env-filename" label="Filename" value={form.filename} onChange={(value) => set("filename", value)} required maxLength={200} list="env-filename-options" /><datalist id="env-filename-options">{ENV_FILENAME_PRESETS.map((value) => <option key={value} value={value} />)}</datalist>
      <FormField id="env-relative-path" label="Đường dẫn tương đối (tùy chọn)" value={form.relativePath ?? ""} onChange={(value) => set("relativePath", value)} />
      <FormField id="env-category" label="Danh mục" value={form.category} onChange={(value) => set("category", value)} maxLength={200} />
      <FormField id="env-tags" label="Tags (phân cách bằng dấu phẩy)" value={form.tags.join(",")} onChange={(value) => set("tags", value.split(","))} maxLength={1200} />
      <FormField id="env-notes" label="Ghi chú bảo mật" value={form.notes} onChange={(value) => set("notes", value)} multiline />
      <label className="password-check"><input id="env-favorite" type="checkbox" checked={form.favorite} onChange={(event) => set("favorite", event.target.checked)} />Yêu thích</label>
    </>} />;
}
