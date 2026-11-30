import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  createVault,
  sealVault,
  unlockVault,
} from "../src/core/crypto/master-key";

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
  migrateVaultData,
  downgradeToV1,
} from "../src/core/vault/migrations/migrate";

import {
  normalizeVaultData,
} from "../src/core/vault/data";

import {
  rekeyVault,
} from "../src/core/crypto/rekey";

import {
  mergeBackupData,
} from "../src/core/backup/merge";

import {
  validateVaultItem,
} from "../src/core/vault/validation/validate";

import {
  filterApiKeys,
  sortApiKeys,
  apiKeyProviders,
  apiKeyProjects,
  DEFAULT_API_KEY_FILTERS,
} from "../src/modules/api-keys/utils/api-key-search";

import {
  expirationStatus,
  isExpiringSoon,
  expirationLabel,
} from "../src/modules/api-keys/utils/api-key-expiration";

import {
  authorizationHeader,
  environmentVariable,
  connectionJson,
  escapeEnvValue,
  sanitizeEnvName,
} from "../src/modules/api-keys/utils/api-key-copy";

import {
  providerMark,
  providerSuggestion,
  findProvider,
  PROVIDER_PRESETS,
} from "../src/modules/api-keys/utils/providers";

import {
  toNewApiKeyInput,
  type ApiKeyItemInput,
} from "../src/modules/api-keys/utils/api-key-display";

import {
  WRITE_PROTOCOL_HEADER,
} from "../src/core/sync/protocol";

import type {
  AuthenticatorAccount,
} from "../src/modules/authenticator/types";

import type {
  ApiKeyItem,
  PasswordItem,
  VaultDataV2,
} from "../src/core/vault/schema/types";

const PASSWORD = "Synthetic-Api-Key-Password-2026";
const NEW_PASSWORD = "Synthetic-Api-Key-Password-New";
const createdPromise = createVault(PASSWORD);

const account: AuthenticatorAccount = {
  id: "totp-keep",
  type: "totp",
  issuer: "Example",
  account: "user@example.invalid",
  secret: "JBSWY3DPEHPK3PXP",
  category: "Development",
  algorithm: "SHA-1",
  digits: 6,
  period: 30,
  favorite: false,
  createdAt: 1,
  updatedAt: 2,
};

const passwordItem: PasswordItem = {
  id: "password-keep",
  type: "password",
  title: "Example password",
  serviceName: "Example",
  websiteUrl: "https://example.invalid",
  username: "user",
  email: "user@example.invalid",
  password: "keep-this-password",
  category: "Development",
  project: "ToolNet Vault",
  tags: [],
  notes: "",
  favorite: false,
  createdAt: 3,
  updatedAt: 4,
};

const input = {
  type: "api_key" as const,
  title: "ToolNet API production",
  provider: "ToolNet API",
  keyName: "production-key",
  apiKey: "  tnk_live_Ünicode·key!  ",
  accessToken: "line-1\nline-2",
  refreshToken: "refresh·token",
  clientId: "client-1",
  clientSecret: "secret with spaces  ",
  organizationId: "org-1",
  accountId: "acc-1",
  baseUrl: "https://api.example.invalid/v1",
  endpoint: "https://api.example.invalid/v1/models",
  environment: "production" as const,
  authorizationType: "bearer" as const,
  scopes: "read write",
  issuedAt: "2026-01-01",
  expirationDate: "2030-01-01",
  notes: "Synthetic note",
  category: "Development",
  project: "ToolNet API",
  tags: ["toolnet", "api"],
  favorite: false,
  manuallyManaged: true,
};

function base(): VaultDataV2 {
  return { version: 2, items: [account, passwordItem] };
}

function withApiKey(
  overrides: Partial<ApiKeyItemInput> = {},
): { data: VaultDataV2; item: ApiKeyItem } {
  const data = createItem(base(), {
    ...input,
    ...overrides,
  });

  return {
    data,
    item: data.items.find(
      (entry) => entry.type === "api_key",
    ) as ApiKeyItem,
  };
}

