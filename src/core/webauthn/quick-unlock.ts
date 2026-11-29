import {
  readQuickUnlockRecord,
  removeQuickUnlockRecord,
  writeQuickUnlockRecord,
} from "./storage";

import {
  deriveVaultKeyMaterial,
} from "@/core/crypto/key-derivation";

import {
  decryptVault,
  validateEnvelope,
} from "@/core/crypto/encryption";

import {
  fromBase64,
  toBase64,
} from "@/core/crypto/encoding";

import {
  randomBytes,
  requireSecureCrypto,
} from "@/core/crypto/random";

import type { UnlockedVault } from "@/core/crypto/types";

import {
  fromBase64Url,
  toBase64Url,
  unwrapVaultKey,
  validateQuickUnlockRecord,
  wrapVaultKey,
  type QuickUnlockRecord,
} from "./prf-crypto";

interface PrfCreateOutputs {
  prf?: { enabled?: boolean };
}

interface PrfGetOutputs {
  prf?: {
    results?: { first?: ArrayBuffer };
  };
}

export class PrfUnsupportedError extends Error {
  constructor() {
    super("Trình duyệt không hỗ trợ WebAuthn PRF.");
    this.name = "PrfUnsupportedError";
  }
}

export function isWebAuthnAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    window.isSecureContext &&
    typeof PublicKeyCredential !== "undefined" &&
    Boolean(globalThis.crypto?.subtle)
  );
}

export async function hasPlatformAuthenticator(): Promise<boolean> {
  if (!isWebAuthnAvailable()) return false;
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export async function readQuickUnlock(): Promise<QuickUnlockRecord | null> {
  const value = await readQuickUnlockRecord();
  if (value === undefined) return null;
  validateQuickUnlockRecord(value);
  return value;
}

export async function deleteQuickUnlock(): Promise<void> {
  await removeQuickUnlockRecord();
}

async function authenticatePrf(
  record: QuickUnlockRecord,
  rpId: string,
): Promise<Uint8Array<ArrayBuffer>> {
  if (!isWebAuthnAvailable()) {
    throw new PrfUnsupportedError();
  }

  const options = {
    challenge: randomBytes(32),
    allowCredentials: [
      {
        type: "public-key",
        id: fromBase64Url(record.credentialId),
      },
    ],
    rpId,
    userVerification: "required",
    timeout: 60000,
    extensions: {
      prf: {
        eval: {
          first: fromBase64Url(record.prfSalt),
        },
      },
    },
  } as PublicKeyCredentialRequestOptions;

  const credential = await navigator.credentials.get({
    publicKey: options,
  });

  if (!(credential instanceof PublicKeyCredential)) {
    throw new Error("Không nhận được thông tin mở khóa nhanh.");
  }

  const outputs = credential.getClientExtensionResults() as PrfGetOutputs;
  const first = outputs.prf?.results?.first;

  if (!first || first.byteLength < 32) {
    throw new PrfUnsupportedError();
  }

  return new Uint8Array(first);
}

export async function registerQuickUnlock({
  password,
  kdfSalt,
  rpId,
}: {
  password: string;
  kdfSalt: string;
  rpId: string;
}): Promise<QuickUnlockRecord> {
  if (!isWebAuthnAvailable()) {
    throw new PrfUnsupportedError();
  }

  const saltBytes = fromBase64(kdfSalt);
  if (saltBytes.length !== 16) {
    throw new Error("Salt giải mã không hợp lệ.");
  }

  const prfSalt = randomBytes(32);

  const options = {
    challenge: randomBytes(32),
    rp: {
      name: "ToolNet Vault",
      id: rpId,
    },
    user: {
      id: randomBytes(32),
      name: "toolnet-vault",
      displayName: "ToolNet Vault",
    },
    pubKeyCredParams: [
      { type: "public-key", alg: -7 },
    ],
    authenticatorSelection: {
      authenticatorAttachment: "platform",
      residentKey: "preferred",
      userVerification: "required",
    },
    attestation: "none",
    timeout: 60000,
    extensions: {
      prf: {},
    },
  } as PublicKeyCredentialCreationOptions;

  const credential = await navigator.credentials.create({
    publicKey: options,
  });

  if (!(credential instanceof PublicKeyCredential)) {
    throw new Error("Không thể đăng ký mở khóa nhanh.");
  }

  const outputs = credential.getClientExtensionResults() as PrfCreateOutputs;
  if (!outputs.prf?.enabled) {
    throw new PrfUnsupportedError();
  }

  const credentialId = toBase64Url(
    new Uint8Array(credential.rawId),
  );

  const probe: QuickUnlockRecord = {
    version: 1,
    credentialId,
    prfSalt: toBase64Url(prfSalt),
    kdfSalt,
    iv: toBase64(new Uint8Array(12)),
    wrappedKey: toBase64(new Uint8Array(32)),
    createdAt: Date.now(),
  };

  const prfOutput = await authenticatePrf(probe, rpId);

  let rawKey: Uint8Array<ArrayBuffer> | undefined;

  try {
    rawKey = await deriveVaultKeyMaterial(
      password,
      saltBytes,
    );

    const wrapped = await wrapVaultKey({
      prfOutput,
      prfSalt,
      credentialId,
      kdfSalt,
      rawKey,
    });

    const record: QuickUnlockRecord = {
      version: 1,
      credentialId,
      prfSalt: toBase64Url(prfSalt),
      kdfSalt,
      iv: wrapped.iv,
      wrappedKey: wrapped.wrappedKey,
      createdAt: Date.now(),
    };

    validateQuickUnlockRecord(record);
    await writeQuickUnlockRecord(record);

    return record;
  } finally {
    prfOutput.fill(0);
    rawKey?.fill(0);
  }
}

export async function unlockWithQuickUnlock(
  record: QuickUnlockRecord,
  envelope: unknown,
  rpId: string,
): Promise<UnlockedVault> {
  validateEnvelope(envelope);

  const prfOutput = await authenticatePrf(record, rpId);

  let rawKey: Uint8Array<ArrayBuffer> | undefined;

  try {
    rawKey = await unwrapVaultKey(record, prfOutput);

    const crypto = requireSecureCrypto();

    const key = await crypto.subtle.importKey(
      "raw",
      rawKey,
      { name: "AES-GCM" },
      false,
      ["encrypt", "decrypt"],
    );

    return {
      key,
      salt: record.kdfSalt,
      data: await decryptVault(key, envelope),
    };
  } catch {
    throw new Error(
      "Mở khóa nhanh không thành công. Hãy dùng Master Password.",
    );
  } finally {
    prfOutput.fill(0);
    rawKey?.fill(0);
  }
}
