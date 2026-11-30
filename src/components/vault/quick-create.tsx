"use client";

import { createContext, useContext, useState } from "react";
import { FolderPlus } from "lucide-react";
import type { CustomFieldType, VaultItemType } from "@/core/vault/schema/types";
import { PROJECT_ITEM_TYPES } from "@/modules/projects/utils/workspace";

export interface QuickTemplate { id: string; provider: string; label: string; type: VaultItemType; fields?: { key: string; label: string; type: CustomFieldType }[] }
export const QUICK_TEMPLATES: readonly QuickTemplate[] = [
  { id: "neon-account", provider: "Neon", label: "Tài khoản Neon", type: "password" },
  { id: "neon-database", provider: "Neon", label: "Database connection", type: "custom", fields: [{ key: "connection_string", label: "Connection string", type: "secret" }] },
  { id: "neon-api", provider: "Neon", label: "API Key", type: "api_key" },
  { id: "github-account", provider: "GitHub", label: "Tài khoản GitHub", type: "password" },
  { id: "github-token", provider: "GitHub", label: "Personal Access Token", type: "api_key" },
  { id: "github-ssh", provider: "GitHub", label: "SSH Key", type: "custom", fields: [{ key: "private_key", label: "SSH Private Key", type: "secret" }, { key: "public_key", label: "SSH Public Key", type: "multiline" }, { key: "passphrase", label: "Passphrase", type: "password" }] },
  { id: "cloudflare-account", provider: "Cloudflare", label: "Tài khoản Cloudflare", type: "password" },
  { id: "cloudflare-token", provider: "Cloudflare", label: "API Token", type: "api_key" },
  { id: "cloudflare-zone", provider: "Cloudflare", label: "Account / Zone", type: "custom", fields: [{ key: "account_id", label: "Account ID", type: "text" }, { key: "zone_id", label: "Zone ID", type: "text" }] },
  { id: "vps-host", provider: "VPS", label: "Host & SSH", type: "ssh" },
];
export const QuickTemplateContext = createContext<QuickTemplate | undefined>(undefined);
export const useQuickTemplate = () => useContext(QuickTemplateContext);

export function QuickCreate({ canCreate, onSelect, onServiceGroup }: { canCreate: (type: VaultItemType) => boolean; onSelect: (type: VaultItemType, template?: QuickTemplate) => void; onServiceGroup?: () => void }) {
  const [provider, setProvider] = useState("");
  return <>
    <label htmlFor="quick-provider">Nhà cung cấp hoặc mẫu (tùy chọn)</label><select id="quick-provider" value={provider} onChange={(event) => setProvider(event.target.value)}><option value="">Chọn loại dữ liệu</option>{[...new Set(QUICK_TEMPLATES.map((entry) => entry.provider))].map((value) => <option key={value}>{value}</option>)}</select>
    <div className="project-type-picker">{provider ? QUICK_TEMPLATES.filter((entry) => entry.provider === provider).map((entry) => <button type="button" className="secondary-button" key={entry.id} disabled={!canCreate(entry.type)} onClick={() => onSelect(entry.type, entry)}>{entry.label}</button>) : PROJECT_ITEM_TYPES.map((entry) => <button type="button" className="secondary-button" key={entry.type} disabled={!canCreate(entry.type)} onClick={() => onSelect(entry.type)}>{entry.label}</button>)}</div>
    {onServiceGroup && <button type="button" className="project-create-group" onClick={onServiceGroup}><FolderPlus size={18} />Tạo nhóm dịch vụ</button>}
  </>;
}
