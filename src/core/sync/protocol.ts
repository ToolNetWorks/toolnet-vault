import type {
  VaultEnvelope,
} from "../crypto/types";

import {
  validateEnvelope,
} from "../crypto/encryption";

export const MAX_BODY_BYTES =
  4 * 1024 * 1024 + 4096;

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
