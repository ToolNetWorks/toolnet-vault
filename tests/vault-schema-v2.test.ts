import test from "node:test";
import assert from "node:assert/strict";

import {
  createVault,
  sealVault,
  unlockVault,
} from "../src/core/crypto/master-key";

import {
  migrateVaultData,
  normalizeVaultData,
  downgradeToV1,
  resolveStoredData,
} from "../src/core/vault/migrations/migrate";

import {
  validateVaultData,
  validateVaultItem,
} from "../src/core/vault/validation/validate";

import {
  generateTotp,
} from "../src/modules/authenticator/totp";

import {
  MAX_SECRET_BYTES,
} from "../src/core/vault/schema/limits";

import type {
  AuthenticatorAccount,
} from "../src/modules/authenticator/types";

import type {
  ApiKeyItem,
  CustomItem,
  EnvironmentItem,
  PasswordItem,
  RecoveryCodesItem,
  SecureNoteItem,
  SshItem,
  VaultDataV2,
  VaultItem,
} from "../src/core/vault/schema/types";

const PASSWORD = "Synthetic-Vault-Password-2026";

const account: AuthenticatorAccount = {
  id: "totp-1",
  type: "totp",
  issuer: "Synthetic Service",
  account: "user@synthetic.test",
  secret: "JBSWY3DPEHPK3PXP",
  category: "Testing",
  algorithm: "SHA-1",
  digits: 6,
  period: 30,
  favorite: true,
  createdAt: 100,
  updatedAt: 200,
};

const metadata = {
  id: "item-1",
  title: "Synthetic item",
  category: "Testing",
  project: "Synthetic project",
  tags: ["fake"],
  favorite: false,
  createdAt: 1000,
  updatedAt: 2000,
};

const passwordItem: PasswordItem = {
  ...metadata,
  id: "password-1",
  type: "password",
  serviceName: "Synthetic Service",
  websiteUrl: "https://example.test",
  username: "synthetic-user",
  email: "user@example.test",
  password: "synthetic-password",
  notes: "Synthetic notes",
  totpId: account.id,
};

const apiKeyItem: ApiKeyItem = {
  ...metadata,
  id: "api-key-1",
  type: "api_key",
  provider: "Synthetic Provider",
  keyName: "Synthetic key",
  apiKey: "synthetic-api-key",
  accessToken: "synthetic-access-token",
  endpoint: "https://api.example.test",
  environment: "production",
  expirationDate: "2030-01-01",
  notes: "",
};

const sshItem: SshItem = {
  ...metadata,
  id: "ssh-1",
  type: "ssh",
  serverName: "Synthetic server",
  host: "192.0.2.10",
  port: 22,
  username: "deploy",
  password: "synthetic-password",
  privateKey: "FAKE PRIVATE KEY",
  publicKey: "FAKE PUBLIC KEY",
  passphrase: "synthetic-passphrase",
  provider: "Synthetic provider",
  region: "Synthetic region",
  notes: "",
};

const environmentItem: EnvironmentItem = {
  ...metadata,
  id: "environment-1",
  type: "environment",
  projectName: "Synthetic project",
  environment: "staging",
  filename: ".env.staging",
  variables: [
    { key: "FAKE_TOKEN", value: "synthetic-value" },
  ],
  rawContent: "",
  notes: "",
};

const secureNoteItem: SecureNoteItem = {
  ...metadata,
  id: "note-1",
  type: "secure_note",
  content: "Synthetic secure note",
};

const recoveryCodesItem: RecoveryCodesItem = {
  ...metadata,
  id: "recovery-1",
  type: "recovery_codes",
  service: "Synthetic Service",
  account: "user@synthetic.test",
  codes: [{ code: "FAKE-CODE-1", used: false }],
  notes: "",
};

const customItem: CustomItem = {
  ...metadata,
  id: "custom-1",
  type: "custom",
  fields: [
    {
      key: "pin",
      type: "secret",
      value: "synthetic-pin",
      revealed: false,
    },
  ],
  notes: "",
};

const allItems: VaultItem[] = [
  account,
  passwordItem,
  apiKeyItem,
  sshItem,
  environmentItem,
  secureNoteItem,
  recoveryCodesItem,
  customItem,
];

function v1Data() {
  return { version: 1 as const, items: [account] };
}

