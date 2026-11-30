import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  createItem,
  deleteItem,
  toggleFavorite,
  updateItem,
} from "../src/core/vault/operations/operations";

import {
  createVaultController,
} from "../src/core/vault/controller";

import {
  createVault,
  sealVault,
  unlockVault,
} from "../src/core/crypto/master-key";

import {
  rekeyVault,
} from "../src/core/crypto/rekey";

import {
  migrateVaultData,
  downgradeToV1,
} from "../src/core/vault/migrations/migrate";

import {
  normalizeVaultData,
} from "../src/core/vault/data";

import {
  mergeBackupData,
} from "../src/core/backup/merge";

import {
  validateVaultItem,
  validateVaultData,
} from "../src/core/vault/validation/validate";

import {
  filterPasswords,
  sortPasswords,
  passwordCategories,
  passwordProjects,
  DEFAULT_PASSWORD_FILTERS,
} from "../src/modules/passwords/utils/password-search";

import {
  safeWebUrl,
  toNewPasswordInput,
  serviceMonogram,
  MASKED_PASSWORD,
} from "../src/modules/passwords/utils/password-display";

import {
  parseWriteProtocol,
  minimumWriteProtocol,
  isWriteProtocolAllowed,
  WRITE_PROTOCOL_HEADER,
} from "../src/core/sync/protocol";

import type {
  AuthenticatorAccount,
} from "../src/modules/authenticator/types";

import type {
  PasswordItem,
  VaultDataV2,
} from "../src/core/vault/schema/types";

const PASSWORD = "Synthetic-Password-Vault-2026";

const account: AuthenticatorAccount = {
  id: "totp-linked",
  type: "totp",
  issuer: "GitHub",
  account: "synthetic@example.invalid",
  secret: "JBSWY3DPEHPK3PXP",
  category: "Development",
  algorithm: "SHA-1",
  digits: 6,
  period: 30,
  favorite: false,
  createdAt: 10,
  updatedAt: 20,
};

const input = {
  type: "password" as const,
  title: "GitHub ToolNet",
  serviceName: "GitHub",
  websiteUrl: "https://github.example.invalid",
  username: "synthetic-user",
  email: "synthetic@example.invalid",
  password: " Synthesized·Påsswörd!  ",
  category: "Development",
  project: "ToolNet",
  tags: ["work", "dev"],
  notes: "Synthetic note",
  totpId: account.id,
  favorite: false,
};

function v2(items: PasswordItem[] = []): VaultDataV2 {
  return { version: 2, items };
}

async function withPassword(): Promise<{
  data: VaultDataV2;
  item: PasswordItem;
}> {
  const created = await createVault(PASSWORD);
  const withTotp: VaultDataV2 = {
    version: 2,
    items: [account],
  };
  const data = createItem(withTotp, input);
  assert.equal(
    normalizeVaultData(
      (
        await unlockVault(
          PASSWORD,
          await sealVault(created.session, data),
        )
      ).data,
    ).version,
    2,
  );
  return {
    data,
    item: data.items.find(
      (entry) => entry.type === "password",
    ) as PasswordItem,
  };
}

test("Creates a password item in a mixed-type vault", async () => {
  const { data, item } = await withPassword();

  assert.equal(data.items.length, 2);
  assert.equal(data.items[0].type, "totp");
  assert.deepEqual(data.items[0], account);
  assert.equal(item.type, "password");
  assert.equal(item.password, input.password);
  validateVaultData(data);
});

test("Edits a password item without trimming or normalizing the secret", async () => {
  const { data, item } = await withPassword();

  const next = updateItem(
    data,
    item.id,
    { password: "  Ünicode·_secret  123!  " },
    item.updatedAt + 1,
  );

  const edited = next.items.find(
    (entry) => entry.id === item.id,
  ) as PasswordItem;

  assert.equal(
    edited.password,
    "  Ünicode·_secret  123!  ",
  );
  assert.equal(edited.title, item.title);
  assert.equal(edited.createdAt, item.createdAt);
  assert.equal(edited.updatedAt, item.updatedAt + 1);
});

test("Deletes only the selected password item", async () => {
  const { data, item } = await withPassword();
  const next = deleteItem(data, item.id);

  assert.equal(next.items.length, 1);
  assert.deepEqual(next.items[0], account);
});