test("Creates an API key without losing authenticator or password data", () => {
  const { data, item } = withApiKey();

  assert.equal(data.items.length, 3);
  assert.deepEqual(data.items[0], account);
  assert.deepEqual(data.items[1], passwordItem);
  assert.equal(item.type, "api_key");
  assert.equal(item.apiKey, input.apiKey);
  validateVaultItem(item);
});

test("Edits while preserving multiline, Unicode and surrounding spaces", () => {
  const { data, item } = withApiKey();
  const secret =
    "  🔐 first\nsecond\t\"quoted\"  ";

  const next = updateItem(
    data,
    item.id,
    {
      apiKey: secret,
      accessToken:
        "eyJhbGciOiJSUzI1NiJ9." + "x".repeat(2000),
    },
    item.updatedAt + 1,
  );

  const edited = next.items.find(
    (entry) => entry.id === item.id,
  ) as ApiKeyItem;

  assert.equal(edited.apiKey, secret);
  assert.equal(
    edited.accessToken?.length,
    "eyJhbGciOiJSUzI1NiJ9.".length + 2000,
  );
  assert.equal(edited.title, item.title);
  assert.equal(edited.createdAt, item.createdAt);
});

test("Deletes only the selected API key", () => {
  const { data, item } = withApiKey();
  const next = deleteItem(data, item.id);

  assert.equal(next.items.length, 2);
  assert.deepEqual(next.items[0], account);
  assert.deepEqual(next.items[1], passwordItem);
});

test("Duplicates with a new ID and identical credentials", async () => {
  const { item } = withApiKey();
  const controller = createVaultController({
    read: () => ({ version: 2, items: [item] }),
    write: async () => true,
    canUse: () => true,
    isBusy: () => false,
    migrateToV2: async () => true,
  });

  const createdItem = await controller.createItem({
    ...toNewApiKeyInput(item),
    title: `${item.title} (bản sao)`,
  });

  assert.ok(createdItem);
  assert.notEqual(createdItem.id, item.id);
  assert.equal(
    (createdItem as ApiKeyItem).apiKey,
    item.apiKey,
  );
});

test("Favorite toggle preserves credentials", () => {
  const { data, item } = withApiKey();
  const next = toggleFavorite(
    data,
    item.id,
    item.updatedAt + 2,
  );
  const favorite = next.items.find(
    (entry) => entry.id === item.id,
  ) as ApiKeyItem;

  assert.equal(favorite.favorite, true);
  assert.equal(favorite.apiKey, item.apiKey);
  assert.equal(favorite.clientSecret, item.clientSecret);
});

test("Custom provider and multiple keys per provider are allowed", () => {
  const custom = withApiKey({
    provider: "My Private API",
  });
  const other = createItem(custom.data, {
    ...input,
    title: "Staging key",
    project: "Other project",
    environment: "staging",
  });

  assert.equal(other.items.length, 4);
  assert.deepEqual(
    findProvider("My Private API"),
    undefined,
  );
  assert.equal(providerMark("My Private API"), "MY");
  assert.equal(
    providerSuggestion("My Private API").envVar,
    "API_KEY",
  );
  assert.equal(PROVIDER_PRESETS.length >= 38, true);
});

