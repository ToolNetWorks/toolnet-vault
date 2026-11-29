import {
  encodeText,
  fromBase64,
  toBase64,
} from "@/core/crypto/encoding";

import {
  validateEnvelope,
} from "@/core/crypto/encryption";

import type { VaultEnvelope } from "@/core/crypto/types";

import {
  randomBytes,
  requireSecureCrypto,
} from "@/core/crypto/random";

export interface QuickUnlockRecord {
  version: 1;
  credentialId: string;
  prfSalt: string;
  kdfSalt: string;
  iv: string;
  wrappedKey: string;
  createdAt: number;
}

const WRAP_INFO = encodeText(
  "toolnet-vault:quick-unlock:prf-wrap:v1",
);

function hasExactKeys(
  value: object,
  keys: string[],
): boolean {
  return Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key));
}

export function toBase64Url(
  bytes: Uint8Array,
): string {
  return toBase64(bytes)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export function fromBase64Url(
  value: string,
): Uint8Array<ArrayBuffer> {
  if (
    !value ||
    !/^[A-Za-z0-9_-]+$/.test(value)
  ) {
    throw new Error("Invalid Base64URL data");
  }

  const padded = value
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(
      Math.ceil(value.length / 4) * 4,
      "=",
    );

  return fromBase64(padded);
}

export function matchesVaultSalt(
  record: QuickUnlockRecord,
  envelope: unknown,
): boolean {
  validateQuickUnlockRecord(record);
  validateEnvelope(envelope);
  return (
    record.kdfSalt ===
    (envelope as VaultEnvelope).kdf.salt
  );
}

export function validateQuickUnlockRecord(
  input: unknown,
): asserts input is QuickUnlockRecord {
  if (
    typeof input !== "object" ||
    input === null ||
    Array.isArray(input) ||
    !hasExactKeys(input, [
      "version",
      "credentialId",
      "prfSalt",
      "kdfSalt",
      "iv",
      "wrappedKey",
      "createdAt",
    ])
  ) {
    throw new Error("Invalid quick unlock record");
  }

  const value = input as Partial<QuickUnlockRecord>;

  if (
    value.version !== 1 ||
    typeof value.credentialId !== "string" ||
    typeof value.prfSalt !== "string" ||
    typeof value.kdfSalt !== "string" ||
    typeof value.iv !== "string" ||
    typeof value.wrappedKey !== "string" ||
    typeof value.createdAt !== "number" ||
    !Number.isSafeInteger(value.createdAt) ||
    value.createdAt < 0
  ) {
    throw new Error("Invalid quick unlock metadata");
  }

  const credentialId = fromBase64Url(value.credentialId);
  const prfSalt = fromBase64Url(value.prfSalt);
  const kdfSalt = fromBase64(value.kdfSalt);
  const iv = fromBase64(value.iv);
  const wrappedKey = fromBase64(value.wrappedKey);

  if (
    credentialId.length < 16 ||
    credentialId.length > 1024 ||
    prfSalt.length !== 32 ||
    kdfSalt.length !== 16 ||
    iv.length !== 12 ||
    wrappedKey.length < 32 ||
    wrappedKey.length > 64
  ) {
    throw new Error("Invalid quick unlock key data");
  }
}

async function deriveWrappingKey(
  prfOutput: Uint8Array,
  prfSalt: Uint8Array,
): Promise<CryptoKey> {
  if (prfOutput.length < 32 || prfSalt.length !== 32) {
    throw new Error("Invalid PRF output");
  }

  const crypto = requireSecureCrypto();

  const inputKey = await crypto.subtle.importKey(
    "raw",
    new Uint8Array(prfOutput),
    "HKDF",
    false,
    ["deriveKey"],
  );

  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: new Uint8Array(prfSalt),
      info: WRAP_INFO,
    },
    inputKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

function buildAad(
  credentialId: string,
  kdfSalt: string,
): Uint8Array<ArrayBuffer> {
  return encodeText(
    `toolnet-vault:quick-unlock:v1:${credentialId}:${kdfSalt}`,
  );
}

export async function wrapVaultKey({
  prfOutput,
  prfSalt,
  credentialId,
  kdfSalt,
  rawKey,
}: {
  prfOutput: Uint8Array;
  prfSalt: Uint8Array;
  credentialId: string;
  kdfSalt: string;
  rawKey: Uint8Array;
}): Promise<{ iv: string; wrappedKey: string }> {
  if (rawKey.length !== 32 || !credentialId || !kdfSalt) {
    throw new Error("Invalid key wrap input");
  }

  const crypto = requireSecureCrypto();
  const wrappingKey = await deriveWrappingKey(
    prfOutput,
    prfSalt,
  );

  const iv = randomBytes(12);

  const encrypted = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv,
      additionalData: buildAad(credentialId, kdfSalt),
      tagLength: 128,
    },
    wrappingKey,
    new Uint8Array(rawKey),
  );

  return {
    iv: toBase64(iv),
    wrappedKey: toBase64(
      new Uint8Array(encrypted),
    ),
  };
}

export async function unwrapVaultKey(
  record: QuickUnlockRecord,
  prfOutput: Uint8Array,
): Promise<Uint8Array<ArrayBuffer>> {
  validateQuickUnlockRecord(record);

  const crypto = requireSecureCrypto();
  const wrappingKey = await deriveWrappingKey(
    prfOutput,
    fromBase64Url(record.prfSalt),
  );

  const decrypted = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: fromBase64(record.iv),
      additionalData: buildAad(
        record.credentialId,
        record.kdfSalt,
      ),
      tagLength: 128,
    },
    wrappingKey,
    fromBase64(record.wrappedKey),
  );

  if (decrypted.byteLength !== 32) {
    throw new Error("Invalid unwrapped key length");
  }

  return new Uint8Array(decrypted);
}
