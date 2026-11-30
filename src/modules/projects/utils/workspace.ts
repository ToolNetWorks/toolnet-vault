import type { Project, VaultDataV3, VaultItem, VaultItemType } from "@/core/vault/schema/types";
import { normalizeSearchText, searchVault } from "@/modules/global-search/utils/search-engine";

export const PROJECT_ITEM_TYPES: readonly { type: VaultItemType; label: string }[] = [
  { type: "password", label: "Tài khoản & mật khẩu" },
  { type: "totp", label: "Authenticator" },
  { type: "api_key", label: "API Keys & Tokens" },
  { type: "ssh", label: "VPS & SSH" },
  { type: "environment", label: "Environment Variables" },
  { type: "secure_note", label: "Ghi chú bảo mật" },
  { type: "recovery_codes", label: "Recovery Codes" },
  { type: "custom", label: "Mục tùy chỉnh" },
];

export type ProjectGroup = "all" | "pinned" | "active" | "archived" | "unassigned";
export type ProjectSort = "updated" | "name" | "count";

/** Only service metadata participates; secret values never become group names. */
export function itemService(item: VaultItem): string {
  switch (item.type) {
    case "totp": return item.issuer.trim() || "Khác";
    case "password": return item.serviceName.trim() || "Khác";
    case "api_key": case "ssh": return item.provider.trim() || "Khác";
    case "environment": return item.serviceName?.trim() || "Khác";
    case "recovery_codes": return item.provider?.trim() || item.service.trim() || "Khác";
    default: return "Khác";
  }
}

export function projectServices(items: readonly VaultItem[]): string[] {
  const services = new Map<string, string>();
  for (const item of items) {
    const label = itemService(item);
    services.set(normalizeSearchText(label), label);
  }
  return [...services.values()].sort((a, b) => a.localeCompare(b));
}

export function visibleProjects(data: VaultDataV3, query: string, group: ProjectGroup, sort: ProjectSort, favoritesOnly = false): Project[] {
  const terms = normalizeSearchText(query).split(" ").filter(Boolean);
  const counts = new Map<string, number>();
  for (const link of data.memberships) counts.set(link.projectId, (counts.get(link.projectId) ?? 0) + 1);
  return data.projects.filter((project) => {
    if (group === "pinned" && !project.pinned) return false;
    if (group === "active" && project.archived) return false;
    if (group === "archived" && !project.archived) return false;
    if (favoritesOnly && !project.favorite) return false;
    const text = normalizeSearchText([project.name, project.description ?? "", project.repositoryUrl ?? "", project.websiteUrl ?? ""].join(" "));
    return terms.every((term) => text.includes(term));
  }).sort((a, b) => Number(b.pinned) - Number(a.pinned) ||
    (sort === "name" ? a.name.localeCompare(b.name) : sort === "count" ? (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) : b.updatedAt - a.updatedAt) || a.id.localeCompare(b.id));
}

export function workspaceItems(data: VaultDataV3, projectId: string | null, query = "", type: VaultItemType | "all" = "all"): VaultItem[] {
  const linked = new Set(data.memberships.filter((link) => projectId === null || link.projectId === projectId).map((link) => link.itemId));
  const matches = query.trim() ? new Set(searchVault(data, query, { type }).map((result) => result.item.id)) : null;
  return data.items.filter((item) => (!matches || matches.has(item.id)) && (type === "all" || item.type === type) && (projectId === null ? !linked.has(item.id) : linked.has(item.id)));
}

export function groupWorkspaceItems(items: readonly VaultItem[], mode: "type" | "service", showEmpty = false) {
  if (mode === "type") return PROJECT_ITEM_TYPES.map(({ type, label }) => ({ key: type, label, items: items.filter((item) => item.type === type) })).filter((group) => showEmpty || group.items.length);
  const groups = new Map<string, { key: string; label: string; items: VaultItem[] }>();
  for (const item of items) {
    const label = itemService(item);
    const key = normalizeSearchText(label);
    if (!groups.has(key)) groups.set(key, { key, label, items: [] });
    groups.get(key)!.items.push(item);
  }
  return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label));
}