test("Duplicates with a new ID while keeping the secret", async () => {
  const { item } = await withPassword();
  const controller = createVaultController({
    read: () => v2([item]),
    write: async () => true,
    canUse: () => true,
    isBusy: () => false,
    migrateToV2: async () => true,
  });

  const created = await controller.createItem({
    ...toNewPasswordInput(item),
    title: `${item.title} (bản sao)`,
  });

  assert.ok(created);
  assert.notEqual(created.id, item.id);
  assert.equal(
    (created as PasswordItem).password,
    item.password,
  );
});

test("Toggle favorite does not expose the password", async () => {
  const { data, item } = await withPassword();
  const next = toggleFavorite(
    data,
    item.id,
    item.updatedAt + 2,
  );

  const favorite = next.items.find(
    (entry) => entry.id === item.id,
  ) as PasswordItem;

  assert.equal(favorite.favorite, true);
  assert.equal(favorite.password, item.password);
});

test("Validates password fields and rejects oversized values", async () => {
  const { item } = await withPassword();

  assert.throws(() =>
    validateVaultItem({
      ...item,
      password: "x".repeat(4097),
    }),
  );

  assert.throws(() =>
    validateVaultItem({
      ...item,
      websiteUrl: "javascript:alert(1)",
    }),
  );

  assert.doesNotThrow(() =>
    validateVaultItem({
      ...item,
      password: "🔐 " + "é".repeat(100),
    }),
  );
});

test("Search and filters never use the password value", async () => {
  const { item } = await withPassword();
  const second: PasswordItem = {
    ...item,
    id: "password-2",
    title: "Another service",
    serviceName: "Another service",
    username: "other",
    email: "",
    websiteUrl: "",
    category: "Cá nhân",
    project: "Other",
    tags: [],
    totpId: undefined,
    favorite: true,
    password: "shared-secret-value",
    createdAt: item.createdAt - 100,
    updatedAt: item.updatedAt - 100,
  };
  const items = [item, second];

  assert.equal(
    filterPasswords(items, {
      ...DEFAULT_PASSWORD_FILTERS,
      query: "toolnet",
    }).length,
    1,
  );

  assert.equal(
    filterPasswords(items, {
      ...DEFAULT_PASSWORD_FILTERS,
      query: "shared-secret-value",
    }).length,
    0,
  );

  assert.equal(
    filterPasswords(items, {
      ...DEFAULT_PASSWORD_FILTERS,
      favoriteOnly: true,
    })[0].id,
    second.id,
  );

  assert.equal(
    filterPasswords(items, {
      ...DEFAULT_PASSWORD_FILTERS,
      totp: "linked",
    }).length,
    1,
  );

  assert.equal(
    filterPasswords(items, {
      ...DEFAULT_PASSWORD_FILTERS,
      totp: "unlinked",
    }).length,
    1,
  );

  assert.equal(
    filterPasswords(items, {
      ...DEFAULT_PASSWORD_FILTERS,
      category: "Development",
      project: "ToolNet",
    }).length,
    1,
  );

  assert.equal(
    sortPasswords(items, "created-desc")[0].id,
    item.id,
  );
  assert.equal(
    sortPasswords(items, "updated-asc")[0].id,
    second.id,
  );
  assert.deepEqual(passwordCategories(items), [
    "Cá nhân",
    "Development",
  ]);
  assert.deepEqual(passwordProjects(items), [
    "Other",
    "ToolNet",
  ]);
});

test("TOTP linkage stores only the ID and survives missing targets", async () => {
  const { item } = await withPassword();

  assert.equal(item.totpId, account.id);
  assert.equal(
    JSON.stringify(item).includes(account.secret),
    false,
  );

  const detached = { ...item, totpId: "missing" };
  validateVaultItem(detached);

  assert.equal(
    JSON.stringify(detached).includes(account.secret),
    false,
  );
});

test("URL safety rejects unsafe schemes and credentials", () => {
  assert.equal(
    safeWebUrl("https://example.invalid/path"),
    "https://example.invalid/path",
  );

  for (const unsafe of [
    "javascript:alert(1)",
    "data:text/html,x",
    "file:///etc/passwd",
    "https://user:pass@example.invalid",
    "not a url",
  ]) {
    assert.equal(safeWebUrl(unsafe), null);
  }
});

