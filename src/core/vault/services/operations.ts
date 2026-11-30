import type { ItemRelationshipType, NewServiceGroup, NewVaultItem, VaultDataV3 } from "../schema/types";
import { validateV3Data } from "../validation/validate";
import { newVaultId } from "../operations/id";
import { createItemV3 } from "../operations/v3";
import { createItemRelationship } from "../relationships/operations";
import { changeProjectItems } from "../projects/workspace";
import { cleanServiceMemberships } from "./cleanup";

const finish = (data: VaultDataV3) => { validateV3Data(data); return data; };

export function saveServiceGroup(data: VaultDataV3, input: NewServiceGroup, id?: string, now = Date.now()): VaultDataV3 {
  validateV3Data(data);
  const existing = id ? data.serviceGroups?.find((group) => group.id === id) : undefined;
  if (id && !existing) throw new Error("Nhóm dịch vụ không còn tồn tại.");
  const group = { ...input, name: input.name.trim(), provider: input.provider.trim(), id: existing?.id ?? newVaultId(), createdAt: existing?.createdAt ?? now, updatedAt: now };
  let next: VaultDataV3 = { ...data, serviceGroups: [...(data.serviceGroups ?? []).filter((entry) => entry.id !== group.id), group], serviceMemberships: data.serviceMemberships ?? [] };
  // Sharing an explicitly chosen group shares its existing items in the same commit.
  const items = next.serviceMemberships!.filter((link) => link.groupId === group.id).map((link) => link.itemId);
  for (const projectId of group.projectIds) {
    if (!data.projects.some((project) => project.id === projectId)) throw new Error("Project không tồn tại.");
    if (existing?.projectIds.includes(projectId)) continue;
    const memberships = [...next.memberships];
    for (const itemId of items) if (!memberships.some((link) => link.projectId === projectId && link.itemId === itemId)) memberships.push({ projectId, itemId });
    next = { ...next, memberships };
  }
  return finish(cleanServiceMemberships(next));
}

export function deleteServiceGroup(data: VaultDataV3, id: string): VaultDataV3 {
  validateV3Data(data);
  if (!data.serviceGroups?.some((group) => group.id === id)) throw new Error("Nhóm dịch vụ không tồn tại.");
  return finish({ ...data, serviceGroups: data.serviceGroups.filter((group) => group.id !== id), serviceMemberships: data.serviceMemberships!.filter((link) => link.groupId !== id) });
}

export function changeServiceItems(data: VaultDataV3, groupId: string, add: readonly string[], remove: readonly string[] = []): VaultDataV3 {
  validateV3Data(data);
  const group = data.serviceGroups?.find((entry) => entry.id === groupId);
  if (!group) throw new Error("Nhóm dịch vụ không tồn tại.");
  if ([...add, ...remove].some((id) => !data.items.some((item) => item.id === id)) || add.some((id) => remove.includes(id))) throw new Error("Lựa chọn mục không hợp lệ.");
  let next = data;
  for (const projectId of group.projectIds) next = changeProjectItems(next, projectId, add);
  const serviceMemberships = next.serviceMemberships!.filter((link) => link.groupId !== groupId || !remove.includes(link.itemId));
  for (const itemId of new Set(add)) if (!serviceMemberships.some((link) => link.groupId === groupId && link.itemId === itemId)) serviceMemberships.push({ groupId, itemId });
  return finish({ ...next, serviceMemberships });
}

export function transferProjectItem(data: VaultDataV3, itemId: string, targetId: string, sourceId?: string): VaultDataV3 {
  validateV3Data(data);
  if (sourceId === targetId) throw new Error("Chọn Project khác để di chuyển.");
  if (sourceId && !data.memberships.some((link) => link.projectId === sourceId && link.itemId === itemId)) throw new Error("Mục không thuộc Project nguồn.");
  const next = changeProjectItems(data, targetId, [itemId]);
  return sourceId ? changeProjectItems(next, sourceId, [], [itemId]) : next;
}

export interface RelatedCreation { sourceId: string; type: ItemRelationshipType; projectIds: string[]; groupId?: string }
export function createRelatedItem(data: VaultDataV3, input: NewVaultItem, options: RelatedCreation): VaultDataV3 {
  validateV3Data(data);
  if (!data.items.some((item) => item.id === options.sourceId)) throw new Error("Mục gốc không tồn tại.");
  let next = createItemV3(data, { ...input, project: "" });
  const created = next.items[next.items.length - 1];
  for (const projectId of new Set(options.projectIds)) next = changeProjectItems(next, projectId, [created.id]);
  if (options.groupId) next = changeServiceItems(next, options.groupId, [created.id]);
  // Authenticator and recovery relations use the same direction as migrated legacy links.
  const sourceId = options.type !== "related_to" ? created.id : options.sourceId;
  const targetId = sourceId === created.id ? options.sourceId : created.id;
  if (!next.relationships.some((link) => link.sourceId === sourceId && link.targetId === targetId && link.type === options.type)) next = createItemRelationship(next, sourceId, targetId, options.type);
  return finish(next);
}