test("Filters, search and sorting never touch credential values", () => {
  const { data, item } = withApiKey();
  const second = createItem(data, {
    ...input,
    title: "Older expiring key",
    provider: "OpenAI",
    project: "ToolNet Service Bot",
    environment: "testing",
    tags: ["openai"],
    expirationDate: "2026-12-15",
    apiKey: "openai-secret-value",
  });

  const items = second.items.filter(
    (entry): entry is ApiKeyItem =>
      entry.type === "api_key",
  );

  const now = Date.now();

  assert.equal(
    filterApiKeys(items, {
      ...DEFAULT_API_KEY_FILTERS,
      query: "toolnet api",
    }, now).length,
    1,
  );
  assert.equal(
    filterApiKeys(items, {
      ...DEFAULT_API_KEY_FILTERS,
      query: "openai-secret-value",
    }, now).length,
    0,
  );
  assert.equal(
    filterApiKeys(items, {
      ...DEFAULT_API_KEY_FILTERS,
      environment: "testing",
    }, now).length,
    1,
  );
  assert.equal(
    filterApiKeys(items, {
      ...DEFAULT_API_KEY_FILTERS,
      provider: "ToolNet API",
    }, now).length,
    1,
  );
  assert.equal(
    filterApiKeys(items, {
      ...DEFAULT_API_KEY_FILTERS,
      project: "ToolNet Service Bot",
    }, now).length,
    1,
  );
  assert.equal(
    filterApiKeys(items, {
      ...DEFAULT_API_KEY_FILTERS,
      favoriteOnly: true,
    }, now).length,
    0,
  );
  assert.equal(
    sortApiKeys(items, "expiration-asc")[0].id,
    second.items[3].id,
  );
  assert.deepEqual(apiKeyProviders(items), [
    "OpenAI",
    "ToolNet API",
  ]);
  assert.deepEqual(apiKeyProjects(items), [
    "ToolNet API",
    "ToolNet Service Bot",
  ]);
  assert.equal(item.apiKey.length > 0, true);
});

test("Expiration tracking uses client-side thresholds only", () => {
  const now = Date.parse("2026-06-01T00:00:00Z");
  const at = (milliseconds: number) =>
    new Date(now + milliseconds).toISOString();

  assert.equal(expirationStatus(undefined, now), "none");
  assert.equal(expirationStatus("invalid", now), "none");
  assert.equal(expirationStatus(at(-1000), now), "expired");
  assert.equal(expirationStatus(at(60 * 60 * 1000), now), "expiring-24h");
  assert.equal(expirationStatus(at(3 * 24 * 60 * 60 * 1000), now), "expiring-7");
  assert.equal(expirationStatus(at(20 * 24 * 60 * 60 * 1000), now), "expiring-30");
  assert.equal(expirationStatus(at(100 * 24 * 60 * 60 * 1000), now), "valid");
  assert.equal(
    isExpiringSoon(expirationStatus(at(60 * 60 * 1000), now)),
    true,
  );
  assert.equal(isExpiringSoon("expired"), false);
  assert.equal(
    expirationLabel("expired"),
    "Đã hết hạn",
  );
});

test("Copy tools escape values and never expose secrets in JSON", () => {
  const { item } = withApiKey({
    apiKey: "a\\b\"c\n$d",
    authorizationType: "bearer",
  });

  assert.equal(
    authorizationHeader(item),
    "Authorization: Bearer a\\b\"c\n$d",
  );
  assert.equal(
    environmentVariable(item, "MY_KEY"),
    `MY_KEY=${escapeEnvValue("a\\b\"c\n$d")}`,
  );
  assert.equal(
    environmentVariable(item, "BAD-NAME; rm -rf /"),
    `API_KEY=${escapeEnvValue("a\\b\"c\n$d")}`,
  );
  assert.equal(sanitizeEnvName("VALID_NAME1"), "VALID_NAME1");
  assert.equal(
    sanitizeEnvName("1invalid"),
    "API_KEY",
  );

  const json = connectionJson(item);
  assert.equal(json.includes(item.apiKey), false);
  assert.equal(json.includes(item.clientSecret ?? ""), false);
  assert.ok(json.includes("production"));

  const basic = withApiKey({
    authorizationType: "basic",
    clientId: "id",
    clientSecret: "secret",
  }).item;
  assert.match(
    authorizationHeader(basic) ?? "",
    /^Authorization: Basic [A-Za-z0-9+/=]+$/,
  );
  assert.equal(
    authorizationHeader(
      withApiKey({ authorizationType: "none" }).item,
    ),
    null,
  );
});

test("Validation rejects unsafe URLs, bad dates and oversized tokens", () => {
  const { item } = withApiKey();

  assert.throws(() =>
    validateVaultItem({
      ...item,
      baseUrl: "javascript:alert(1)",
    }),
  );
  assert.throws(() =>
    validateVaultItem({
      ...item,
      endpoint: "https://user:pass@example.invalid",
    }),
  );
  assert.throws(() =>
    validateVaultItem({
      ...item,
      expirationDate: "not-a-date",
    }),
  );
  assert.throws(() =>
    validateVaultItem({
      ...item,
      authorizationType: "magic",
    }),
  );
  assert.throws(() =>
    validateVaultItem({
      ...item,
      apiKey: "x".repeat(64 * 1024 + 1),
    }),
  );
  assert.doesNotThrow(() =>
    validateVaultItem({
      ...item,
      apiKey: "é".repeat(2000),
    }),
  );
});

