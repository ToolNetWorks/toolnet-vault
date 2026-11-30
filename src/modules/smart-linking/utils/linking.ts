import type { ItemRelationshipType, VaultDataV3, VaultItemType } from "@/core/vault/schema/types";
import { itemTitle } from "@/core/vault/selectors/selectors";
import { itemService } from "@/modules/projects/utils/workspace";
import { buildSearchIndex, normalizeSearchText, searchIndex } from "@/modules/global-search/utils/search-engine";

export const SERVICE_PROVIDERS = ["GitHub", "GitLab", "Neon", "Turso", "Aiven", "Supabase", "Cloudflare", "Vercel", "Render", "Railway", "Northflank", "DigitalOcean", "AWS", "Google Cloud", "Azure", "Telegram", "OpenAI", "Gemini", "OpenRouter", "Hugging Face", "Docker", "Ubuntu", "Debian", "Linux", "MySQL", "PostgreSQL", "Redis", "VPS", "Custom Provider"] as const;
export const RELATIONSHIP_LABELS: Record<ItemRelationshipType, string> = { related_to: "Liên quan", authenticates: "Xác thực 2FA", recovery_for: "Khôi phục cho", credential_for: "Thông tin đăng nhập", token_for: "Token cho", environment_for: "Môi trường cho", hosted_on: "Lưu trữ trên", database_for: "Database cho", depends_on: "Phụ thuộc" };
export interface LinkFilters { query?: string; projectId?: string; provider?: string; type?: VaultItemType | "all"; favorite?: boolean; unlinked?: boolean }
export function relationshipEndpoints(data: VaultDataV3, sourceId: string, targetId: string, type: ItemRelationshipType) {
  const source = data.items.find((item) => item.id === sourceId);
  const target = data.items.find((item) => item.id === targetId);
  if ((type === "authenticates" && source?.type !== "totp" && target?.type === "totp") || (type === "recovery_for" && source?.type !== "recovery_codes" && target?.type === "recovery_codes")) return { sourceId: targetId, targetId: sourceId };
  return { sourceId, targetId };
}
export function linkProviderMap(data: VaultDataV3): Map<string, string[]> {
  const providers = new Map(data.items.map((item) => [item.id, new Set(itemService(item) === "Khác" ? [] : [itemService(item)])]));
  const groups = new Map((data.serviceGroups ?? []).map((group) => [group.id, group]));
  for (const link of data.serviceMemberships ?? []) { const group = groups.get(link.groupId); if (group) providers.get(link.itemId)?.add(group.provider); }
  return new Map([...providers].map(([id, values]) => [id, [...values]]));
}
export const itemProviders = (data: VaultDataV3, itemId: string) => linkProviderMap(data).get(itemId) ?? [];

/** Metadata-only result objects: never return secret-bearing items to the picker. */
export function suggestLinkItems(data: VaultDataV3, sourceId: string, filters: LinkFilters = {}) {
  const providerMap = linkProviderMap(data);
  const projectMap = new Map<string, string[]>();
  for (const link of data.memberships) { if (!projectMap.has(link.itemId)) projectMap.set(link.itemId, []); projectMap.get(link.itemId)!.push(link.projectId); }
  const sourceProjects = new Set(data.memberships.filter((link) => link.itemId === sourceId).map((link) => link.projectId));
  const sourceProviders = new Set((providerMap.get(sourceId) ?? []).map(normalizeSearchText));
  const linked = new Set(data.relationships.flatMap((link) => link.sourceId === sourceId ? [link.targetId] : link.targetId === sourceId ? [link.sourceId] : []));
  const matches = new Map(searchIndex(buildSearchIndex(data), filters.query ?? "", { type: filters.type, favoritesOnly: filters.favorite }).map((entry) => [entry.id, entry.relevance]));
  return data.items.flatMap((item) => {
    const providers = providerMap.get(item.id) ?? [];
    const projects = projectMap.get(item.id) ?? [];
    if (item.id === sourceId || !matches.has(item.id) || (filters.unlinked && linked.has(item.id)) || (filters.projectId && !projects.includes(filters.projectId)) || (filters.provider && !providers.some((label) => normalizeSearchText(label) === normalizeSearchText(filters.provider!)))) return [];
    const score = (providers.some((label) => sourceProviders.has(normalizeSearchText(label))) ? 4 : 0) + (projects.some((id) => sourceProjects.has(id)) ? 2 : 0);
    return [{ id: item.id, type: item.type, title: itemTitle(item), providers, projects, linked: linked.has(item.id), score, relevance: matches.get(item.id)! }];
  }).sort((a, b) => b.score - a.score || a.relevance - b.relevance || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}

export function serviceWorkspaceGroups(data: VaultDataV3, projectId: string, items: readonly { id: string }[]) {
  const visible = new Set(items.map((item) => item.id));
  const assigned = new Set<string>();
  const groups = (data.serviceGroups ?? []).filter((group) => group.projectIds.includes(projectId)).map((group) => {
    const ids = new Set((data.serviceMemberships ?? []).filter((link) => link.groupId === group.id && visible.has(link.itemId)).map((link) => link.itemId));
    for (const id of ids) assigned.add(id);
    return { key: group.id, label: `${group.provider} · ${group.name}`, items: data.items.filter((item) => ids.has(item.id)) };
  });
  return [...groups, { key: "unassigned", label: "Chưa có nhóm dịch vụ", items: data.items.filter((item) => visible.has(item.id) && !assigned.has(item.id)) }];
}
