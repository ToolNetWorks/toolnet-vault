import {
  argon2idAsync,
} from "@noble/hashes/argon2.js";

import { encodeText } from "./encoding";
import { requireSecureCrypto } from "./random";

export const KDF_OPTIONS = {
  m: 65536,
  t: 3,
  p: 1,
  dkLen: 32,
} as const;

export function validateNewPassword(
  password: string,
): void {
  if (
    Array.from(password).length < 12 ||
    encodeText(password).length > 1024
  ) {
    throw new Error(
      "Master Password phải có ít nhất 12 ký tự và không quá 1024 byte.",
    );
  }
}

export async function deriveVaultKeyMaterial(
  password: string,
  salt: Uint8Array,
): Promise<Uint8Array<ArrayBuffer>> {
  if (!password || salt.length !== 16) {
    throw new Error("Invalid key parameters");
  }

  const passwordBytes = encodeText(password);

  if (passwordBytes.length > 1024) {
    passwordBytes.fill(0);
    throw new Error("Invalid password length");
  }

  try {
    const derived = await argon2idAsync(
      passwordBytes,
      salt,
      {
        ...KDF_OPTIONS,
        asyncTick: 10,
      },
    );

    const rawKey = new Uint8Array(derived);
    derived.fill(0);

    return rawKey;
  } finally {
    passwordBytes.fill(0);
  }
}

export async function deriveVaultKey(
  password: string,
  salt: Uint8Array,
): Promise<CryptoKey> {
  const crypto = requireSecureCrypto();

  const rawKey = await deriveVaultKeyMaterial(
    password,
    salt,
  );

  try {
    return await crypto.subtle.importKey(
      "raw",
      rawKey,
      { name: "AES-GCM" },
      false,
      ["encrypt", "decrypt"],
    );
  } finally {
    rawKey.fill(0);
  }
}
