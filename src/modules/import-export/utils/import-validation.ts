import { VAULT_ITEM_TYPES } from "@/core/vault/schema/types";
import type { VaultItem, VaultItemType } from "@/core/vault/schema/types";

import type { NormalizedBatch } from "./import-normalization";

export interface ImportSummary {
  total: number;
  valid: number;
  invalid: number;
  duplicate: number;
  conflict: number;
  unsupported: number;
  byType: Record<VaultItemType, number>;
  unsupportedFields: string[];
  capacityReasons: string[];
}

export function summarizeBatch(batch: NormalizedBatch): ImportSummary {
  const byType = Object.fromEntries(
    VAULT_ITEM_TYPES.map((type) => [type, 0]),
  ) as Record<VaultItemType, number>;

  const unsupportedFields = new Set<string>();
  for (const entry of batch.items) {
    if (entry.targetType) byType[entry.targetType] += 1;
    for (const field of entry.unsupportedFields) unsupportedFields.add(field);
  }

  return {
    total: batch.items.length,
    valid: batch.items.filter(
      (entry) => entry.item && entry.validationErrors.length === 0,
    ).length,
    invalid: batch.items.filter(
      (entry) =>
        entry.targetType !== null &&
        (!entry.item || entry.validationErrors.length > 0),
    ).length,
    duplicate: batch.items.filter((entry) => entry.duplicateStatus === "duplicate").length,
    conflict: batch.items.filter((entry) => entry.duplicateStatus === "conflict").length,
    unsupported: batch.items.filter((entry) => !entry.targetType).length,
    byType,
    unsupportedFields: [...unsupportedFields],
    capacityReasons: [],
  };
}

/**
 * Schema V2 write protection. Authenticator (TOTP) items stay compatible with
 * a stored V1 Vault; every other type requires an explicitly migrated Vault
 * AND the build-level V2 write flag. This check runs *before* any commit.
 */
export function assertV2Writable(
  items: readonly VaultItem[],
  schemaVersion: number,
  v2WriteEnabled: boolean,
): void {
  const needsV2 = items.some((item) => item.type !== "totp");
  if (!needsV2) return;
  if (schemaVersion !== 2) {
    throw new Error(
      "Vault đang dùng Schema V1. Hãy nâng cấp Schema V2 tường minh trước khi nhập loại item này.",
    );
  }
  if (!v2WriteEnabled) {
    throw new Error(
      "Ghi Schema V2 chưa được bật cho bản dựng này. Import bị chặn trước khi ghi.",
    );
  }
}
