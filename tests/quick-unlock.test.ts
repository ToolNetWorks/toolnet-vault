import assert from "node:assert/strict";
import test from "node:test";

import {
  deriveVaultKey,
  deriveVaultKeyMaterial,
} from "../src/core/crypto/key-derivation";

import {
  decryptVault,
  encryptVault,
} from "../src/core/crypto/encryption";

import {
  fromBase64,
  toBase64,
} from "../src/core/crypto/encoding";

import { randomBytes } from "../src/core/crypto/random";

import {
  fromBase64Url,
  matchesVaultSalt,
  toBase64Url,
  unwrapVaultKey,
  validateQuickUnlockRecord,
  wrapVaultKey,
  type QuickUnlockRecord,
} from "../src/core/webauthn/prf-crypto";

import {
  isWebAuthnAvailable,
} from "../src/core/webauthn/quick-unlock";

import {
  createVault,
} from "../src/core/crypto/master-key";

import {
  AUTO_LOCK_OPTIONS,
  parseAutoLockSeconds,
  parseLockOnAppSwitch,
} from "../src/core/settings/session-preferences";

test("base64url round trip preserves credential identifiers", () => {
  const bytes = randomBytes(32);
  const encoded = toBase64Url(bytes);
  assert.match(encoded, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(fromBase64Url(encoded), bytes);
});

test("quick unlock record validation rejects plaintext fields", () => {
  const record: QuickUnlockRecord = {
    version: 1,
    credentialId: toBase64Url(randomBytes(32)),
    prfSalt: toBase64Url(randomBytes(32)),
    kdfSalt: toBase64(randomBytes(16)),
    iv: toBase64(randomBytes(12)),
    wrappedKey: toBase64(randomBytes(48)),
    createdAt: 1,
  };

  validateQuickUnlockRecord(record);
  assert.throws(
    () => validateQuickUnlockRecord({
      ...record,
      masterPassword: "plaintext",
    }),
    /Invalid quick unlock record/,
  );
  assert.throws(
    () => validateQuickUnlockRecord({
      ...record,
      prfSalt: toBase64Url(randomBytes(16)),
    }),
    /Invalid quick unlock key data/,
  );
});

test("PRF wrapping protects the derived key and binds the record", async () => {
  const prfOutput = randomBytes(32);
  const prfSalt = randomBytes(32);
  const rawKey = randomBytes(32);
  const credentialId = toBase64Url(randomBytes(32));
  const kdfSalt = toBase64(randomBytes(16));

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
    createdAt: 1,
  };

  assert.deepEqual(
    await unwrapVaultKey(record, prfOutput),
    rawKey,
  );

  const wrongPrf = randomBytes(32);
  await assert.rejects(
    unwrapVaultKey(record, wrongPrf),
  );

  await assert.rejects(
    unwrapVaultKey(
      { ...record, credentialId: toBase64Url(randomBytes(32)) },
      prfOutput,
    ),
  );

  await assert.rejects(
    unwrapVaultKey(
      { ...record, kdfSalt: toBase64(randomBytes(16)) },
      prfOutput,
    ),
  );
});

test("derived key material matches the password-derived CryptoKey", async () => {
  const password = "Synthetic-Password-2026!";
  const salt = randomBytes(16);
  const data = { version: 1, items: [] };

  const material = await deriveVaultKeyMaterial(
    password,
    salt,
  );
  const crypto = globalThis.crypto;

  const key = await crypto.subtle.importKey(
    "raw",
    material,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
  material.fill(0);

  const envelope = await encryptVault(
    key,
    toBase64(salt),
    data,
  );

  const passwordKey = await deriveVaultKey(
    password,
    salt,
  );
  const decrypted = await decryptVault(
    passwordKey,
    envelope,
  );

  assert.deepEqual(decrypted, data);
  assert.equal(
    fromBase64(envelope.kdf.salt).length,
    16,
  );
});

test("stale quick unlock records are detected after salt rotation", async () => {
  const first = await createVault(
    "Synthetic-Password-2026!",
  );
  const second = await createVault(
    "Synthetic-Password-2026!",
  );

  const record: QuickUnlockRecord = {
    version: 1,
    credentialId: toBase64Url(randomBytes(32)),
    prfSalt: toBase64Url(randomBytes(32)),
    kdfSalt: first.envelope.kdf.salt,
    iv: toBase64(randomBytes(12)),
    wrappedKey: toBase64(randomBytes(48)),
    createdAt: 1,
  };

  assert.equal(
    matchesVaultSalt(record, first.envelope),
    true,
  );
  assert.equal(
    matchesVaultSalt(record, second.envelope),
    false,
  );
});

test("unsupported browser keeps master password fallback", () => {
  assert.equal(isWebAuthnAvailable(), false);
});

test("auto lock options only accept supported values", () => {
  assert.deepEqual([...AUTO_LOCK_OPTIONS], [
    0, 60, 300, 900, 1800, 3600,
  ]);

  for (const value of AUTO_LOCK_OPTIONS) {
    assert.equal(parseAutoLockSeconds(value), value);
    assert.equal(
      parseAutoLockSeconds(String(value)),
      value,
    );
  }

  assert.equal(parseAutoLockSeconds(-1), 300);
  assert.equal(parseAutoLockSeconds(120), 300);
  assert.equal(parseAutoLockSeconds("invalid"), 300);
  assert.equal(parseLockOnAppSwitch(null), true);
  assert.equal(parseLockOnAppSwitch("false"), false);
  assert.equal(parseLockOnAppSwitch(true), true);
});
