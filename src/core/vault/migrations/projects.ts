import {
  validateV2Data,
  validateV3Data,
  validateVaultData,
} from "../validation/validate";

import type {
  ItemRelationship,
  Project,
  ProjectMembership,
  VaultDataV2,
  VaultDataV3,
  VaultItem,
} from "../schema/types";

import { migrateVaultData } from "./migrate";
import { projectIdFromLegacyName } from "../projects/legacy";

function clearLegacyFields(item: VaultItem): VaultItem {
  const candidate = { ...item } as Record<string, unknown>;
  delete candidate.project;
  delete candidate.totpId;
  delete candidate.passwordId;
  if (candidate.type !== "totp") candidate.project = "";
  return candidate as unknown as VaultItem;
}

function addRelationship(
  relationships: ItemRelationship[],
  sourceId: string,
  targetId: string,
  type: ItemRelationship["type"],
  itemIds: Set<string>,
): void {
  if (!itemIds.has(sourceId) || !itemIds.has(targetId)) {
    throw new Error("Không thể migrate relationship legacy bị dangling.");
  }
  const key = `${sourceId}\u0000${targetId}\u0000${type}`;
  if (relationships.some((relationship) =>
    `${relationship.sourceId}\u0000${relationship.targetId}\u0000${relationship.type}` === key)) {
    return;
  }
  relationships.push({ sourceId, targetId, type });
}

/**
 * Convert the V2 project string into stable entities and ID-only memberships.
 * The exact legacy string is the key: case or whitespace variants are not
 * silently merged. Running this function again returns the same V3 payload.
 */
export function migrateVaultDataToV3(value: unknown): VaultDataV3 {
  validateVaultData(value);
  if (value.version === 3) {
    validateV3Data(value);
    return value;
  }

  const normalized: VaultDataV2 = migrateVaultData(value);
  validateV2Data(normalized);

  const projectsByName = new Map<string, Project>();
  const memberships: ProjectMembership[] = [];
  const itemIds = new Set(normalized.items.map((item) => item.id));
  const relationships: ItemRelationship[] = [];
  const items = normalized.items.map((item) => {
    const projectName = typeof item.project === "string" ? item.project : "";
    if (projectName.trim() !== "") {
      let project = projectsByName.get(projectName);
      if (!project) {
        project = {
          id: projectIdFromLegacyName(projectName),
          name: projectName,
          icon: "folder",
          favorite: false,
          pinned: false,
          archived: false,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
        };
        projectsByName.set(projectName, project);
      } else {
        project.createdAt = Math.min(project.createdAt, item.createdAt);
        project.updatedAt = Math.max(project.updatedAt, item.updatedAt);
      }
      memberships.push({ projectId: project.id, itemId: item.id });
    }

    if (item.type === "password" && item.totpId !== undefined) {
      addRelationship(relationships, item.totpId, item.id, "authenticates", itemIds);
    }
    if (item.type === "recovery_codes") {
      if (item.passwordId !== undefined) {
        addRelationship(relationships, item.id, item.passwordId, "recovery_for", itemIds);
      }
      if (item.totpId !== undefined) {
        addRelationship(relationships, item.id, item.totpId, "recovery_for", itemIds);
      }
    }

    return clearLegacyFields(item);
  });

  const migrated: VaultDataV3 = {
    version: 3,
    items,
    projects: [...projectsByName.values()],
    memberships,
    relationships,
  };
  validateV3Data(migrated);
  return migrated;
}
