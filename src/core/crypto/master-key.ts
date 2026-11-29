import type {
  VaultEnvelope,
  UnlockedVault,
} from "./types";

import {
  deriveVaultKey,
  validateNewPassword,
} from "./key-derivation";

import {
  encryptVault,
  decryptVault,
  validateEnvelope,
} from "./encryption";

import {
  fromBase64,
  toBase64,
} from "./encoding";

import { randomBytes } from "./random";

export async function createVault(
  password: string,
): Promise<{
  envelope: VaultEnvelope;
  session: UnlockedVault;
}> {
  validateNewPassword(password);

  const saltBytes = randomBytes(16);

  const salt = toBase64(saltBytes);

  const key = await deriveVaultKey(
    password,
    saltBytes,
  );

  const data = {
    version: 1,
    items: [],
  };

  const envelope = await encryptVault(
    key,
    salt,
    data,
  );

  return {
    envelope,
    session: {
      key,
      salt,
      data,
    },
  };
}

export async function unlockVault(
  password: string,
  envelope: unknown,
): Promise<UnlockedVault> {
  validateEnvelope(envelope);

  try {
    const key = await deriveVaultKey(
      password,
      fromBase64(envelope.kdf.salt),
    );

    const data = await decryptVault(
      key,
      envelope,
    );

    return {
      key,
      salt: envelope.kdf.salt,
      data,
    };
  } catch {
    throw new Error(
      "Master Password không đúng hoặc dữ liệu Vault đã bị hỏng.",
    );
  }
}

export async function sealVault(
  session: UnlockedVault,
  data: unknown,
): Promise<VaultEnvelope> {
  return encryptVault(
    session.key,
    session.salt,
    data,
  );
}
