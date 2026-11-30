import type {
  VaultDataV2,
  VaultDataV3,
  VaultDataWithItems,
} from "../vault/schema/types";

import { validateV2Data, validateV3Data } from "../vault/validation/validate";

export function selectBackupSubset(
  source: VaultDataWithItems,
  ids: readonly string[],
): VaultDataWithItems {
  if (ids.length === 0) throw new Error("Chưa chọn item để sao lưu.");
  const selected = new Set(ids);
  if (source.version === 3) {
    const projectIds = new Set(source.memberships
      .filter((membership) => selected.has(membership.itemId))
      .map((membership) => membership.projectId));
    const subset: VaultDataV3 = {
      version: 3,
      items: source.items.filter((item) => selected.has(item.id)),
      projects: source.projects.filter((project) => projectIds.has(project.id)),
      memberships: source.memberships.filter((membership) =>
        selected.has(membership.itemId) && projectIds.has(membership.projectId)),
      relationships: source.relationships.filter((relationship) =>
        selected.has(relationship.sourceId) && selected.has(relationship.targetId)),
    };
    if (source.serviceGroups) {
      subset.serviceGroups = source.serviceGroups.filter((group) => group.projectIds.some((id) => projectIds.has(id))).map((group) => ({ ...group, projectIds: group.projectIds.filter((id) => projectIds.has(id)) }));
      const groupIds = new Set(subset.serviceGroups.map((group) => group.id));
      subset.serviceMemberships = source.serviceMemberships!.filter((link) => groupIds.has(link.groupId) && selected.has(link.itemId));
    }
    validateV3Data(subset);
    return subset;
  }

  const items = source.items
    .filter((item) => selected.has(item.id))
    .map((item) => {
      if (item.type === "password" && item.totpId && !selected.has(item.totpId)) {
        const next = { ...item };
        delete next.totpId;
        return next;
      }
      if (item.type === "recovery_codes") {
        const next = { ...item };
        if (next.passwordId && !selected.has(next.passwordId)) delete next.passwordId;
        if (next.totpId && !selected.has(next.totpId)) delete next.totpId;
        return next;
      }
      return item;
    });
  const subset: VaultDataV2 = { version: 2, items };
  validateV2Data(subset);
  return subset;
}

export function selectBackupProject(
  source: VaultDataV3,
  projectId: string,
): VaultDataV3 {
  const project = source.projects.find((entry) => entry.id === projectId);
  if (!project) throw new Error("Project không tồn tại.");
  const itemIds = new Set(source.memberships
    .filter((membership) => membership.projectId === projectId)
    .map((membership) => membership.itemId));
  const subset: VaultDataV3 = {
    version: 3,
    items: source.items.filter((item) => itemIds.has(item.id)),
    projects: [project],
    memberships: source.memberships.filter((membership) =>
      membership.projectId === projectId && itemIds.has(membership.itemId)),
    relationships: source.relationships.filter((relationship) =>
      itemIds.has(relationship.sourceId) && itemIds.has(relationship.targetId)),
  };
  if (source.serviceGroups) {
    subset.serviceGroups = source.serviceGroups.filter((group) => group.projectIds.includes(projectId)).map((group) => ({ ...group, projectIds: [projectId] }));
    const groupIds = new Set(subset.serviceGroups.map((group) => group.id));
    subset.serviceMemberships = source.serviceMemberships!.filter((link) => groupIds.has(link.groupId) && itemIds.has(link.itemId));
  }
  validateV3Data(subset);
  return subset;
}
