import { validateVaultData, MAX_ITEMS, type VaultData } from "../vault/data";
import type { AuthenticatorAccount } from "../../modules/authenticator/types";

export interface MergeResult {
  data: VaultData;
  added: number;
  duplicates: number;
  conflicts: number;
}

function identity(item: AuthenticatorAccount): string {
  return JSON.stringify([
    item.issuer.trim().toLowerCase(),
    item.account.trim().toLowerCase(),
  ]);
}

function credentials(item: AuthenticatorAccount): string {
  return JSON.stringify([
    item.secret.toUpperCase().replace(/\s+/g, "").replace(/=+$/, ""),
    item.algorithm,
    item.digits,
    item.period,
  ]);
}

export function mergeBackupData(current: VaultData, incoming: VaultData): MergeResult {
  validateVaultData(current);
  validateVaultData(incoming);
  if (!current.items.length) {
    return {
      data: { version: 1, items: [...incoming.items] },
      added: incoming.items.length,
      duplicates: 0,
      conflicts: 0,
    };
  }
  const items = [...current.items];
  let added = 0;
  let duplicates = 0;
  let conflicts = 0;
  for (const item of incoming.items) {
    const matches = items.filter((existing) =>
      existing.id === item.id || identity(existing) === identity(item),
    );
    if (matches.length) {
      if (matches.every((existing) => credentials(existing) === credentials(item))) {
        duplicates += 1;
      } else {
        conflicts += 1;
      }
      continue;
    }
    if (items.length >= MAX_ITEMS) {
      throw new Error("Vượt quá giới hạn tài khoản. Backup chưa được lưu.");
    }
    items.push(item);
    added += 1;
  }
  const data: VaultData = { version: 1, items };
  validateVaultData(data);
  return { data, added, duplicates, conflicts };
}