test("Service icons stay local and never embed the secret", async () => {
  const { item } = await withPassword();

  assert.equal(serviceMonogram(item), "GH");
  assert.equal(serviceMonogram({ ...item, serviceName: "Turso" }), "T");
  assert.equal(
    serviceMonogram({ ...item, serviceName: "Website tùy chỉnh" }),
    "WE",
  );
  assert.notEqual(MASKED_PASSWORD, item.password);
  assert.equal(
    MASKED_PASSWORD.includes(item.password),
    false,
  );
});

test("Legacy client write protocol is rejected when required", () => {
  assert.equal(parseWriteProtocol(null), 1);
  assert.equal(parseWriteProtocol("2"), 2);

  for (const invalid of ["", "abc", "0", "5", "2.5", " 2 "]) {
    assert.throws(() => parseWriteProtocol(invalid));
  }

  assert.equal(minimumWriteProtocol(undefined), 0);
  assert.equal(minimumWriteProtocol("2"), 2);
  assert.equal(minimumWriteProtocol("invalid"), 5);

  assert.equal(
    isWriteProtocolAllowed(parseWriteProtocol(null), 2),
    false,
  );
  assert.equal(
    isWriteProtocolAllowed(parseWriteProtocol("2"), 2),
    true,
  );
  assert.equal(
    WRITE_PROTOCOL_HEADER,
    "x-toolnet-vault-write-protocol",
  );
});

test("V1 migration then password creation never downgrades", async () => {
  const created = await createVault(PASSWORD);
  const migrated = migrateVaultData(created.session.data);
  const data = createItem(migrated, input);
  const stored = await sealVault(created.session, data);
  const restored = normalizeVaultData(
    (await unlockVault(PASSWORD, stored)).data,
  );

  assert.equal(restored.items.length, 1);
  assert.equal(downgradeToV1(restored), null);
});

test("Backup merge and master rotation preserve password items", async () => {
  const { data, item } = await withPassword();
  const incoming: VaultDataV2 = {
    version: 2,
    items: [
      item,
      { ...item, id: "other", password: "different" },
      {
        ...item,
        id: "fresh",
        title: "Fresh",
        serviceName: "Fresh Service",
        username: "fresh-user",
        password: "fresh",
      },
    ],
  };

  const merged = mergeBackupData(data, incoming);

  assert.equal(merged.added, 1);
  assert.equal(merged.duplicates, 1);
  assert.equal(merged.conflicts, 1);
  assert.equal(merged.data.version, 2);

  const rotated = await rekeyVault(merged.data, "Synthetic-New-Password-2026");
  const restored = normalizeVaultData(
    (await unlockVault("Synthetic-New-Password-2026", rotated.envelope)).data,
  );

  assert.equal(restored.items.length, 3);
  assert.equal(
    (restored.items.find(
      (entry) => entry.id === item.id,
    ) as PasswordItem).password,
    item.password,
  );
});

test("Encrypted password payload contains no plaintext secret", async () => {
  const created = await createVault(PASSWORD);
  const { data } = await withPassword();
  const envelope = await sealVault(created.session, data);
  const serialized = JSON.stringify(envelope);

  for (const secret of [
    PASSWORD,
    input.password,
    input.username,
    account.secret,
  ]) {
    assert.equal(serialized.includes(secret), false);
  }
});

test("Detail and offline engines keep secrets hidden and TOTP-only", () => {
  const detail = readFileSync(
    "src/modules/passwords/components/password-detail.tsx",
    "utf8",
  );
  const offline = readFileSync(
    "src/pwa/offline.ts",
    "utf8",
  );

  const secret = readFileSync("src/components/vault/secret-field.tsx", "utf8");
  const lifecycle = readFileSync("src/components/vault/private-item-ui.tsx", "utf8");
  assert.ok(detail.includes("SecretField"));
  assert.ok(secret.includes("SECRET_MASK"));
  assert.ok(secret.includes("useCloseOnBackground"));
  assert.ok(lifecycle.includes("visibilitychange"));
  assert.ok(lifecycle.includes("pagehide"));
  assert.ok(detail.includes("canUse()"));
  assert.ok(offline.includes("getTotpItems"));
  assert.doesNotMatch(
    offline,
    /passwordItem|item\.password/,
  );
});
