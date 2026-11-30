import type {
  VaultEnvelope,
} from "../crypto/types";

import {
  validateEnvelope,
} from "../crypto/encryption";

export const MAX_BODY_BYTES =
  4 * 1024 * 1024 + 4096;

export const WRITE_PROTOCOL_HEADER =
  "x-toolnet-vault-write-protocol";

export const VAULT_WRITE_PROTOCOL_V1 = 1;
export const VAULT_WRITE_PROTOCOL_V2 = 2;
export const VAULT_WRITE_PROTOCOL_V3 = 3;
export const VAULT_WRITE_PROTOCOL_SMART_LINKING = 4;

export const SUPPORTED_WRITE_PROTOCOL =
  VAULT_WRITE_PROTOCOL_SMART_LINKING;

export function writeProtocolForSchema(schemaVersion: number): number {
  if (schemaVersion === 3) return VAULT_WRITE_PROTOCOL_SMART_LINKING;
  return VAULT_WRITE_PROTOCOL_V2;
}

export function parseWriteProtocol(
  value: string | null,
): number {
  if (value === null) {
    return VAULT_WRITE_PROTOCOL_V1;
  }

  if (!/^\d+$/.test(value)) {
    throw new Error("Invalid write protocol");
  }

  const protocol = Number(value.trim());

  if (
    !Number.isSafeInteger(protocol) ||
    protocol < VAULT_WRITE_PROTOCOL_V1 ||
    protocol > SUPPORTED_WRITE_PROTOCOL
  ) {
    throw new Error("Unsupported write protocol");
  }

  return protocol;
}

export function minimumWriteProtocol(
  value: string | undefined,
): number {
  if (!value) return 0;

  const parsed = Number(value.trim());

  if (
    !/^\d+$/.test(value.trim()) ||
    !Number.isSafeInteger(parsed) ||
    parsed < VAULT_WRITE_PROTOCOL_V1 ||
    parsed > SUPPORTED_WRITE_PROTOCOL
  ) {
    return SUPPORTED_WRITE_PROTOCOL + 1;
  }

  return parsed;
}

export function isWriteProtocolAllowed(
  client: number,
  minimum: number,
): boolean {
  return client >= minimum;
}

export interface VaultWriteRequest {
  expectedRevision: number;
  envelope: VaultEnvelope;
}

function hasExactKeys(
  value: object,
  keys: string[],
): boolean {
  const actual = Object.keys(value);

  return (
    actual.length === keys.length &&
    keys.every((key) =>
      Object.hasOwn(value, key),
    )
  );
}

export function validateSyncEnvelope(
  value: unknown,
): asserts value is VaultEnvelope {
  validateEnvelope(value);

  if (
    !hasExactKeys(value, [
      "version",
      "algorithm",
      "kdf",
      "iv",
      "ciphertext",
    ])
  ) {
    throw new Error(
      "Unexpected envelope fields",
    );
  }

  if (
    !hasExactKeys(value.kdf, [
      "algorithm",
      "salt",
      "memory",
      "iterations",
      "parallelism",
    ])
  ) {
    throw new Error(
      "Unexpected KDF fields",
    );
  }

  if (
    value.ciphertext.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(
      value.ciphertext,
    )
  ) {
    throw new Error("Invalid ciphertext encoding");
  }
}

export function parseWriteRequest(
  value: unknown,
): VaultWriteRequest {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value)
  ) {
    throw new Error("Invalid request");
  }

  if (
    !hasExactKeys(value, [
      "expectedRevision",
      "envelope",
    ])
  ) {
    throw new Error("Unexpected request fields");
  }

  const body =
    value as Record<string, unknown>;

  if (
    typeof body.expectedRevision !== "number" ||
    !Number.isSafeInteger(body.expectedRevision) ||
    body.expectedRevision < 0 ||
    body.expectedRevision >= Number.MAX_SAFE_INTEGER
  ) {
    throw new Error("Invalid revision");
  }

  validateSyncEnvelope(body.envelope);

  return {
    expectedRevision: body.expectedRevision,
    envelope: body.envelope,
  };
}
