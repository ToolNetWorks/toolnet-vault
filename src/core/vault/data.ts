import type {
  AuthenticatorAccount,
} from "@/modules/authenticator/types";

import type {
  TotpItem,
  VaultData,
  VaultDataV3,
} from "./schema/types";

import {
  validateVaultData,
  validateV3Data,
  validateVaultItem,
} from "./validation/validate";

import {
  normalizeVaultData,
  resolveStoredData,
} from "./migrations/migrate";

import {
  upsertTotpAccount,
  removeTotpAccount,
} from "./operations/operations";

import { cleanServiceMemberships } from "./services/cleanup";

export {
  MAX_ITEMS,
  MAX_VAULT_PLAINTEXT_BYTES,
  VAULT_LIMITS,
} from "./schema/limits";

export {
  validateAccount,
  validateVaultData,
  validateV1Data,
  validateV2Data,
  validateV3Data,
  validateVaultItem,
  isValidVaultData,
  utf8Bytes,
} from "./validation/validate";

export {
  migrateVaultData,
  normalizeVaultData,
  downgradeToV1,
  isDowngradeable,
  resolveStoredData,
  schemaVersionOf,
  canWriteSchemaV2,
  canWriteSchemaV3,
} from "./migrations/migrate";

export { migrateVaultDataToV3 } from "./migrations/projects";

export type {
  VaultData,
  VaultDataV1,
  VaultDataV2,
  VaultDataV3,
  VaultDataWithItems,
  Project,
  ProjectPatch,
  NewProject,
  ProjectMembership,
  ItemRelationship,
  ItemRelationshipType,
  VaultItem,
  VaultItemType,
  VaultItemMetadata,
  NewVaultItem,
  StoredVaultData,
} from "./schema";

export function upsertAccount<T extends VaultData>(
  data: T,
  account: AuthenticatorAccount,
): T {
  validateVaultData(data);

  if (data.version === 3) {
    const item = { ...account } as TotpItem;
    delete item.project;
    validateVaultItem(item);
    const index = data.items.findIndex((entry) => entry.id === item.id);
    if (index >= 0 && data.items[index].type !== "totp") {
      throw new Error("ID này đã được dùng cho loại mục khác.");
    }
    const items = [...data.items];
    if (index >= 0) items[index] = item;
    else items.push(item);
    const next = { ...data, items };
    validateV3Data(next);
    return next as T;
  }

  const normalized = normalizeVaultData(data);
  const next = upsertTotpAccount(
    normalized,
    account as TotpItem,
  );

  return resolveStoredData(
    next,
    data.version,
  ) as T;
}

export function removeAccount<T extends VaultData>(
  data: T,
  id: string,
): T {
  validateVaultData(data);

  if (data.version === 3) {
    const next = cleanServiceMemberships({
      ...data,
      items: data.items.filter((item) => item.id !== id),
      memberships: data.memberships.filter((membership) => membership.itemId !== id),
      relationships: data.relationships.filter((relationship) =>
        relationship.sourceId !== id && relationship.targetId !== id),
    } as VaultDataV3);
    validateV3Data(next);
    return next as T;
  }

  const normalized = normalizeVaultData(data);
  const next = removeTotpAccount(normalized, id);

  return resolveStoredData(
    next,
    data.version,
  ) as T;
}
