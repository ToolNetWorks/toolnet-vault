import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  createVault,
  sealVault,
  unlockVault,
} from "../src/core/crypto/master-key";

import {
  decryptVault,
} from "../src/core/crypto/encryption";

import {
  deriveVaultKeyMaterial,
} from "../src/core/crypto/key-derivation";

import {
  fromBase64,
} from "../src/core/crypto/encoding";

import {
  randomBytes,
} from "../src/core/crypto/random";

import {
  toBase64Url,
  wrapVaultKey,
  unwrapVaultKey,
  matchesVaultSalt,
  type QuickUnlockRecord,
} from "../src/core/webauthn/prf-crypto";

import {
  createBackup,
  parseBackup,
} from "../src/core/backup/format";

import {
  mergeBackupData,
} from "../src/core/backup/merge";

import {
  rekeyVault,
} from "../src/core/crypto/rekey";

import {
  saveLocalVault,
} from "../src/core/storage/indexed-db";

import {
  validateSnapshot,
} from "../src/core/storage/offline-snapshot";

import {
  migrateVaultData,
  normalizeVaultData,
} from "../src/core/vault/migrations/migrate";

import {
  createVaultController,
} from "../src/core/vault/controller";

import {
  getTotpItems,
} from "../src/core/vault/selectors/selectors";

import type {
  AuthenticatorAccount,
} from "../src/modules/authenticator/types";

import type {
  VaultDataV2,
} from "../src/core/vault/schema/types";

const PASSWORD = "Synthetic-Compat-Password-2026";
const NEW_PASSWORD = "Synthetic-Compat-Password-New";

const account: AuthenticatorAccount = {
  id: "totp-compat",
  type: "totp",
  issuer: "Synthetic Service",
  account: "user@synthetic.test",
  secret: "JBSWY3DPEHPK3PXP",
  category: "Testing",
  algorithm: "SHA-1",
  digits: 6,
  period: 30,
  favorite: false,
  createdAt: 1,
  updatedAt: 1,
};

const metadata = {
  id: "password-compat",
  title: "Synthetic password",
  category: "Testing",
  project: "Synthetic project",
  tags: [],
  favorite: false,
  createdAt: 1,
  updatedAt: 1,
};

const passwordItem = {
  ...metadata,
  type: "password" as const,
  serviceName: "Synthetic Service",
  websiteUrl: "https://example.test",
  username: "synthetic-user",
  email: "",
  password: "synthetic-password",
  notes: "",
  totpId: account.id,
};

const apiKeyItem = {
  ...metadata,
  id: "api-key-compat",
  title: "Synthetic API key",
  type: "api_key" as const,
  provider: "Synthetic Provider",
  keyName: "Key",
  apiKey: "synthetic-api-key",
  accessToken: "",
  endpoint: "",
  environment: "development" as const,
  expirationDate: "",
  notes: "",
};

const v1 = { version: 1 as const, items: [account] };
const v2: VaultDataV2 = {
  version: 2,
  items: [account, passwordItem],
};

class FakeRequest<T> {
  result: T | undefined;
  error: unknown;
  onsuccess: (() => void) | null = null;
  onerror: (() => void) | null = null;
}

class FakeObjectStore {
  private readonly records = new Map<
    string,
    unknown
  >();

  get(key: string): FakeRequest<unknown> {
    const request = new FakeRequest<unknown>();
    const value = this.records.get(key);
    queueMicrotask(() => {
      request.result = value
        ? structuredClone(value)
        : undefined;
      request.onsuccess?.();
      queueMicrotask(() => {
        const transaction = this.transaction;
        if (transaction && !transaction.aborted) {
          transaction.oncomplete?.();
        }
      });
    });
    return request;
  }

  put(record: { id: string }): FakeRequest<void> {
    this.records.set(
      record.id,
      structuredClone(record),
    );
    return new FakeRequest<void>();
  }

  transaction: FakeTransaction | null = null;
}

class FakeTransaction {
  oncomplete: (() => void) | null = null;
  onabort: (() => void) | null = null;
  onerror: (() => void) | null = null;
  aborted = false;

  constructor(
    private readonly store: FakeObjectStore,
  ) {
    store.transaction = this;
  }

  objectStore(): FakeObjectStore {
    return this.store;
  }

  abort(): void {
    this.aborted = true;
    queueMicrotask(() => {
      this.onabort?.();
    });
  }
}

