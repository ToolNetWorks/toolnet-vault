import test from "node:test";
import assert from "node:assert/strict";

import {
  validateVaultData,
  upsertAccount,
  removeAccount,
} from "../src/core/vault/data";

import type {
  AuthenticatorAccount,
} from "../src/modules/authenticator/types";

const account: AuthenticatorAccount = {
  id: "test-account-1",
  type: "totp",
  issuer: "Test Service",
  account: "test@example.com",
  secret: "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ",
  category: "Testing",
  algorithm: "SHA-1",
  digits: 6,
  period: 30,
  favorite: false,
  createdAt: 1,
  updatedAt: 1,
};

test("Adds an account", () => {
  const data = upsertAccount(
    { version: 1, items: [] },
    account,
  );

  assert.equal(data.items.length, 1);
  assert.deepEqual(data.items[0], account);

  validateVaultData(data);
});

test("Updates without duplicating accounts", () => {
  const data = upsertAccount(
    { version: 1, items: [account] },
    { ...account, favorite: true },
  );

  assert.equal(data.items.length, 1);
  assert.equal(data.items[0].favorite, true);
});

test("Removes an account", () => {
  const data = removeAccount(
    { version: 1, items: [account] },
    account.id,
  );

  assert.equal(data.items.length, 0);
});

test("Rejects duplicate account IDs", () => {
  assert.throws(() =>
    validateVaultData({
      version: 1,
      items: [account, account],
    }),
  );
});

test("Rejects invalid OTP settings", () => {
  assert.throws(() =>
    validateVaultData({
      version: 1,
      items: [{ ...account, digits: 4 }],
    }),
  );
});

test("Accepts V2 and rejects unsupported vault versions", () => {
  validateVaultData({ version: 2, items: [] });
  for (const version of [0, 3, 99, "2", undefined]) {
    assert.throws(() =>
      validateVaultData({
        version,
        items: [],
      }),
    );
  }
});
