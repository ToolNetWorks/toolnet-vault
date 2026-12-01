import type { NewVaultItem, VaultDataV3 } from "@/core/vault/schema/types";
import { createItemV3, updateItemV3 } from "@/core/vault/operations/v3";
import { changeProjectItems } from "@/core/vault/projects/workspace";
import { changeServiceItems, createRelatedItem, type RelatedCreation } from "@/core/vault/services/operations";
import { createItemRelationship } from "@/core/vault/relationships/operations";

/** Compose existing operations into the single encrypted revision used by the editor. */
export function itemFormCandidate(data: VaultDataV3, input: NewVaultItem, selection: { itemId?: string; projectIds: string[]; linkedIds: string[]; related?: RelatedCreation; groupId?: string; groupIds?: string[] }) {
  if (selection.itemId && !data.items.some((item) => item.id === selection.itemId)) throw new Error("Mục không còn tồn tại trong Vault.");
  for (const projectId of selection.projectIds) if (!data.projects.some((project) => project.id === projectId)) throw new Error("Project không còn tồn tại.");
  for (const groupId of selection.groupIds ?? []) if (!data.serviceGroups?.some((group) => group.id === groupId && group.projectIds.some((projectId) => selection.projectIds.includes(projectId)))) throw new Error("Nhóm dịch vụ không còn thuộc Project đã chọn.");
  const clean = { ...input, project: "" };
  let next = selection.itemId ? updateItemV3(data, selection.itemId, clean)
    : selection.related ? createRelatedItem(data, clean, { ...selection.related, groupId: selection.groupIds ? undefined : selection.related.groupId, projectIds: selection.projectIds }) : createItemV3(data, clean);
  const id = selection.itemId ?? next.items.at(-1)!.id;
  if (!selection.groupIds && !selection.itemId && selection.groupId && !selection.related?.groupId) next = changeServiceItems(next, selection.groupId, [id]);
  for (const groupId of selection.groupIds ?? []) if (!next.serviceMemberships?.some((link) => link.itemId === id && link.groupId === groupId)) next = changeServiceItems(next, groupId, [id]);
  if (selection.groupIds) {
    for (const link of [...(next.serviceMemberships ?? [])]) {
      if (link.itemId !== id || selection.groupIds.includes(link.groupId)) continue;
      next = changeServiceItems(next, link.groupId, [], [id]);
    }
  }
  // Add before removing so cleanup never drops a service link during a move
  // between two projects of the same group.
  for (const projectId of new Set(selection.projectIds)) if (!next.memberships.some((link) => link.itemId === id && link.projectId === projectId)) next = changeProjectItems(next, projectId, [id]);
  for (const project of next.projects) if (!selection.projectIds.includes(project.id) && next.memberships.some((link) => link.itemId === id && link.projectId === project.id)) next = changeProjectItems(next, project.id, [], [id]);
  for (const targetId of selection.linkedIds) {
    if (!next.relationships.some((link) => link.type === "related_to" && (link.sourceId === id && link.targetId === targetId || link.targetId === id && link.sourceId === targetId))) next = createItemRelationship(next, id, targetId, "related_to");
  }
  return next;
}
