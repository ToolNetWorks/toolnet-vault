import type { VaultDataV1, VaultDataV2 } from "./types";

export const SCHEMA_VERSION_V1 = 1;
export const SCHEMA_VERSION_V2 = 2;

export type SchemaVersion =
  | typeof SCHEMA_VERSION_V1
  | typeof SCHEMA_VERSION_V2;

export const SUPPORTED_READ_VERSIONS: readonly SchemaVersion[] = [
  SCHEMA_VERSION_V1,
  SCHEMA_VERSION_V2,
];

export const DEFAULT_WRITE_VERSION: SchemaVersion =
  SCHEMA_VERSION_V1;

export function isSupportedSchemaVersion(
  value: unknown,
): value is SchemaVersion {
  return (
    value === SCHEMA_VERSION_V1 ||
    value === SCHEMA_VERSION_V2
  );
}

export function assertSupportedSchemaVersion(
  version: unknown,
): asserts version is SchemaVersion {
  if (!isSupportedSchemaVersion(version)) {
    throw new Error("Phiên bản Vault không được hỗ trợ.");
  }
}

export type StoredVaultData =
  | VaultDataV1
  | VaultDataV2;

export function canPersistSchemaV2(): boolean {
  return (
    process.env.NEXT_PUBLIC_VAULT_SCHEMA_V2_WRITE ===
    "true"
  );
}

export function writeVersionFor(
  current: SchemaVersion,
): SchemaVersion {
  return current;
}
