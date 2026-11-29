import {
  MAX_ITEMS,
  MAX_VAULT_PLAINTEXT_BYTES,
  MAX_ITEM_BYTES,
} from "@/core/vault/schema/limits";

import type { VaultItem } from "@/core/vault/schema/types";

/**
 * Parser limits are deliberately separate from Vault limits. A source file may
 * contain fields that are never stored, so a file can be larger than the
 * encrypted Vault while still producing a valid subset of items.
 */
export const MAX_IMPORT_FILE_BYTES = 4 * 1024 * 1024;
export const MAX_IMPORT_RECORDS = 2000;
export const MAX_IMPORT_COLUMNS = 200;
export const MAX_IMPORT_DEPTH = 24;
export const MAX_IMPORT_NODES = 20000;
export const MAX_IMPORT_FIELD_BYTES = 256 * 1024;
export const MAX_IMPORT_URI_BYTES = 262144;

const encoder = new TextEncoder();

export function utf8Length(value: string): number {
  return encoder.encode(value).byteLength;
}

export function assertImportSize(
  text: string,
  maxBytes = MAX_IMPORT_FILE_BYTES,
): void {
  if (!text) {
    throw new Error("File import rỗng.");
  }
  if (utf8Length(text) > maxBytes) {
    throw new Error("File import vượt giới hạn kích thước cho phép.");
  }
  if (text.includes("\u0000")) {
    throw new Error("File import chứa ký tự điều khiển không hợp lệ.");
  }
}

export interface CapacityResult {
  ok: boolean;
  reason: string;
  itemCount: number;
  byteCount: number;
}

/**
 * Checks the *post-mapping* candidate, not just the source file. This mirrors
 * the limits enforced by validateVaultData before an encrypted commit.
 */
export function checkImportCapacity(
  currentItems: readonly VaultItem[],
  incoming: readonly VaultItem[],
): CapacityResult {
  const itemCount = currentItems.length + incoming.length;
  const candidate = {
    version: 2 as const,
    items: [...currentItems, ...incoming],
  };
  const byteCount = utf8Length(JSON.stringify(candidate));

  if (itemCount > MAX_ITEMS) {
    return {
      ok: false,
      reason: `Tổng số mục sau nhập là ${itemCount}, vượt giới hạn ${MAX_ITEMS}.`,
      itemCount,
      byteCount,
    };
  }

  for (const item of incoming) {
    if (utf8Length(JSON.stringify(item)) > MAX_ITEM_BYTES) {
      return {
        ok: false,
        reason: `Mục "${item.title}" vượt giới hạn ${MAX_ITEM_BYTES} byte.`,
        itemCount,
        byteCount,
      };
    }
  }

  if (byteCount > MAX_VAULT_PLAINTEXT_BYTES) {
    return {
      ok: false,
      reason: "Dữ liệu sau nhập vượt giới hạn 2 MiB của Vault.",
      itemCount,
      byteCount,
    };
  }

  return { ok: true, reason: "", itemCount, byteCount };
}
