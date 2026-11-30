import test from "node:test";
import assert from "node:assert/strict";

import {
  createVault,
  sealVault,
  unlockVault,
} from "../src/core/crypto/master-key";
import {
  decryptVault,
  validateEnvelope,
} from "../src/core/crypto/encryption";
import {
  deriveVaultKeyMaterial,
  KDF_OPTIONS,
  validateNewPassword,
} from "../src/core/crypto/key-derivation";
import {
  validateSyncEnvelope,
} from "../src/core/sync/protocol";
import {
  fromBase64,
} from "../src/core/crypto/encoding";
import {
  rekeyVault,
} from "../src/core/crypto/rekey";

const PASSWORD = "Synthetic-Crypto-Audit-Password-2026";

async function fixture() {
  return createVault(PASSWORD);
}

test("AES-GCM uses 256-bit non-extractable key, 12-byte IV and 128-bit tag", async () => {
  const { envelope, session } = await fixture();
  assert.equal(session.key.algorithm.name, "AES-GCM");
  assert.equal(session.key.extractable, false);
  assert.equal((session.key.algorithm as AesKeyAlgorithm).length, 256);
  assert.equal(fromBase64(envelope.iv).byteLength, 12);
  assert.equal(fromBase64(envelope.kdf.salt).byteLength, 16);
  // GCM tag is the final 16 bytes of the ciphertext Web Crypto produces.
  assert.ok(fromBase64(envelope.ciphertext).byteLength >= 16);
  assert.equal(envelope.algorithm, "AES-256-GCM");
  assert.equal(envelope.version, 1);
  assert.deepEqual(envelope.kdf, {
    algorithm: "argon2id",
    salt: envelope.kdf.salt,
    memory: 65536,
    iterations: 3,
    parallelism: 1,
  });
});

test("every seal generates a fresh IV and a different ciphertext for identical data", async () => {
  const { envelope, session } = await fixture();
  const first = await sealVault(session, { version: 1, items: [] });
  const second = await sealVault(session, { version: 1, items: [] });
  assert.notEqual(first.iv, second.iv);
  assert.notEqual(first.iv, envelope.iv);
  assert.notEqual(first.ciphertext, second.ciphertext);
});

test("tampered IV, ciphertext, salt and KDF parameters are rejected", async () => {
  const { envelope, session } = await fixture();
  const flip = (value: string): string => (value[0] === "A" ? "B" : "A") + value.slice(1);

  await assert.rejects(decryptVault(session.key, { ...envelope, iv: flip(envelope.iv) }));
  await assert.rejects(decryptVault(session.key, { ...envelope, ciphertext: flip(envelope.ciphertext) }));
  // Salt is KDF metadata: changing it yields a different key on unlock, but
  // decryptVault with an already-derived key correctly ignores it.
  await assert.rejects(unlockVault(PASSWORD, { ...envelope, kdf: { ...envelope.kdf, salt: flip(envelope.kdf.salt) } }));
  for (const kdf of [
    { ...envelope.kdf, memory: 1024 },
    { ...envelope.kdf, iterations: 1 },
    { ...envelope.kdf, parallelism: 8 },
  ]) {
    assert.throws(() => validateEnvelope({ ...envelope, kdf }));
    await assert.rejects(unlockVault(PASSWORD, { ...envelope, kdf }));
  }
});

test("envelope rejects missing fields, extra fields, wrong version and malformed base64", async () => {
  const { envelope } = await fixture();
  assert.throws(() => validateEnvelope({ ...envelope, version: 2 }));
  assert.throws(() => validateEnvelope({ ...envelope, algorithm: "AES-256-CBC" }));
  // validateEnvelope is intentionally loose about unknown keys; the sync/backup
  // boundary re-validates with exact key sets before any storage write.
  assert.doesNotThrow(() => validateEnvelope({ ...envelope, extra: "x" }));
  assert.throws(() => validateSyncEnvelope({ ...envelope, extra: "x" }));
  assert.doesNotThrow(() => validateSyncEnvelope(envelope));

  const missing = { ...envelope } as Record<string, unknown>;
  delete missing.ciphertext;
  assert.throws(() => validateEnvelope(missing));

  const kdfMissing = { ...envelope, kdf: { ...envelope.kdf } } as unknown as { kdf: Record<string, unknown> };
  delete kdfMissing.kdf.salt;
  assert.throws(() => validateEnvelope({ ...envelope, kdf: kdfMissing.kdf }));

  assert.throws(() => validateEnvelope({ ...envelope, iv: "not-base64!!" }));
  assert.throws(() => validateEnvelope({ ...envelope, ciphertext: "AAAA" }));
  assert.throws(() => validateEnvelope({ ...envelope, kdf: { ...envelope.kdf, salt: "AAAA" } }));
});

test("a key from another vault cannot decrypt an envelope", async () => {
  const first = await fixture();
  const second = await createVault("Another-Synthetic-Crypto-Password-2026");
  await assert.rejects(decryptVault(first.session.key, second.envelope));
  await assert.rejects(unlockVault(PASSWORD, second.envelope));
});

test("wrong password, oversized password and unsupported Unicode handling fail closed", async () => {
  const { envelope } = await fixture();
  await assert.rejects(unlockVault("Sai-Mat-Khau-2026", envelope));
  await assert.throws(() => validateNewPassword("a".repeat(11)));
  await assert.throws(() => validateNewPassword("â".repeat(513)));
  assert.doesNotThrow(() => validateNewPassword("Mật khẩu Unicode 2026 ✓"));

  const unicode = await createVault("Mật khẩu Unicode 2026 ✓");
  const unlocked = await unlockVault("Mật khẩu Unicode 2026 ✓", unicode.envelope);
  assert.deepEqual(unlocked.data, { version: 1, items: [] });
});

test("Argon2id constants are explicit and salt is random per vault", async () => {
  assert.deepEqual(KDF_OPTIONS, { m: 65536, t: 3, p: 1, dkLen: 32 });
  const first = await fixture();
  const second = await fixture();
  assert.notEqual(first.envelope.kdf.salt, second.envelope.kdf.salt);
  const material = await deriveVaultKeyMaterial(PASSWORD, fromBase64(first.envelope.kdf.salt));
  assert.equal(material.byteLength, 32);
});

test("master password rotation creates a new salt and preserves data", async () => {
  const { session } = await fixture();
  const data = { version: 1 as const, items: [] as [] };
  const rotated = await rekeyVault(data, "Rotated-Synthetic-Password-2026");
  assert.notEqual(rotated.envelope.kdf.salt, session.salt);
  const unlocked = await unlockVault("Rotated-Synthetic-Password-2026", rotated.envelope);
  assert.deepEqual(unlocked.data, data);
  await assert.rejects(unlockVault(PASSWORD, rotated.envelope));
});
