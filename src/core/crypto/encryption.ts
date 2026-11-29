import type { VaultEnvelope } from "./types";

import {
  encodeText,
  decodeText,
  toBase64,
  fromBase64,
} from "./encoding";

import {
  randomBytes,
  requireSecureCrypto,
} from "./random";

const AAD = encodeText("toolnet-vault:v1");

const MAX_CIPHERTEXT_SIZE = 4 * 1024 * 1024;

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

export function validateEnvelope(
  value: unknown,
): asserts value is VaultEnvelope {
  if (
    !isRecord(value) ||
    value.version !== 1 ||
    value.algorithm !== "AES-256-GCM" ||
    !isRecord(value.kdf)
  ) {
    throw new Error("Invalid vault format");
  }

  const { kdf } = value;

  if (
    kdf.algorithm !== "argon2id" ||
    kdf.memory !== 65536 ||
    kdf.iterations !== 3 ||
    kdf.parallelism !== 1 ||
    typeof kdf.salt !== "string" ||
    kdf.salt.length !== 24 ||
    fromBase64(kdf.salt).length !== 16
  ) {
    throw new Error("Invalid KDF parameters");
  }

  if (
    typeof value.iv !== "string" ||
    value.iv.length !== 16 ||
    fromBase64(value.iv).length !== 12
  ) {
    throw new Error("Invalid encryption IV");
  }

  if (
    typeof value.ciphertext !== "string" ||
    value.ciphertext.length < 24 ||
    value.ciphertext.length >
      MAX_CIPHERTEXT_SIZE
  ) {
    throw new Error("Invalid ciphertext");
  }
}

export async function encryptVault(
  key: CryptoKey,
  salt: string,
  data: unknown,
): Promise<VaultEnvelope> {
  const crypto = requireSecureCrypto();

  if (fromBase64(salt).length !== 16) {
    throw new Error("Invalid salt");
  }

  const serialized = JSON.stringify(data);

  if (typeof serialized !== "string") {
    throw new Error("Invalid vault data");
  }

  const plaintext = encodeText(serialized);
  const iv = randomBytes(12);

  try {
    const encrypted = await crypto.subtle.encrypt(
      {
        name: "AES-GCM",
        iv,
        additionalData: AAD,
        tagLength: 128,
      },
      key,
      plaintext,
    );

    const envelope: VaultEnvelope = {
      version: 1,
      algorithm: "AES-256-GCM",

      kdf: {
        algorithm: "argon2id",
        salt,
        memory: 65536,
        iterations: 3,
        parallelism: 1,
      },

      iv: toBase64(iv),

      ciphertext: toBase64(
        new Uint8Array(encrypted),
      ),
    };

    validateEnvelope(envelope);

    return envelope;
  } finally {
    plaintext.fill(0);
  }
}

export async function decryptVault(
  key: CryptoKey,
  envelope: unknown,
): Promise<unknown> {
  validateEnvelope(envelope);

  const crypto = requireSecureCrypto();

  const decrypted = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: fromBase64(envelope.iv),
      additionalData: AAD,
      tagLength: 128,
    },
    key,
    fromBase64(envelope.ciphertext),
  );

  try {
    return JSON.parse(
      decodeText(decrypted),
    );
  } finally {
    new Uint8Array(decrypted).fill(0);
  }
}
