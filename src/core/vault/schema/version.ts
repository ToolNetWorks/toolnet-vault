import type {
  VaultDataV1,
  VaultDataV2,
  VaultDataV3,
} from "./types";

export const SCHEMA_VERSION_V1 = 1;
export const SCHEMA_VERSION_V2 = 2;
export const SCHEMA_VERSION_V3 = 3;

export type SchemaVersion =
  | typeof SCHEMA_VERSION_V1
  | typeof SCHEMA_VERSION_V2
  | typeof SCHEMA_VERSION_V3;

export const SUPPORTED_READ_VERSIONS: readonly SchemaVersion[] = [
  SCHEMA_VERSION_V1,
  SCHEMA_VERSION_V2,
  SCHEMA_VERSION_V3,
];

export const DEFAULT_WRITE_VERSION: SchemaVersion =
  SCHEMA_VERSION_V1;

export function isSupportedSchemaVersion(
  value: unknown,
): value is SchemaVersion {
  return (
    value === SCHEMA_VERSION_V1 ||
    value === SCHEMA_VERSION_V2 ||
    value === SCHEMA_VERSION_V3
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
  | VaultDataV2
  | VaultDataV3;

export function canPersistSchemaV2(): boolean {
  return (
    process.env.NEXT_PUBLIC_VAULT_SCHEMA_V2_WRITE ===
    "true"
  );
}

/** Schema V3 is intentionally opt-in and remains disabled in production. */
export function canPersistSchemaV3(): boolean {
  return process.env.NEXT_PUBLIC_VAULT_SCHEMA_V3_WRITE === "true";
}

export function canPersistSmartLinking(): boolean {
  return canPersistSchemaV3() && process.env.NEXT_PUBLIC_VAULT_SMART_LINKING_WRITE === "true";
}

export function writeVersionFor(
  current: SchemaVersion,
): SchemaVersion {
  return current;
}
