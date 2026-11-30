import {
  MAX_ITEMS,
} from "../schema/limits";

import type {
  NewVaultItem,
  VaultDataV3,
  VaultItem,
} from "../schema/types";

import { newVaultId } from "./id";
import { projectIdFromLegacyName } from "../projects/legacy";
import { validateV3Data, validateVaultItem } from "../validation/validate";
import { cleanServiceMemberships } from "../services/cleanup";

function finish(data: VaultDataV3): VaultDataV3 {
  const cleaned = cleanServiceMemberships(data);
  validateV3Data(cleaned);
  return cleaned;
}

function itemForV3(input: NewVaultItem): NewVaultItem {
  const candidate = { ...input } as Record<string, unknown>;
  delete candidate.project;
  delete candidate.totpId;
  delete candidate.passwordId;
  if (candidate.type !== "totp") candidate.project = "";
  return candidate as NewVaultItem;
}

function clearLegacyLinks(item: VaultItem): VaultItem {
  const candidate = { ...item } as Record<string, unknown>;
  delete candidate.totpId;
  delete candidate.passwordId;
  if (candidate.type !== "totp") candidate.project = "";
  else delete candidate.project;
  return candidate as unknown as VaultItem;
}

function addLegacyProjectMembership(
  data: VaultDataV3,
  itemId: string,
  name: unknown,
  timestamp: number,
): Pick<VaultDataV3, "projects" | "memberships"> {
  if (typeof name !== "string" || name.trim() === "") {
    return { projects: data.projects, memberships: data.memberships };
  }
  const id = projectIdFromLegacyName(name);
  const existing = data.projects.find((project) => project.id === id);
  if (existing && existing.name !== name) {
    throw new Error("ID Project legacy bị trùng.");
  }
  const projects = existing
    ? data.projects
    : [...data.projects, {
      id,
      name,
      icon: "folder",
      favorite: false,
      pinned: false,
      archived: false,
      createdAt: timestamp,
      updatedAt: timestamp,
    }];
  const memberships = data.memberships.some((membership) =>
    membership.projectId === id && membership.itemId === itemId)
    ? data.memberships
    : [...data.memberships, { projectId: id, itemId }];
  return { projects, memberships };
}

export function createItemV3(
  data: VaultDataV3,
  input: NewVaultItem,
): VaultDataV3 {
  validateV3Data(data);
  if (data.items.length >= MAX_ITEMS) throw new Error("Đã đạt giới hạn mục Vault.");
  const timestamp = Date.now();
  const item = {
    ...itemForV3(input),
    id: newVaultId(),
    createdAt: timestamp,
    updatedAt: timestamp,
  } as VaultItem;
  validateVaultItem(item);
  const itemIds = new Set(data.items.map((entry) => entry.id));
  const relationships = [...data.relationships];
  const source = input as Record<string, unknown>;
  if (item.type === "password" && typeof source.totpId === "string" && source.totpId !== "") {
    if (!itemIds.has(source.totpId)) throw new Error("Liên kết TOTP không tồn tại.");
    relationships.push({ sourceId: source.totpId, targetId: item.id, type: "authenticates" });
  }
  if (item.type === "recovery_codes") {
    for (const targetId of [source.passwordId, source.totpId]) {
      if (typeof targetId !== "string" || targetId === "") continue;
      if (!itemIds.has(targetId)) throw new Error("Liên kết recovery không tồn tại.");
      relationships.push({ sourceId: item.id, targetId, type: "recovery_for" });
    }
  }
  const legacyMembership = addLegacyProjectMembership(
    data,
    item.id,
    (input as Record<string, unknown>).project,
    timestamp,
  );
  return finish({
    ...data,
    items: [...data.items, item],
    relationships,
    ...legacyMembership,
  });
}

export function updateItemV3(
  data: VaultDataV3,
  id: string,
  patch: Record<string, unknown>,
  updatedAt = Date.now(),
): VaultDataV3 {
  validateV3Data(data);
  const index = data.items.findIndex((item) => item.id === id);
  if (index < 0) return finish(data);
  const current = data.items[index];
  const patchFields = patch;
  const item = clearLegacyLinks({
    ...current,
    ...patch,
    id: current.id,
    type: current.type,
    createdAt: current.createdAt,
    updatedAt,
  } as VaultItem);
  validateVaultItem(item);
  const items = [...data.items];
  items[index] = item;
  let relationships = [...data.relationships];
  if (current.type === "password" && Object.hasOwn(patchFields, "totpId")) {
    const previous = relationships.find((link) => link.targetId === id && link.type === "authenticates" && data.items.some((entry) => entry.id === link.sourceId && entry.type === "totp"));
    if (previous && previous.sourceId !== patchFields.totpId) relationships = relationships.filter((link) => link !== previous);
    if (typeof patchFields.totpId === "string" && patchFields.totpId !== "" && patchFields.totpId !== previous?.sourceId) {
      if (!data.items.some((entry) => entry.id === patchFields.totpId && entry.type === "totp")) {
        throw new Error("Liên kết TOTP không tồn tại.");
      }
      if (!relationships.some((link) => link.sourceId === patchFields.totpId && link.targetId === id && link.type === "authenticates")) relationships.push({ sourceId: patchFields.totpId, targetId: id, type: "authenticates" });
    }
  }
  if (current.type === "recovery_codes" &&
      (Object.hasOwn(patchFields, "passwordId") || Object.hasOwn(patchFields, "totpId"))) {
    for (const field of ["passwordId", "totpId"] as const) {
      if (!Object.hasOwn(patchFields, field)) continue;
      const previous = relationships.find((link) => link.sourceId === id && link.type === "recovery_for" && data.items.some((entry) => entry.id === link.targetId && entry.type === (field === "passwordId" ? "password" : "totp")));
      const targetId = patchFields[field];
      if (previous?.targetId === targetId) continue;
      if (previous) relationships = relationships.filter((link) => link !== previous);
      if (typeof targetId !== "string" || targetId === "") continue;
      if (!data.items.some((entry) => entry.id === targetId && entry.type === (field === "passwordId" ? "password" : "totp"))) {
        throw new Error("Liên kết recovery không tồn tại.");
      }
      if (!relationships.some((link) => link.sourceId === id && link.targetId === targetId && link.type === "recovery_for")) relationships.push({ sourceId: id, targetId, type: "recovery_for" });
    }
  }
  const legacyMembership = addLegacyProjectMembership(
    { ...data, items, relationships },
    id,
    patchFields.project,
    updatedAt,
  );
  return finish({ ...data, items, relationships, ...legacyMembership });
}

export function deleteItemV3(data: VaultDataV3, id: string): VaultDataV3 {
  validateV3Data(data);
  return finish({
    ...data,
    items: data.items.filter((item) => item.id !== id),
    memberships: data.memberships.filter((membership) => membership.itemId !== id),
    relationships: data.relationships.filter((relationship) =>
      relationship.sourceId !== id && relationship.targetId !== id),
  });
}

export function toggleFavoriteV3(
  data: VaultDataV3,
  id: string,
  updatedAt = Date.now(),
): VaultDataV3 {
  validateV3Data(data);
  const index = data.items.findIndex((item) => item.id === id);
  if (index < 0) return finish(data);
  const items = [...data.items];
  items[index] = { ...items[index], favorite: !items[index].favorite, updatedAt } as VaultItem;
  return finish({ ...data, items });
}
