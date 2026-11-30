import type { VaultDataWithItems, VaultItem, VaultItemType } from "@/core/vault/schema/types";
import { itemTitle } from "@/core/vault/selectors/selectors";
import { parseEnv } from "@/modules/environment/utils/env-parser";

export interface SearchFilters {
  type?: VaultItemType | "all";
  favoritesOnly?: boolean;
  project?: string;
  category?: string;
  tags?: string[];
}

export interface SearchResult {
  item: Pick<VaultItem, "id" | "type">;
  title: string;
  metadata: string;
  relevance: number;
}

interface SearchFields {
  title: string;
  preferred: string[];
  project: string[];
  other: string[];
  display: string[];
}

export interface SearchEntry {
  id: string;
  type: VaultItemType;
  title: string;
  metadata: string;
  favorite: boolean;
  updatedAt: number;
  category: string;
  projects: string[];
  tags: string[];
  normalized: SearchFields;
}

export function buildSearchIndex(data: VaultDataWithItems): SearchEntry[] {
  return data.items.map((item) => {
    const projects = data.version === 3
      ? data.memberships
        .filter((membership) => membership.itemId === item.id)
        .map((membership) => data.projects.find((project) => project.id === membership.projectId)?.name ?? "")
        .filter(Boolean)
      : [];
    const fields = searchableFields(item, projects);
    return {
      id: item.id, type: item.type, title: fields.title, metadata: fields.display.filter(Boolean).join(" · "),
      favorite: item.favorite, updatedAt: item.updatedAt, category: normalizeSearchText(item.category),
      projects: [...projectFields(item), ...projects].map(normalizeSearchText), tags: (item.tags ?? []).map(normalizeSearchText),
      normalized: { title: normalizeSearchText(fields.title), preferred: fields.preferred.map(normalizeSearchText), project: fields.project.map(normalizeSearchText), other: fields.other.map(normalizeSearchText), display: [] },
    };
  });
}

export function searchIndex(index: readonly SearchEntry[], query: string, filters: SearchFilters = {}): Array<SearchEntry & { relevance: number }> {
  const normalizedQuery = normalizeSearchText(query);
  const terms = normalizedQuery.split(" ").filter(Boolean);
  const results: Array<SearchEntry & { relevance: number }> = [];
  for (const entry of index) {
    if (filters.type && filters.type !== "all" && entry.type !== filters.type) continue;
    if (filters.favoritesOnly && !entry.favorite) continue;
    if (filters.project && !entry.projects.includes(normalizeSearchText(filters.project))) continue;
    if (filters.category && entry.category !== normalizeSearchText(filters.category)) continue;
    if (filters.tags?.some((tag) => !entry.tags.includes(normalizeSearchText(tag)))) continue;
    const fields = entry.normalized;
    const allFields = [fields.title, ...fields.preferred, ...fields.project, ...fields.other];
    if (!terms.every((term) => allFields.some((field) => field.includes(term)))) continue;
    results.push({ ...entry, relevance: getRelevance(fields, normalizedQuery, terms) });
  }
  return results.sort((a, b) => a.relevance - b.relevance || Number(b.favorite) - Number(a.favorite) || b.updatedAt - a.updatedAt || a.id.localeCompare(b.id));
}

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLocaleLowerCase("vi-VN")
    .trim()
    .replace(/\s+/g, " ");
}

export function searchVault(
  data: VaultDataWithItems,
  query: string,
  filters: SearchFilters = {},
): SearchResult[] {
  const items = new Map(data.items.map((item) => [item.id, item]));
  return searchIndex(buildSearchIndex(data), query, filters).flatMap((entry) => {
    const item = items.get(entry.id);
    return item ? [{ item: { id: item.id, type: item.type }, title: entry.title, metadata: entry.metadata, relevance: entry.relevance }] : [];
  });
}

function getRelevance(fields: SearchFields, query: string, terms: string[]): number {
  if (!query) return 0;
  const title = fields.title;
  if (title === query) return 0;
  if (title.startsWith(query)) return 1;
  if (title.includes(query) || (terms.length > 1 && terms.every((term) => title.includes(term)))) return 2;
  if (matchesAtTier(fields.preferred, query, terms)) return 3;
  if (matchesAtTier(fields.project, query, terms)) return 4;
  if (matchesAtTier(fields.other, query, terms)) return 5;
  return 5;
}

function matchesAtTier(values: string[], query: string, terms: string[]): boolean {
  const normalized = values;
  if (normalized.some((value) => value === query || value.startsWith(query) || value.includes(query))) return true;
  return terms.length > 1 && terms.every((term) => normalized.some((value) => value.includes(term)));
}

function projectFields(item: VaultItem): string[] {
  return [item.project ?? "", item.type === "environment" ? item.projectName : ""].filter(Boolean);
}

function searchableFields(item: VaultItem, projects: string[] = []): SearchFields {
  const title = itemTitle(item);
  const project = [...projectFields(item), ...projects];
  switch (item.type) {
    case "totp":
      return { title, preferred: [], project, other: [item.issuer, item.account, item.category, ...(item.tags ?? [])], display: [item.category, ...project] };
    case "password":
      return { title, preferred: [item.serviceName], project, other: [item.username, item.email, item.websiteUrl, item.category, ...(item.tags ?? [])], display: [item.serviceName, item.username, ...project] };
    case "api_key":
      return { title, preferred: [item.provider], project, other: [item.keyName, item.environment, item.category, ...(item.tags ?? [])], display: [item.provider, ...project, item.environment] };
    case "ssh":
      return { title, preferred: [item.provider], project, other: [item.serverName, item.host, item.hostname ?? "", item.ipv4 ?? "", item.ipv6 ?? "", item.username, item.region, item.operatingSystem ?? "", item.osVersion ?? "", item.category, ...(item.tags ?? [])], display: [item.provider, item.region, ...project] };
    case "environment": {
      const keys = parseEnv(item.rawContent).variables.filter((variable) => variable.keyValid).map((variable) => variable.key);
      return { title, preferred: [item.serviceName ?? ""], project: [item.projectName, ...project], other: [item.environment, item.filename, item.relativePath ?? "", item.category, ...keys, ...(item.tags ?? [])], display: [item.projectName || item.project, ...project, item.serviceName ?? "", item.environment, item.filename] };
    }
    case "secure_note":
      return { title, preferred: [], project, other: [item.category, ...(item.tags ?? [])], display: [item.category, ...project] };
    case "recovery_codes":
      return { title, preferred: [item.provider ?? "", item.service], project, other: [item.account, item.username ?? "", item.email ?? "", item.category, ...(item.tags ?? [])], display: [item.provider || item.service, item.account, ...project] };
    case "custom":
      return { title, preferred: [], project, other: [item.category, ...item.fields.flatMap((field) => [field.label ?? "", field.key]), ...(item.tags ?? [])], display: [item.category, ...project] };
  }
}