function v2Data(): VaultDataV2 {
  return { version: 2, items: [...allItems] };
}

test("Decrypts a real V1 envelope before migrating", async () => {
  const created = await createVault(PASSWORD);
  const original = v1Data();
  const envelope = await sealVault(
    created.session,
    original,
  );
  const unlocked = await unlockVault(
    PASSWORD,
    envelope,
  );

  assert.deepEqual(unlocked.data, original);

  const migrated = migrateVaultData(unlocked.data);
  assert.equal(migrated.version, 2);
  assert.deepEqual(migrated.items, [account]);
});

test("Migration is deterministic and idempotent", () => {
  const first = migrateVaultData(v1Data());
  const second = migrateVaultData(first);
  const third = migrateVaultData(second);

  assert.deepEqual(first, second);
  assert.deepEqual(second, third);
  assert.equal(second.version, 2);
});

test("TOTP output and authenticator metadata survive migration", async () => {
  const migrated = migrateVaultData(v1Data());
  const item = migrated.items[0];

  assert.equal(item.type, "totp");
  assert.deepEqual(item, account);
  assert.equal(item.id, account.id);
  assert.equal(item.secret, account.secret);
  assert.equal(item.issuer, account.issuer);
  assert.equal(item.account, account.account);
  assert.equal(item.algorithm, account.algorithm);
  assert.equal(item.digits, account.digits);
  assert.equal(item.period, account.period);
  assert.equal(item.category, account.category);
  assert.equal(item.favorite, account.favorite);
  assert.equal(item.createdAt, account.createdAt);
  assert.equal(item.updatedAt, account.updatedAt);

  const timestamp = 1_800_000_000_000;
  assert.deepEqual(
    await generateTotp(item, timestamp),
    await generateTotp(account, timestamp),
  );
});

test("V1 downgrade is exact and refuses to drop new item types", () => {
  const migrated = migrateVaultData(v1Data());
  assert.deepEqual(downgradeToV1(migrated), v1Data());

  for (const item of allItems.slice(1)) {
    assert.equal(
      downgradeToV1({ version: 2, items: [item] }),
      null,
    );
    assert.throws(() =>
      resolveStoredData(
        { version: 2, items: [item] },
        1,
      ),
    );
  }
});

test("Validation accepts every supported item type", () => {
  const data = v2Data();
  validateVaultData(data);
  for (const item of data.items) {
    validateVaultItem(item);
  }
  assert.equal(data.items.length, 8);
});

test("Validation rejects duplicate IDs, unknown types and versions", () => {
  assert.throws(
    () =>
      validateVaultData({
        version: 2,
        items: [passwordItem, passwordItem],
      }),
    /Duplicate item ID/,
  );

  assert.throws(
    () =>
      validateVaultItem({
        ...passwordItem,
        type: "unknown",
      }),
    /không được hỗ trợ/,
  );

  for (const version of [0, 1.5, 3, "2"]) {
    assert.throws(() =>
      validateVaultData({
        version,
        items: [],
      }),
    );
  }
});

test("Validation rejects oversized secrets without truncating", () => {
  const oversized = {
    ...passwordItem,
    password: "x".repeat(MAX_SECRET_BYTES + 1),
  };
  assert.throws(() => validateVaultItem(oversized));
  assert.equal(oversized.password.length, MAX_SECRET_BYTES + 1);

  const multibyte = {
    ...secureNoteItem,
    content: "é".repeat(64 * 1024 + 1),
  };
  assert.throws(() => validateVaultItem(multibyte));
});

test("Encrypted V2 envelope contains no plaintext secret", async () => {
  const created = await createVault(PASSWORD);
  const data = v2Data();
  const envelope = await sealVault(
    created.session,
    data,
  );
  const serialized = JSON.stringify(envelope);

  for (const secret of [
    PASSWORD,
    account.secret,
    passwordItem.password,
    apiKeyItem.apiKey,
    apiKeyItem.accessToken!,
    sshItem.privateKey,
    sshItem.passphrase,
    environmentItem.variables![0].value,
    secureNoteItem.content,
    recoveryCodesItem.codes[0].code,
    customItem.fields[0].value,
  ]) {
    assert.equal(serialized.includes(secret), false);
  }

  const decrypted = normalizeVaultData(
    (await unlockVault(PASSWORD, envelope)).data,
  );
  assert.deepEqual(decrypted, data);
});
