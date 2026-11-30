import type { VaultDataWithItems, VaultItem, VaultItemType } from "@/core/vault/schema/types";
import { countByType } from "@/core/vault/selectors/selectors";
import { MAX_ITEMS, MAX_VAULT_PLAINTEXT_BYTES } from "@/core/vault/schema/limits";

export interface VaultStatistics {
  total: number;
  byType: Record<VaultItemType, number>;
  favorites: number;
  recent: VaultItem[];
  projects: string[];
  categories: string[];
  tags: string[];
}

export interface StorageUsage {
  itemCount: number;
  itemLimit: number;
  plaintextJsonBytes: number;
  plaintextLimitBytes: number;
  usageRatio: number;
}

export function getVaultStatistics(data: VaultDataWithItems, recentLimit = 8): VaultStatistics {
  const byType = countByType(data);
  const normalizedLimit = Math.max(0, Math.floor(recentLimit));
  return {
    total: data.items.length,
    byType,
    favorites: data.items.reduce((count, item) => count + Number(item.favorite), 0),
    recent: [...data.items]
      .sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id))
      .slice(0, normalizedLimit),
    projects: uniqueSorted([
      ...data.items.flatMap((item) => [item.project ?? "", item.type === "environment" ? item.projectName : ""]),
      ...(data.version === 3 ? data.projects.map((project) => project.name) : []),
    ]),
    categories: uniqueSorted(data.items.map((item) => item.category)),
    tags: uniqueSorted(data.items.flatMap((item) => item.tags ?? [])),
  };
}

export function calculateStorageUsage(data: VaultDataWithItems): StorageUsage {
  const serialized = JSON.stringify(data);
  const plaintextJsonBytes = new TextEncoder().encode(serialized).byteLength;
  return {
    itemCount: data.items.length,
    itemLimit: MAX_ITEMS,
    plaintextJsonBytes,
    plaintextLimitBytes: MAX_VAULT_PLAINTEXT_BYTES,
    usageRatio: plaintextJsonBytes / MAX_VAULT_PLAINTEXT_BYTES,
  };
}

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "vi"));
}
