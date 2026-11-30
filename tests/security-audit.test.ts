import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { validateVaultData, validateVaultItem } from "../src/core/vault/validation/validate";
import { assertRestorableItems, mergeBackupData } from "../src/core/backup/merge";
import { normalizeImportBatch } from "../src/modules/import-export/utils/import-normalization";
import type { RawImportItem } from "../src/modules/import-export/utils/import-normalization";
import type {
  ApiKeyItem,
  CustomItem,
  EnvironmentItem,
  PasswordItem,
  RecoveryCodesItem,
  SecureNoteItem,
  SshItem,
  VaultItem,
} from "../src/core/vault/schema/types";
import type { AuthenticatorAccount } from "../src/modules/authenticator/types";

const root = process.cwd();
const read = (path: string): string => readFileSync(`${root}/${path}`, "utf8");

const metadata = {
  id: "audit-1",
  title: "Synthetic audit item",
  category: "Audit",
  project: "Synthetic",
  tags: ["synthetic"],
  favorite: false,
  createdAt: 1000,
  updatedAt: 2000,
};

const totp: AuthenticatorAccount = {
  id: "totp-1",
  type: "totp",
  issuer: "Synthetic",
  account: "user@synthetic.test",
  secret: "JBSWY3DPEHPK3PXP",
  algorithm: "SHA-1",
  digits: 6,
  period: 30,
  category: "Audit",
  favorite: false,
  createdAt: 1000,
  updatedAt: 2000,
};

const password: PasswordItem = {
  ...metadata,
  id: "password-1",
  type: "password",
  serviceName: "Synthetic",
  websiteUrl: "https://synthetic.test",
  username: "user",
  email: "user@synthetic.test",
  password: "synthetic-secret",
  notes: "",
};

const apiKey: ApiKeyItem = {
  ...metadata,
  id: "api-key-1",
  type: "api_key",
  provider: "Synthetic",
  keyName: "Synthetic key",
  apiKey: "synthetic-api-key",
  environment: "production",
};

const ssh: SshItem = {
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
  provider: "Synthetic",
  region: "Synthetic",
  notes: "",
};

const environment: EnvironmentItem = {
  ...metadata,
  id: "environment-1",
  type: "environment",
  projectName: "Synthetic",
  environment: "staging",
  filename: ".env.staging",
  rawContent: "",
  notes: "",
};

const note: SecureNoteItem = {
  ...metadata,
  id: "note-1",
  type: "secure_note",
  content: "Synthetic note",
};

const recovery: RecoveryCodesItem = {
  ...metadata,
  id: "recovery-1",
  type: "recovery_codes",
  service: "Synthetic",
  account: "user@synthetic.test",
  codes: [{ code: "FAKE-CODE-1", used: false }],
  notes: "",
};

const custom: CustomItem = {
  ...metadata,
  id: "custom-1",
  type: "custom",
  fields: [],
  notes: "",
};

const ALL_ITEMS: VaultItem[] = [totp, password, apiKey, ssh, environment, note, recovery, custom];

test("all eight item types validate with a well-formed synthetic id", () => {
  for (const item of ALL_ITEMS) {
    assert.doesNotThrow(() => validateVaultItem(item), item.type);
  }
  assert.doesNotThrow(() => validateVaultData({ version: 2, items: ALL_ITEMS }));
});

test("legacy items without id stay readable, but restore rejects new id-less items", () => {
  const legacy = {
    type: "ssh",
    title: "Old SSH item",
    serverName: "old",
    host: "192.0.2.1",
    port: 22,
    username: "root",
    password: "",
    privateKey: "",
    publicKey: "",
    passphrase: "",
    provider: "",
    region: "",
    notes: "",
    category: "",
    project: "",
    tags: [],
    favorite: false,
    createdAt: 1,
    updatedAt: 2,
  };
  assert.doesNotThrow(() => validateVaultItem(legacy));
  assert.throws(() => assertRestorableItems([legacy as unknown as VaultItem]), /ID/);
  assert.throws(
    () => mergeBackupData({ version: 1, items: [] }, { version: 2, items: [legacy as unknown as VaultItem] }),
    /ID/,
  );
});

test("import staging always assigns a valid id and remaps source links", () => {
  const raw: RawImportItem[] = [
    { sourceRow: 1, sourceId: "src-totp", targetType: "totp", fields: { title: "A", issuer: "A", account: "u", secret: "JBSWY3DPEHPK3PXP", algorithm: "SHA-1", digits: 6, period: 30 } },
    { sourceRow: 2, sourceId: "src-password", targetType: "password", links: { totpId: "src-totp" }, fields: { title: "B", serviceName: "B", password: "p", websiteUrl: "https://b.test" } },
  ];
  const batch = normalizeImportBatch(raw, "test");
  assert.equal(batch.items.length, 2);
  for (const entry of batch.items) {
    assert.match(entry.item?.id ?? "", /^[0-9a-f]{32}$/);
    assert.equal(entry.validationErrors.length, 0);
  }
  assert.equal((batch.items[1].item as PasswordItem).totpId, batch.items[0].item?.id);
});

test("duplicate ids are rejected across different item types", () => {
  const collision = { ...apiKey, id: password.id };
  assert.throws(() =>
    validateVaultData({ version: 2, items: [password, collision] }),
  );
});

test("lock signal carries no vault data and is propagated by the controller", () => {
  const bus = read("src/core/security/vault-lock-bus.ts");
  assert.match(bus, /postMessage\("lock"\)/);
  assert.doesNotMatch(bus, /postMessage\([^)]*(?:secret|password|envelope|data)/i);
  const hook = read("src/core/vault/use-vault.ts");
  assert.match(hook, /broadcastVaultLock\(\)/);
  assert.match(hook, /subscribeVaultLock/);
});

test("master password inputs are cleared on failure paths", () => {
  const securitySettings = read("src/components/settings/security-settings.tsx");
  const quickUnlockCatch = securitySettings.slice(
    securitySettings.indexOf("await vault.registerQuickUnlock"),
    securitySettings.indexOf("async function disableQuickUnlock"),
  );
  assert.match(quickUnlockCatch, /setQuickPassword\(""\)/);

  const exportWorkspace = read("src/modules/import-export/components/export-workspace.tsx");
  const catchBlock = exportWorkspace.slice(exportWorkspace.indexOf("} catch (cause) {"));
  assert.match(catchBlock, /setPassword\(""\)/);
});

test("password change saves the new envelope before discarding the offline snapshot", () => {
  const hook = read("src/core/vault/use-vault.ts");
  const rotation = hook.slice(
    hook.indexOf("const rotated = await rekeyVault"),
    hook.indexOf("const migrateToV2"),
  );
  assert.ok(
    rotation.indexOf("storage.save(rotated.envelope") < rotation.indexOf("deleteOfflineSnapshot()"),
    "offline snapshot must not be deleted before a durable write",
  );
});

test("CSV export exposes an opt-in spreadsheet-safe mode", () => {
  const confirmation = read("src/modules/import-export/components/export-confirmation.tsx");
  assert.match(confirmation, /showSpreadsheetSafe/);
  const workspace = read("src/modules/import-export/components/export-workspace.tsx");
  assert.match(workspace, /spreadsheetSafe/);
  assert.match(workspace, /buildPasswordCsv\(passwords, \{ spreadsheetSafe \}\)/);
});