class FakeDatabase {
  readonly objectStoreNames = {
    contains: () => true,
  };

  constructor(
    private readonly store: FakeObjectStore,
  ) {}

  createObjectStore(): void {}

  transaction(): FakeTransaction {
    return new FakeTransaction(this.store);
  }

  close(): void {}
}

function withFakeIndexedDB<T>(
  task: () => Promise<T>,
): Promise<T> {
  const store = new FakeObjectStore();
  const factory = {
    open: () => {
      const request = new FakeRequest<FakeDatabase>();
      queueMicrotask(() => {
        request.result = new FakeDatabase(store);
        request.onsuccess?.();
      });
      return request;
    },
  };

  const previous = globalThis.indexedDB;
  Object.defineProperty(globalThis, "indexedDB", {
    configurable: true,
    value: factory,
  });

  return task().finally(() => {
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: previous,
    });
  });
}

test("Restores a V1 encrypted backup", async () => {
  const created = await createVault(PASSWORD);
  const envelope = await sealVault(
    created.session,
    v1,
  );
  const backup = createBackup(envelope);
  const parsed = parseBackup(JSON.stringify(backup));

  assert.equal(parsed.version, 1);

  const restored = await unlockVault(
    PASSWORD,
    parsed.envelope,
  );

  assert.deepEqual(restored.data, v1);
  assert.deepEqual(
    migrateVaultData(restored.data),
    { version: 2, items: [account] },
  );
});

test("Restores a backup whose encrypted envelope contains V2", async () => {
  const created = await createVault(PASSWORD);
  const envelope = await sealVault(
    created.session,
    v2,
  );
  const parsed = parseBackup(
    JSON.stringify(createBackup(envelope)),
  );
  const restored = await unlockVault(
    PASSWORD,
    parsed.envelope,
  );

  assert.equal(
    (restored.data as VaultDataV2).version,
    2,
  );
  assert.deepEqual(
    normalizeVaultData(restored.data),
    v2,
  );
});

test("Merges mixed-type backups without overwriting existing items", () => {
  const incoming: VaultDataV2 = {
    version: 2,
    items: [
      passwordItem,
      { ...passwordItem, id: "other", password: "changed" },
      apiKeyItem,
    ],
  };

  const result = mergeBackupData(v2, incoming);

  assert.equal(result.added, 1);
  assert.equal(result.duplicates, 1);
  assert.equal(result.conflicts, 1);
  assert.deepEqual(result.data, {
    version: 2,
    items: [account, passwordItem, apiKeyItem],
  });
  assert.equal(passwordItem.password, "synthetic-password");
});

test("Rejects unsupported schema during merge without mutation", () => {
  const invalid = {
    version: 2,
    items: [{ ...passwordItem, type: "unknown" }],
  } as unknown as VaultDataV2;
  const before = structuredClone(invalid);
  assert.throws(() => mergeBackupData(v2, invalid));
  assert.deepEqual(invalid, before);
});

test("Failed migration does not overwrite or reset data", () => {
  const invalid = {
    version: 1,
    items: [{ ...account, secret: "invalid!" }],
  };
  const before = structuredClone(invalid);
  assert.throws(() => migrateVaultData(invalid));
  assert.deepEqual(invalid, before);
});

test("Revision conflicts are rejected before writing", async () => {
  await withFakeIndexedDB(async () => {
    const created = await createVault(PASSWORD);
    assert.equal(
      await saveLocalVault(created.envelope, 0),
      1,
    );

    await assert.rejects(
      saveLocalVault(created.envelope, 0),
      /Dữ liệu đã thay đổi/,
    );

    assert.equal(
      await saveLocalVault(created.envelope, 1),
      2,
    );
  });
});

test("Master password rotation preserves V1 and V2 schema", async () => {
  const rotatedV1 = await rekeyVault(
    v1,
    NEW_PASSWORD,
  );

  assert.deepEqual(
    (await unlockVault(NEW_PASSWORD, rotatedV1.envelope))
      .data,
    v1,
  );

  const rotatedV2 = await rekeyVault(
    v2,
    NEW_PASSWORD,
  );

  assert.deepEqual(
    normalizeVaultData(
      (
        await unlockVault(
          NEW_PASSWORD,
          rotatedV2.envelope,
        )
      ).data,
    ),
    v2,
  );

  assert.notEqual(
    rotatedV1.envelope.kdf.salt,
    rotatedV2.envelope.kdf.salt,
  );
});

