"use client";

import { useState, type FormEvent } from "react";
import { useRelatedProvider } from "@/components/vault/link-context";
import { FormField, ItemForm, useItemForm } from "@/components/vault/item-form";
import { ProjectField } from "@/components/vault/project-form-context";
import { ProviderPicker } from "@/components/vault/forms/provider-picker";
import { validateVaultItem } from "@/core/vault/data";
import type { TotpItem } from "@/core/vault/schema/types";
import { PasswordGeneratorPanel } from "@/modules/password-generator/components/password-generator-panel";
import { safeWebUrl, SUGGESTED_CATEGORIES, type PasswordItemInput } from "../utils/password-display";

interface Props {
  initial?: PasswordItemInput; totpAccounts: TotpItem[]; projects: string[]; busy: boolean;
  onClose: () => void; onSave: (input: PasswordItemInput) => Promise<void>; initialGenerator?: boolean;
}

export function PasswordForm({ initial, totpAccounts, projects, busy, onClose: dismiss, onSave, initialGenerator = false }: Props) {
  const provider = useRelatedProvider();
  const [form, setForm] = useState<PasswordItemInput>(initial ?? { type: "password", title: "", serviceName: provider, websiteUrl: "", username: "", email: "", password: "", category: "", project: "", tags: [], notes: "", favorite: false });
  const [generatorOpen, setGeneratorOpen] = useState(initialGenerator);
  const [error, setError] = useState("");
  const onClose = useItemForm(form, dismiss);
  const set = <K extends keyof PasswordItemInput>(key: K, value: PasswordItemInput[K]) => setForm((current) => ({ ...current, [key]: value }));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    if (form.websiteUrl && !safeWebUrl(form.websiteUrl)) { setError("Website chỉ hỗ trợ http/https và không được chứa thông tin xác thực."); return; }
    const input = { ...form, title: form.title || form.serviceName, serviceName: form.serviceName || form.title, tags: form.tags.map((tag) => tag.trim()).filter(Boolean) };
    try { validateVaultItem({ ...input, id: "draft", createdAt: 0, updatedAt: 0 }); await onSave(input); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể lưu mật khẩu."); }
  }
  return <ItemForm title={initial ? "Chỉnh sửa mật khẩu" : "Thêm mật khẩu"} busy={busy} onClose={onClose} onSubmit={submit} error={error} saveLabel="Lưu mật khẩu"
    main={<>
      <ProviderPicker id="pw-service" value={form.serviceName} onChange={(value) => set("serviceName", value)} required={!form.title} />
      <FormField id="pw-url" label="Website (tùy chọn)" type="url" value={form.websiteUrl} onChange={(value) => set("websiteUrl", value)} maxLength={2048} />
    </>}
    credential={<>
      <FormField id="pw-username" label="Username hoặc Email" value={form.username} onChange={(value) => set("username", value)} maxLength={200} />
      <FormField id="pw-password" label="Mật khẩu" value={form.password} onChange={(value) => set("password", value)} secret multiline required />
      <button type="button" className="secondary-button generator-toggle" aria-expanded={generatorOpen} onClick={() => setGeneratorOpen(!generatorOpen)}>{generatorOpen ? "Ẩn trình tạo mật khẩu" : "Tạo mật khẩu"}</button>
      {generatorOpen && <PasswordGeneratorPanel onUse={(password) => { set("password", password); setGeneratorOpen(false); }} />}
    </>}
    projects={<ProjectField id="pw-project" value={form.project} options={projects} disabled={busy} onChange={(value) => set("project", value)} />}
    linked={<><label htmlFor="pw-totp">Authenticator</label><select id="pw-totp" value={form.totpId ?? ""} onChange={(event) => set("totpId", event.target.value || undefined)}><option value="">Không liên kết</option>{totpAccounts.map((account) => <option key={account.id} value={account.id}>{account.issuer} · {account.account}</option>)}</select></>}
    advanced={<>
      <FormField id="pw-title" label="Tên hiển thị (tùy chọn)" value={form.title} onChange={(value) => set("title", value)} maxLength={200} />
      <FormField id="pw-email" label="Email bổ sung (tùy chọn)" type="email" value={form.email} onChange={(value) => set("email", value)} maxLength={200} />
      <FormField id="pw-category" label="Danh mục" value={form.category} onChange={(value) => set("category", value)} list="password-category-options" maxLength={200} />
      <datalist id="password-category-options">{SUGGESTED_CATEGORIES.map((value) => <option key={value} value={value} />)}</datalist>
      <FormField id="pw-tags" label="Tags (phân cách bằng dấu phẩy)" value={form.tags.join(",")} onChange={(value) => set("tags", value.split(","))} maxLength={1200} />
      <FormField id="pw-notes" label="Ghi chú bảo mật" value={form.notes} onChange={(value) => set("notes", value)} multiline />
      <label className="password-check"><input type="checkbox" checked={form.favorite} onChange={(event) => set("favorite", event.target.checked)} />Yêu thích</label>
    </>} />;
}
