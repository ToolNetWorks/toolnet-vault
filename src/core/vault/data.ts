import type {
  AuthenticatorAccount,
} from "@/modules/authenticator/types";

import type {
  TotpItem,
  VaultData,
} from "./schema/types";

import {
  validateVaultData,
} from "./validation/validate";

import {
  normalizeVaultData,
  resolveStoredData,
} from "./migrations/migrate";

import {
  upsertTotpAccount,
  removeTotpAccount,
} from "./operations/operations";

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
} from "./migrations/migrate";

export type {
  VaultData,
  VaultDataV1,
  VaultDataV2,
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

  const normalized = normalizeVaultData(data);
  const next = removeTotpAccount(normalized, id);

  return resolveStoredData(
    next,
    data.version,
  ) as T;
}
