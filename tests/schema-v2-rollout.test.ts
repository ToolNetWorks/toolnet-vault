import test from "node:test";
import assert from "node:assert/strict";

import {
  migrateVaultData,
  normalizeVaultData,
  downgradeToV1,
  resolveStoredData,
  canWriteSchemaV2,
} from "../src/core/vault/migrations/migrate";
import { validateVaultData } from "../src/core/vault/validation/validate";
import { generateTotp } from "../src/modules/authenticator/totp";
import {
  parseWriteProtocol,
  minimumWriteProtocol,
  isWriteProtocolAllowed,
} from "../src/core/sync/protocol";
import type { AuthenticatorAccount } from "../src/modules/authenticator/types";
import type { VaultDataV1 } from "../src/core/vault/schema/types";

const SECRETS = [
  "JBSWY3DPEHPK3PXP",
  "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ",
  "KRUGS4ZANFZSAYJA",
  "MFRGGZDFMZTWQ2LK",
];

const ACCOUNTS: AuthenticatorAccount[] = [
  {
    id: "rollout-1", type: "totp", issuer: "Dịch vụ ✓", account: "người@dùng.test",
    secret: SECRETS[0], algorithm: "SHA-1", digits: 6, period: 30,
    category: "Cá nhân", favorite: true, createdAt: 1000, updatedAt: 2000,
  },
  {
    id: "rollout-2", type: "totp", issuer: "Synthetic 256", account: "user256@synthetic.test",
    secret: SECRETS[1], algorithm: "SHA-256", digits: 8, period: 60,
    category: "Work", favorite: false, createdAt: 3000, updatedAt: 4000,
  },
  {
    id: "rollout-3", type: "totp", issuer: "Synthetic 512", account: "user512@synthetic.test",
    secret: SECRETS[2], algorithm: "SHA-512", digits: 6, period: 90,
    category: "Çalışma", favorite: true, createdAt: 5000, updatedAt: 6000,
  },
  {
    id: "rollout-4", type: "totp", issuer: "Synthetic period 45", account: "user45@synthetic.test",
    secret: SECRETS[3], algorithm: "SHA-1", digits: 8, period: 45,
    category: "Test 123", favorite: false, createdAt: 7000, updatedAt: 8000,
  },
];

const V1: VaultDataV1 = { version: 1, items: ACCOUNTS };

test("synthetic V1 with multiple algorithms, digits, periods and Unicode migrates losslessly", async () => {
  validateVaultData(V1);
  const migrated = migrateVaultData(V1);
  assert.equal(migrated.version, 2);
  assert.equal(migrated.items.length, ACCOUNTS.length);

  for (const [index, item] of migrated.items.entries()) {
    const original = ACCOUNTS[index];
    assert.equal(item.type, "totp");
    assert.equal(item.id, original.id);
    assert.equal(item.issuer, original.issuer);
    assert.equal(item.account, original.account);
    assert.equal(item.secret, original.secret);
    assert.equal(item.algorithm, original.algorithm);
    assert.equal(item.digits, original.digits);
    assert.equal(item.period, original.period);
    assert.equal(item.category, original.category);
    assert.equal(item.favorite, original.favorite);
    assert.equal(item.createdAt, original.createdAt);
    assert.equal(item.updatedAt, original.updatedAt);
  }
});

test("OTP output is identical before and after migration at the same timestamps", async () => {
  const migrated = migrateVaultData(V1);
  const timestamps = [1_800_000_000_000, 1_800_000_030_000, 1_800_000_090_000];
  for (const timestamp of timestamps) {
    for (const [index, item] of migrated.items.entries()) {
      assert.deepEqual(
        await generateTotp(item as AuthenticatorAccount, timestamp),
        await generateTotp(ACCOUNTS[index], timestamp),
        `${item.id} @ ${timestamp}`,
      );
    }
  }
});

test("migration is idempotent and can be downgraded exactly while stored V1", () => {
  const first = migrateVaultData(V1);
  const second = normalizeVaultData(first);
  assert.deepEqual(second, first);
  assert.deepEqual(downgradeToV1(first), V1);
  assert.deepEqual(resolveStoredData(first, 1), V1);
  assert.deepEqual(resolveStoredData(first, 2), first);
});

test("V1 write remains blocked for V2-only items and gated by the build flag", () => {
  const withV2Item = normalizeVaultData({
    version: 2,
    items: [
      ...ACCOUNTS,
      {
        id: "password-rollout", type: "password", title: "Synthetic", serviceName: "Synthetic",
        websiteUrl: "https://synthetic.test", username: "u", email: "", password: "p",
        notes: "", category: "", project: "", tags: [], favorite: false,
        createdAt: 1, updatedAt: 1,
      },
    ],
  } as never);
  assert.equal(downgradeToV1(withV2Item), null);
  assert.throws(() => resolveStoredData(withV2Item, 1), /schema V1/i);
  assert.equal(canWriteSchemaV2(withV2Item), false);
});

test("write protocol negotiation fails closed for old/invalid clients", () => {
  assert.equal(parseWriteProtocol(null), 1);
  assert.equal(parseWriteProtocol("2"), 2);
  assert.throws(() => parseWriteProtocol("bad"));
  assert.throws(() => parseWriteProtocol("3"));
  assert.equal(minimumWriteProtocol(undefined), 0);
  assert.equal(minimumWriteProtocol("2"), 2);
  assert.equal(minimumWriteProtocol("garbage"), 3);
  assert.equal(isWriteProtocolAllowed(1, 2), false);
  assert.equal(isWriteProtocolAllowed(2, 2), true);
  assert.equal(isWriteProtocolAllowed(1, 0), true);
});
