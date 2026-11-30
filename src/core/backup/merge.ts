import {
  validateVaultData,
} from "../vault/validation/validate";

import {
  normalizeVaultData,
  resolveStoredData,
} from "../vault/migrations/migrate";

import {
  MAX_ID_BYTES,
  MAX_ITEMS,
} from "../vault/schema/limits";

import type {
  VaultData,
  VaultItem,
} from "../vault/schema/types";

export interface MergeResult {
  data: VaultData;
  added: number;
  duplicates: number;
  conflicts: number;
}

/**
 * Legacy stored items may lack an id and stay readable for compatibility, but
 * a restore must never introduce a new item that cannot be addressed later.
 */
export function assertRestorableItems(items: readonly VaultItem[]): void {
  for (const item of items) {
    const id = (item as { id?: unknown }).id;
    if (
      typeof id !== "string" ||
      id.trim().length === 0 ||
      new TextEncoder().encode(id).byteLength > MAX_ID_BYTES
    ) {
      throw new Error("Backup chứa item thiếu ID hợp lệ.");
    }
  }
}

function lower(value: string): string {
  return value.trim().toLowerCase();
}

function totpIdentity(
  item: Extract<VaultItem, { type: "totp" }>,
): string {
  return JSON.stringify([
    lower(item.issuer),
    lower(item.account),
  ]);
}

function totpCredentials(
  item: Extract<VaultItem, { type: "totp" }>,
): string {
  return JSON.stringify([
    item.secret
      .toUpperCase()
      .replace(/\s+/g, "")
      .replace(/=+$/, ""),
    item.algorithm,
    item.digits,
    item.period,
  ]);
}

function identity(item: VaultItem): string {
  switch (item.type) {
    case "totp":
      return `totp:${totpIdentity(item)}`;
    case "password":
      return JSON.stringify([
        item.type,
        lower(item.serviceName),
        lower(item.username),
        lower(item.email),
      ]);
    case "api_key":
      return JSON.stringify([
        item.type,
        lower(item.provider),
        lower(item.keyName),
        lower(item.project ?? ""),
        item.environment,
      ]);
    case "ssh":
      return JSON.stringify([
        item.type,
        lower(item.serverName),
        lower(item.host),
        lower(item.hostname ?? ""),
        lower(item.ipv4 ?? ""),
        lower(item.ipv6 ?? ""),
        item.port,
        lower(item.username),
      ]);
    case "environment":
      return JSON.stringify([
        item.type,
        lower(item.projectName),
        lower(item.serviceName ?? ""),
        lower(item.filename),
        lower(item.relativePath ?? ""),
        item.environment,
      ]);
    case "secure_note":
      return JSON.stringify([
        item.type,
        lower(item.title),
        lower(item.category),
        lower(item.project),
      ]);
    case "recovery_codes":
      return JSON.stringify([
        item.type,
        lower(item.service),
        lower(item.account),
        lower(item.provider ?? ""),
        lower(item.username ?? ""),
        lower(item.email ?? ""),
        lower(item.project),
      ]);
    case "custom":
      return JSON.stringify([
        item.type,
        lower(item.title),
      ]);
  }
}

function fingerprint(item: VaultItem): string {
  switch (item.type) {
    case "totp":
      return totpCredentials(item);
    case "password":
      return JSON.stringify([
        item.password,
        item.websiteUrl,
        item.totpId ?? "",
      ]);
    case "api_key":
      return JSON.stringify([
        item.apiKey,
        item.accessToken ?? "",
        item.refreshToken ?? "",
        item.clientId ?? "",
        item.clientSecret ?? "",
        item.organizationId ?? "",
        item.accountId ?? "",
        item.baseUrl ?? "",
        item.endpoint ?? "",
        item.authorizationType ?? "",
        item.scopes ?? "",
      ]);
    case "ssh":
      return JSON.stringify([
        item.privateKey,
        item.publicKey,
        item.passphrase,
        item.password,
        item.port,
        item.authMethod ?? "",
        item.keyLabel ?? "",
        item.knownHostFingerprint ?? "",
      ]);
    case "environment":
      return JSON.stringify([
        item.rawContent,
        item.variables ?? [],
      ]);
    case "secure_note":
      return JSON.stringify([item.content, item.format ?? "plaintext"]);
    case "recovery_codes":
      return JSON.stringify([
        item.codes.map((entry) => [entry.code, entry.used, entry.usedAt ?? null]),
        item.notes,
        item.generatedAt ?? "",
        item.passwordId ?? "",
        item.totpId ?? "",
      ]);
    case "custom":
      return JSON.stringify([item.fields]);
  }
}

export function mergeBackupData(
  current: VaultData,
  incoming: VaultData,
): MergeResult {
  validateVaultData(current);
  validateVaultData(incoming);

  const base = normalizeVaultData(current);
  const source = normalizeVaultData(incoming);
  assertRestorableItems(source.items);

  if (!base.items.length) {
    const data = resolveStoredData(
      source,
      current.version,
    );
    validateVaultData(data);
    return {
      data,
      added: source.items.length,
      duplicates: 0,
      conflicts: 0,
    };
  }

  const items = [...base.items];
  let added = 0;
  let duplicates = 0;
  let conflicts = 0;

  for (const item of source.items) {
    const matches = items.filter(
      (existing) =>
        existing.id === item.id ||
        identity(existing) === identity(item),
    );

    if (matches.length) {
      if (
        matches.every(
          (existing) =>
            existing.type === item.type &&
            fingerprint(existing) ===
              fingerprint(item),
        )
      ) {
        duplicates += 1;
      } else {
        conflicts += 1;
      }
      continue;
    }

    if (items.length >= MAX_ITEMS) {
      throw new Error(
        "Vượt quá giới hạn mục Vault. Backup chưa được lưu.",
      );
    }

    items.push(item);
    added += 1;
  }

  const data = resolveStoredData(
    { version: 2, items },
    current.version,
  );

  validateVaultData(data);

  return { data, added, duplicates, conflicts };
}

/**
 * Reused by the universal import pipeline so duplicate/conflict classification
 * follows exactly the same identity and credential rules as backup restore.
 * These are aliases — no second identity implementation is introduced.
 */
export const vaultItemIdentity = identity;
export const vaultItemFingerprint = fingerprint;