test("Merge distinguishes provider, project and environment", () => {
  const { data, item } = withApiKey();
  const incoming: VaultDataV2 = {
    version: 2,
    items: [
      item,
      { ...item, id: "conflict", apiKey: "different" },
      {
        ...item,
        id: "other-project",
        project: "Other project",
        apiKey: "other-project-key",
      },
      {
        ...item,
        id: "other-env",
        environment: "staging",
        apiKey: "other-env-key",
      },
    ],
  };

  const result = mergeBackupData(data, incoming);

  assert.equal(result.added, 2);
  assert.equal(result.duplicates, 1);
  assert.equal(result.conflicts, 1);
  assert.equal(result.data.version, 2);
});

test("Migration then API key creation never downgrades to V1", async () => {
  const fresh = await createVault(
    "Synthetic-Fresh-Password-2026",
  );
  const migrated = migrateVaultData(fresh.session.data);
  const data = createItem(migrated, input);
  const restored = normalizeVaultData(
    (
      await unlockVault(
        "Synthetic-Fresh-Password-2026",
        await sealVault(fresh.session, data),
      )
    ).data,
  );

  assert.equal(restored.items.length, 1);
  assert.equal(downgradeToV1(restored), null);
});

test("Backup, master rotation and revision preserve API keys", async () => {
  const { data, item } = withApiKey();
  const rotated = await rekeyVault(data, NEW_PASSWORD);
  const restored = normalizeVaultData(
    (
      await unlockVault(
        NEW_PASSWORD,
        rotated.envelope,
      )
    ).data,
  );

  assert.equal(restored.items.length, 3);
  assert.equal(
    (restored.items.find(
      (entry) => entry.id === item.id,
    ) as ApiKeyItem).apiKey,
    item.apiKey,
  );

  const controller = createVaultController({
    read: () => restored,
    write: async () => false,
    canUse: () => true,
    isBusy: () => false,
    migrateToV2: async () => true,
  });

  assert.equal(
    await controller.updateItem(item.id, {
      title: "Should not persist",
    }),
    false,
  );
});

test("Encrypted envelope and network-safe payload hide credentials", async () => {
  const { data } = withApiKey();
  const created = await createdPromise;
  const envelope = await sealVault(
    created.session,
    data,
  );
  const serialized = JSON.stringify(envelope);

  for (const secret of [
    PASSWORD,
    input.apiKey,
    input.accessToken ?? "",
    input.clientSecret ?? "",
    passwordItem.password,
    account.secret,
  ]) {
    assert.equal(serialized.includes(secret), false);
  }
  assert.equal(
    WRITE_PROTOCOL_HEADER,
    "x-toolnet-vault-write-protocol",
  );
});

test("Detail hides secrets, checks session and offline stays TOTP-only", () => {
  const detail = readFileSync(
    "src/modules/api-keys/components/api-key-detail.tsx",
    "utf8",
  );
  const field = readFileSync(
    "src/components/vault/secret-field.tsx",
    "utf8",
  );
  const offline = readFileSync(
    "src/pwa/offline.ts",
    "utf8",
  );

  assert.ok(detail.includes("SecretField"));
  assert.ok(field.includes("useCloseOnBackground"));
  const lifecycle = readFileSync("src/components/vault/private-item-ui.tsx", "utf8");
  assert.ok(lifecycle.includes("visibilitychange"));
  assert.ok(lifecycle.includes("pagehide"));
  assert.ok(field.includes("canUse()"));
  assert.ok(field.includes("SECRET_MASK"));
  assert.ok(offline.includes("getTotpItems"));
  assert.doesNotMatch(
    offline,
    /apiKey|accessToken|clientSecret/,
  );
});