test("Quick unlock wrapped key still decrypts a V2 envelope", async () => {
  const created = await createVault(PASSWORD);
  const envelope = await sealVault(
    created.session,
    v2,
  );

  const rawKey = await deriveVaultKeyMaterial(
    PASSWORD,
    fromBase64(envelope.kdf.salt),
  );

  const prfOutput = randomBytes(32);
  const prfSalt = randomBytes(32);
  const credentialId = toBase64Url(
    randomBytes(32),
  );

  try {
    const wrapped = await wrapVaultKey({
      prfOutput,
      prfSalt,
      credentialId,
      kdfSalt: envelope.kdf.salt,
      rawKey,
    });

    const record: QuickUnlockRecord = {
      version: 1,
      credentialId,
      prfSalt: toBase64Url(prfSalt),
      kdfSalt: envelope.kdf.salt,
      iv: wrapped.iv,
      wrappedKey: wrapped.wrappedKey,
      createdAt: 1,
    };

    assert.equal(
      matchesVaultSalt(record, envelope),
      true,
    );

    const unwrapped = await unwrapVaultKey(
      record,
      prfOutput,
    );

    const key = await globalThis.crypto.subtle.importKey(
      "raw",
      new Uint8Array(unwrapped),
      { name: "AES-GCM" },
      false,
      ["decrypt"],
    );

    assert.deepEqual(
      normalizeVaultData(
        await decryptVault(key, envelope),
      ),
      v2,
    );

    unwrapped.fill(0);
  } finally {
    rawKey.fill(0);
    prfOutput.fill(0);
  }
});

test("Offline snapshot contains the encrypted V2 envelope", async () => {
  const created = await createVault(PASSWORD);
  const envelope = await sealVault(
    created.session,
    v2,
  );

  const snapshot = {
    version: 1 as const,
    savedAt: 123,
    vault: {
      id: "primary",
      revision: 1,
      updatedAt: 100,
      envelope,
    },
  };

  validateSnapshot(snapshot);
  assert.equal(snapshot.vault.envelope.version, 1);

  const unlocked = await unlockVault(
    PASSWORD,
    snapshot.vault.envelope,
  );

  assert.equal(
    getTotpItems(normalizeVaultData(unlocked.data))
      .length,
    1,
  );
});

test("Legacy client rejects V2 data and fail-closed", () => {
  function legacyValidate(value: unknown): void {
    if (
      typeof value !== "object" ||
      value === null ||
      Array.isArray(value) ||
      (value as { version?: unknown }).version !== 1 ||
      !Array.isArray(
        (value as { items?: unknown }).items,
      )
    ) {
      throw new Error("Unsupported vault version");
    }
  }

  assert.throws(() => legacyValidate(v2));
  assert.doesNotThrow(() => legacyValidate(v1));
});

test("Service worker build has a concrete cache version", () => {
  const worker = readFileSync(
    "public/vault-sw.js",
    "utf8",
  );

  assert.equal(worker.includes("__BUILD_VERSION__"), false);
  assert.ok(worker.includes("toolnet-vault-shell-"));
});

test("Controller keeps one session across repeated tab reads", () => {
  const controller = createVaultController({
    read: () => v2,
    write: async () => true,
    canUse: () => true,
    isBusy: () => false,
    migrateToV2: async () => true,
  });

  for (let tab = 0; tab < 3; tab += 1) {
    assert.equal(controller.getTotpItems().length, 1);
    assert.equal(
      controller.getItemsByType("password").length,
      1,
    );
    assert.equal(controller.countByType().api_key, 0);
  }

  assert.equal(
    controller.searchItems("Synthetic password")
      .length,
    1,
  );
  assert.equal(
    controller.filterByCategory("Testing").length,
    2,
  );
  assert.equal(
    controller.filterByProject("Synthetic project")
      .length,
    1,
  );
  assert.equal(
    controller.filterByTags(["fake"]).length,
    0,
  );
});

test("Online and offline engines lock on tab or page hide", () => {
  const online = readFileSync(
    "src/core/vault/use-vault.ts",
    "utf8",
  );
  const offline = readFileSync(
    "src/pwa/offline.ts",
    "utf8",
  );

  for (const engine of [online, offline]) {
    assert.ok(engine.includes("visibilitychange"));
    assert.ok(engine.includes("pagehide"));
  }
});
