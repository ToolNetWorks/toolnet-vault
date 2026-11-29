import {
  vaultItemFingerprint,
  vaultItemIdentity,
} from "@/core/backup/merge";

import type { VaultItem } from "@/core/vault/schema/types";

import type {
  NormalizedBatch,
  NormalizedImportItem,
} from "./import-normalization";

/**
 * Uses the exact identity/fingerprint rules as backup restore. Two items with
 * the same identity but different credentials are a conflict, never a silent
 * overwrite, and duplicates inside one batch are detected as well.
 */
export function classifyDuplicates(
  batch: NormalizedBatch,
  existing: readonly VaultItem[],
): NormalizedBatch {
  const accepted: VaultItem[] = [];

  const items = batch.items.map((entry): NormalizedImportItem => {
    if (!entry.item || entry.validationErrors.length > 0) return entry;

    const matches = [...existing, ...accepted].filter(
      (item) =>
        item.id === entry.item?.id ||
        vaultItemIdentity(item) === vaultItemIdentity(entry.item!),
    );

    if (matches.length === 0) {
      accepted.push(entry.item);
      return { ...entry, duplicateStatus: "none", selected: true };
    }

    const duplicate = matches.every(
      (item) =>
        item.type === entry.item!.type &&
        vaultItemFingerprint(item) === vaultItemFingerprint(entry.item!),
    );
    return {
      ...entry,
      duplicateStatus: duplicate ? "duplicate" : "conflict",
      // Default: skip. Never overwrite existing data without an explicit choice.
      selected: false,
    };
  });

  return { ...batch, items };
}
