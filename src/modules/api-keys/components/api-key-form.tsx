"use client";

import { useState, type FormEvent } from "react";
import { useRelatedProvider } from "@/components/vault/link-context";
import { FormField, ItemForm, useItemForm } from "@/components/vault/item-form";
import { ProjectField } from "@/components/vault/project-form-context";
import { ProviderPicker } from "@/components/vault/forms/provider-picker";
import { validateVaultItem } from "@/core/vault/data";
import type { ApiKeyAuthorizationType, ItemEnvironment } from "@/core/vault/schema/types";
import { PasswordGeneratorPanel } from "@/modules/password-generator";
import { safeWebUrl } from "@/modules/passwords/utils/password-display";
import { ENVIRONMENTS, type ApiKeyItemInput } from "../utils/api-key-display";

interface Props { initial?: ApiKeyItemInput; projects: string[]; busy: boolean; onClose: () => void; onSave: (input: ApiKeyItemInput) => Promise<void> }

export function ApiKeyForm({ initial, projects, busy, onClose: dismiss, onSave }: Props) {
  const provider = useRelatedProvider();
  const [form, setForm] = useState<ApiKeyItemInput>(initial ?? { type: "api_key", title: "", provider, keyName: "", apiKey: "", environment: "development", authorizationType: "bearer", category: "", project: "", tags: [], favorite: false });
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [oauth, setOauth] = useState(Boolean(initial?.clientId || initial?.clientSecret || initial?.accessToken || initial?.refreshToken));
  const [error, setError] = useState("");
  const onClose = useItemForm(form, dismiss);
  const set = <K extends keyof ApiKeyItemInput>(key: K, value: ApiKeyItemInput[K]) => setForm((current) => ({ ...current, [key]: value }));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    if ([form.baseUrl, form.endpoint].some((url) => url && !safeWebUrl(url))) { setError("Base URL và Endpoint chỉ hỗ trợ http/https không kèm userinfo."); return; }
    const input = { ...form, title: form.title || form.keyName, tags: form.tags.map((tag) => tag.trim()).filter(Boolean) };
    try { validateVaultItem({ ...input, id: "draft", createdAt: 0, updatedAt: 0 }); await onSave(input); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể lưu API Key."); }
  }
  return <ItemForm title={initial ? "Chỉnh sửa API Key" : "Thêm API Key"} busy={busy} onClose={onClose} onSubmit={submit} error={error} saveLabel="Lưu API Key"
    main={<>
      <ProviderPicker id="ak-provider" label="Provider" value={form.provider} onChange={(value) => set("provider", value)} required />
      <FormField id="ak-key-name" label="Tên API Key" value={form.keyName} onChange={(value) => set("keyName", value)} required maxLength={200} />
      <label htmlFor="ak-environment">Environment</label><select id="ak-environment" value={form.environment} onChange={(event) => set("environment", event.target.value as ItemEnvironment)}>{ENVIRONMENTS.map((value) => <option key={value}>{value}</option>)}</select>
    </>}
    credential={<>
      <FormField id="ak-api-key" label="API Key hoặc Token" value={form.apiKey} onChange={(value) => set("apiKey", value)} secret multiline required />
      <details><summary>Tạo secret tùy chỉnh</summary><p className="form-help">Dùng token do nhà cung cấp cấp cho dịch vụ bên ngoài.</p><button type="button" className="secondary-button" onClick={() => setGeneratorOpen(!generatorOpen)}>Tạo API secret</button>{generatorOpen && <PasswordGeneratorPanel onUse={(value) => { set("apiKey", value); setGeneratorOpen(false); }} />}</details>
    </>}
    projects={<ProjectField id="ak-project" value={form.project} options={projects} disabled={busy} onChange={(value) => set("project", value)} />}
    advanced={<>
      <FormField id="ak-title" label="Tên hiển thị (tùy chọn)" value={form.title} onChange={(value) => set("title", value)} maxLength={200} />
      <label className="password-check"><input type="checkbox" checked={oauth} onChange={(event) => setOauth(event.target.checked)} />Thông tin OAuth bổ sung</label>
      {oauth && <><FormField id="ak-client-id" label="Client ID" value={form.clientId ?? ""} onChange={(value) => set("clientId", value)} />{([ ["accessToken", "Access Token", "ak-access-token"], ["refreshToken", "Refresh Token", "ak-refresh-token"], ["clientSecret", "Client Secret", "ak-client-secret"] ] as const).map(([key, label, id]) => <FormField key={key} id={id} label={label} value={form[key] ?? ""} onChange={(value) => set(key, value)} secret multiline />)}</>}
      {([ ["organizationId", "Organization ID", "ak-organization-id"], ["accountId", "Account ID", "ak-account-id"], ["baseUrl", "Base URL", "ak-base-url"], ["endpoint", "API Endpoint", "ak-endpoint"], ["scopes", "Scopes / Permissions", "ak-scopes"], ["issuedAt", "Ngày cấp", "ak-issued"], ["expirationDate", "Ngày hết hạn", "ak-expiration"] ] as const).map(([key, label, id]) => <FormField key={key} id={id} label={label} value={form[key] ?? ""} onChange={(value) => set(key, value)} type={key === "baseUrl" || key === "endpoint" ? "url" : key === "issuedAt" || key === "expirationDate" ? "date" : "text"} />)}
      <label htmlFor="ak-auth-type">Authorization type</label><select id="ak-auth-type" value={form.authorizationType ?? "bearer"} onChange={(event) => set("authorizationType", event.target.value as ApiKeyAuthorizationType)}>{["bearer", "basic", "header", "query", "none", "custom"].map((value) => <option key={value}>{value}</option>)}</select>
      <FormField id="ak-category" label="Danh mục" value={form.category} onChange={(value) => set("category", value)} maxLength={200} />
      <FormField id="ak-tags" label="Tags (phân cách bằng dấu phẩy)" value={form.tags.join(",")} onChange={(value) => set("tags", value.split(","))} maxLength={1200} />
      <FormField id="ak-notes" label="Ghi chú bảo mật" value={form.notes ?? ""} onChange={(value) => set("notes", value)} multiline />
      <label className="password-check"><input type="checkbox" checked={form.favorite} onChange={(event) => set("favorite", event.target.checked)} />Yêu thích</label>
      <label className="password-check"><input type="checkbox" checked={form.manuallyManaged ?? false} onChange={(event) => set("manuallyManaged", event.target.checked)} />Quản lý thủ công</label>
    </>} />;
}
