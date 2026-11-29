import {
  validateV1Data,
  validateV2Data,
  validateVaultData,
} from "../validation/validate";

import type {
  AuthenticatorAccount,
} from "@/modules/authenticator/types";

import type {
  VaultDataV1,
  VaultDataV2,
} from "../schema/types";

import {
  SCHEMA_VERSION_V1,
  SCHEMA_VERSION_V2,
  assertSupportedSchemaVersion,
  canPersistSchemaV2,
  writeVersionFor,
  type SchemaVersion,
  type StoredVaultData,
} from "../schema/version";

const V1_ACCOUNT_KEYS = [
  "id",
  "type",
  "issuer",
  "account",
  "secret",
  "category",
  "algorithm",
  "digits",
  "period",
  "favorite",
  "createdAt",
  "updatedAt",
];

function hasExactKeys(
  value: object,
  keys: string[],
): boolean {
  return (
    Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
  );
}

export function migrateVaultData(
  value: unknown,
): VaultDataV2 {
  validateVaultData(value);

  if (value.version === SCHEMA_VERSION_V2) {
    validateV2Data(value);
    return value;
  }

  validateV1Data(value);

  const migrated: VaultDataV2 = {
    version: SCHEMA_VERSION_V2,
    items: [...value.items],
  };

  validateV2Data(migrated);
  return migrated;
}

export function normalizeVaultData(
  value: unknown,
): VaultDataV2 {
  return migrateVaultData(value);
}

export function downgradeToV1(
  data: VaultDataV2,
): VaultDataV1 | null {
  try {
    validateV2Data(data);
  } catch {
    return null;
  }

  for (const item of data.items) {
    if (
      item.type !== "totp" ||
      !hasExactKeys(item, V1_ACCOUNT_KEYS)
    ) {
      return null;
    }
  }

  const result: VaultDataV1 = {
    version: SCHEMA_VERSION_V1,
    items: data.items as AuthenticatorAccount[],
  };

  try {
    validateV1Data(result);
  } catch {
    return null;
  }

  return result;
}

export function isDowngradeable(
  data: VaultDataV2,
): boolean {
  return downgradeToV1(data) !== null;
}

export function resolveStoredData(
  data: VaultDataV2,
  target: SchemaVersion,
): StoredVaultData {
  validateV2Data(data);
  assertSupportedSchemaVersion(target);

  const version = writeVersionFor(target);

  if (version === SCHEMA_VERSION_V2) {
    return data;
  }

  const v1 = downgradeToV1(data);

  if (!v1) {
    throw new Error(
      "Vault chứa dữ liệu chưa hỗ trợ bởi schema V1. " +
      "Cần bật ghi schema V2 sau khi cập nhật client.",
    );
  }

  return v1;
}

export function canWriteSchemaV2(
  data: unknown,
): boolean {
  if (!canPersistSchemaV2()) return false;
  try {
    validateV2Data(data);
    return true;
  } catch {
    return false;
  }
}

export function schemaVersionOf(
  value: unknown,
): SchemaVersion {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value)
  ) {
    throw new Error(
      "Phiên bản Vault không hợp lệ.",
    );
  }

  const version = (value as { version?: unknown })
    .version;
  assertSupportedSchemaVersion(version);
  return version;
}
