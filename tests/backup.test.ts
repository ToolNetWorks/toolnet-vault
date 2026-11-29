import test from "node:test";
import assert from "node:assert/strict";
import { createBackup, parseBackup, validateBackup, MAX_BACKUP_BYTES } from "../src/core/backup/format";
import { mergeBackupData } from "../src/core/backup/merge";
import { readBackupFile } from "../src/core/backup/download";
import { createVault, sealVault, unlockVault } from "../src/core/crypto/master-key";
import { rekeyVault } from "../src/core/crypto/rekey";
import { MAX_ITEMS, type VaultData } from "../src/core/vault/data";
import type { AuthenticatorAccount } from "../src/modules/authenticator/types";

const PASSWORD = "ToolNet-Old-Test-Password";
const NEW_PASSWORD = "ToolNet-New-Test-Password";
const account: AuthenticatorAccount = {
  id: "test-account-1", type: "totp", issuer: "ToolNet Test",
  account: "test@example.com", secret: "JBSWY3DPEHPK3PXP", algorithm: "SHA-1",
  digits: 6, period: 30, category: "Testing", favorite: true, createdAt: 1, updatedAt: 1,
};
const data: VaultData = { version: 1, items: [account] };

test("Encrypted backup round trip rejects wrong password and hides account data", async () => {
  const created = await createVault(PASSWORD);
  const envelope = await sealVault(created.session, data);
  const backup = createBackup(envelope);
  const serialized = JSON.stringify(backup);
  for (const plaintext of [PASSWORD, account.secret, account.account, account.issuer]) {
    assert.equal(serialized.includes(plaintext), false);
  }
  const parsed = parseBackup(serialized);
  await assert.rejects(unlockVault("incorrect-password", parsed.envelope));
  const restored = await unlockVault(PASSWORD, parsed.envelope);
  assert.deepEqual(restored.data, data);
});

test("Rejects invalid backup format and oversized UTF-8 content", () => {
  for (const value of ['{"version":2}', "invalid JSON", "null", "[]", "{}"])
    assert.throws(() => parseBackup(value));
  assert.throws(() => parseBackup("é".repeat(MAX_BACKUP_BYTES / 2 + 1)), /quá lớn/);
});

test("Rejects unexpected plaintext backup fields and invalid metadata", async () => {
  const created = await createVault(PASSWORD);
  const backup = createBackup(created.envelope);
  assert.throws(() => validateBackup({ ...backup, password: PASSWORD }));
  assert.throws(() => validateBackup({
    ...backup, envelope: { ...backup.envelope, secret: account.secret },
  }));
  for (const exportedAt of [-1, 0.5, NaN, Infinity, "123"]) {
    assert.throws(() => validateBackup({ ...backup, exportedAt }));
  }
  assert.throws(() => validateBackup({ ...backup, format: "other-backup" }));
});

test("Restores all accounts into an empty vault without mutating inputs", () => {
  const result = mergeBackupData({ version: 1, items: [] }, data);
  assert.equal(result.added, 1);
  assert.deepEqual(result.data, data);
  assert.notEqual(result.data.items, data.items);
});

test("Does not overwrite conflicting accounts", () => {
  const result = mergeBackupData(data, {
    version: 1, items: [{ ...account, secret: "MZXW6" }],
  });
  assert.equal(result.conflicts, 1);
  assert.equal(result.added, 0);
  assert.deepEqual(result.data, data);
});

test("Skips duplicates and merges new accounts", () => {
  const result = mergeBackupData(data, {
    version: 1,
    items: [account, { ...account, id: "new-account", issuer: "New Service" }],
  });
  assert.equal(result.duplicates, 1);
  assert.equal(result.added, 1);
  assert.equal(result.data.items.length, 2);
  assert.equal(data.items.length, 1);
});

test("Key rotation preserves data, uses a new salt/key, and preserves old backups", async () => {
  const old = await createVault(PASSWORD);
  const oldBackup = createBackup(await sealVault(old.session, data));
  const rotated = await rekeyVault(data, NEW_PASSWORD);
  assert.notEqual(old.envelope.kdf.salt, rotated.envelope.kdf.salt);
  assert.notEqual(old.session.key, rotated.session.key);
  await assert.rejects(unlockVault(PASSWORD, rotated.envelope));
  assert.deepEqual((await unlockVault(NEW_PASSWORD, rotated.envelope)).data, data);
  assert.deepEqual((await unlockVault(PASSWORD, oldBackup.envelope)).data, data);
  await assert.rejects(rekeyVault(data, "weak"));
});

test("Matches normalized identities and secrets while keeping existing metadata", () => {
  const result = mergeBackupData(data, {
    version: 1,
    items: [{
      ...account, id: "another-id", issuer: " toolnet test ", account: " TEST@EXAMPLE.COM ",
      secret: "jbsw y3dp ehpk 3pxp", favorite: false, category: "Incoming",
    }],
  });
  assert.equal(result.duplicates, 1);
  assert.deepEqual(result.data, data);
});

test("Reports OTP setting conflicts and ambiguous ID/identity collisions", () => {
  for (const changed of [{ algorithm: "SHA-256" as const }, { digits: 8 as const }, { period: 60 }]) {
    assert.equal(mergeBackupData(data, {
      version: 1, items: [{ ...account, ...changed }],
    }).conflicts, 1);
  }
  const current: VaultData = {
    version: 1,
    items: [account, { ...account, id: "second", issuer: "Other", secret: "MZXW6" }],
  };
  const result = mergeBackupData(current, {
    version: 1, items: [{ ...account, issuer: "Other" }],
  });
  assert.equal(result.conflicts, 1);
  assert.deepEqual(result.data, current);
});

test("Account limit failure does not partially mutate the current vault", () => {
  const current: VaultData = {
    version: 1,
    items: Array.from({ length: MAX_ITEMS - 1 }, (_, index) => ({
      ...account, id: `current-${index}`, issuer: `Service ${index}`,
    })),
  };
  const before = structuredClone(current);
  assert.throws(() => mergeBackupData(current, {
    version: 1,
    items: [
      { ...account, id: "new-1", issuer: "New 1" },
      { ...account, id: "new-2", issuer: "New 2" },
    ],
  }), /giới hạn/);
  assert.deepEqual(current, before);
});

test("Rejects invalid decrypted vault data before merging", () => {
  assert.throws(() => mergeBackupData(data, {
    version: 1, items: [account, account],
  }));
  assert.throws(() => mergeBackupData(data, {
    version: 1, items: [{ ...account, secret: "invalid!" }],
  }));
});

test("Rejects empty, oversized and malformed backup files before decryption", async () => {
  await assert.rejects(readBackupFile(new File([], "empty.vault")), /Kích thước/);
  await assert.rejects(readBackupFile(new File([" ".repeat(MAX_BACKUP_BYTES + 1)], "large.vault")), /Kích thước/);
  await assert.rejects(readBackupFile(new File(["not a backup"], "bad.vault")));
});
