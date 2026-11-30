import {
  validateVaultData,
} from "../vault/validation/validate";

import {
  normalizeVaultData,
  resolveStoredData,
} from "../vault/migrations/migrate";

import {
  MAX_ID_BYTES,
  MAX_ITEM_RELATIONSHIPS,
  MAX_ITEMS,
  MAX_PROJECT_MEMBERSHIPS,
  MAX_PROJECTS,
} from "../vault/schema/limits";

import { newVaultId } from "../vault/operations/id";

import { migrateVaultDataToV3 } from "../vault/migrations/projects";

import { validateV3Data } from "../vault/validation/validate";

import type {
  VaultData,
  VaultDataV3,
  VaultItem,
} from "../vault/schema/types";

export interface MergeResult {
  data: VaultData;
  added: number;
  duplicates: number;
  conflicts: number;
  changed?: boolean;
}

function sameProject(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function mergeProjectVaultData(
  current: VaultData,
  incoming: VaultData,
): MergeResult {
  const base = migrateVaultDataToV3(current);
  const source = migrateVaultDataToV3(incoming);
  assertRestorableItems(source.items);

  const projects = [...base.projects];
  const items = [...base.items];
  const memberships = [...base.memberships];
  const relationships = [...base.relationships];
  const projectIdMap = new Map<string, string>();
  const itemIdMap = new Map<string, string>();
  let added = 0;
  let duplicates = 0;
  let conflicts = 0;
  let changed = false;

  for (const project of source.projects) {
    const existing = projects.find((candidate) => candidate.id === project.id);
    if (existing && sameProject(existing, project)) {
      projectIdMap.set(project.id, existing.id);
      continue;
    }

    let id = project.id;
    if (projects.some((candidate) => candidate.id === id)) {
      do id = newVaultId();
      while (projects.some((candidate) => candidate.id === id));
    }
    projects.push({ ...project, id });
    projectIdMap.set(project.id, id);
    changed = true;
  }

  for (const item of source.items) {
    const existingById = items.find((candidate) => candidate.id === item.id);
    if (existingById) {
      if (existingById.type === item.type && fingerprint(existingById) === fingerprint(item)) {
        itemIdMap.set(item.id, existingById.id);
        duplicates += 1;
      } else {
        conflicts += 1;
      }
      continue;
    }

    const identityMatch = items.find((candidate) => identity(candidate) === identity(item));
    if (identityMatch) {
      if (identityMatch.type === item.type && fingerprint(identityMatch) === fingerprint(item)) {
        itemIdMap.set(item.id, identityMatch.id);
        duplicates += 1;
      } else {
        conflicts += 1;
      }
      continue;
    }

    if (items.length >= MAX_ITEMS) {
      throw new Error("Vượt quá giới hạn mục Vault. Backup chưa được lưu.");
    }
    items.push(item);
    itemIdMap.set(item.id, item.id);
    added += 1;
    changed = true;
  }

  const membershipKeys = new Set(
    memberships.map((membership) => `${membership.projectId}\u0000${membership.itemId}`),
  );
  for (const membership of source.memberships) {
    const projectId = projectIdMap.get(membership.projectId);
    const itemId = itemIdMap.get(membership.itemId);
    if (!projectId || !itemId) continue;
    const key = `${projectId}\u0000${itemId}`;
    if (!membershipKeys.has(key)) {
      memberships.push({ projectId, itemId });
      membershipKeys.add(key);
      changed = true;
    }
  }

  const relationshipKeys = new Set(
    relationships.map((relationship) =>
      `${relationship.sourceId}\u0000${relationship.targetId}\u0000${relationship.type}`),
  );
  for (const relationship of source.relationships) {
    const sourceId = itemIdMap.get(relationship.sourceId);
    const targetId = itemIdMap.get(relationship.targetId);
    if (!sourceId || !targetId || sourceId === targetId) continue;
    const key = `${sourceId}\u0000${targetId}\u0000${relationship.type}`;
    if (!relationshipKeys.has(key)) {
      relationships.push({ ...relationship, sourceId, targetId });
      relationshipKeys.add(key);
      changed = true;
    }
  }

  if (projects.length > MAX_PROJECTS ||
      memberships.length > MAX_PROJECT_MEMBERSHIPS ||
      relationships.length > MAX_ITEM_RELATIONSHIPS) {
    throw new Error("Backup vượt giới hạn Project hoặc relationship.");
  }

  const data: VaultDataV3 = {
    version: 3,
    items,
    projects,
    memberships,
    relationships,
  };
  if (base.serviceGroups || source.serviceGroups) {
    const groups = [...(base.serviceGroups ?? [])];
    const serviceMemberships = [...(base.serviceMemberships ?? [])];
    const groupIdMap = new Map<string, string>();
    for (const group of source.serviceGroups ?? []) {
      const mapped = { ...group, projectIds: group.projectIds.map((id) => projectIdMap.get(id)).filter((id): id is string => Boolean(id)) };
      if (!mapped.projectIds.length) continue;
      const existing = groups.find((entry) => entry.id === group.id);
      if (existing && sameProject(existing, mapped)) { groupIdMap.set(group.id, existing.id); continue; }
      let id = group.id;
      while (groups.some((entry) => entry.id === id)) id = newVaultId();
      groups.push({ ...mapped, id }); groupIdMap.set(group.id, id); changed = true;
    }
    for (const link of source.serviceMemberships ?? []) {
      const groupId = groupIdMap.get(link.groupId);
      const itemId = itemIdMap.get(link.itemId);
      if (groupId && itemId && !serviceMemberships.some((entry) => entry.groupId === groupId && entry.itemId === itemId)) {
        serviceMemberships.push({ groupId, itemId }); changed = true;
      }
    }
    data.serviceGroups = groups; data.serviceMemberships = serviceMemberships;
    if (!base.serviceGroups) changed = true;
  }
  validateV3Data(data);
  return { data, added, duplicates, conflicts, changed };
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

  if (current.version === 3 || incoming.version === 3) {
    return mergeProjectVaultData(current, incoming);
  }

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
