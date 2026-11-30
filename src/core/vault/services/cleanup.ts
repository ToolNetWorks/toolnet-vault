import type { VaultDataV3 } from "../schema/types";

/** Remove only dangling metadata. Credentials and item relationships stay intact. */
export function cleanServiceMemberships(data: VaultDataV3): VaultDataV3 {
  if (!data.serviceGroups) return data;
  const projectIds = new Set(data.projects.map((project) => project.id));
  const itemIds = new Set(data.items.map((item) => item.id));
  const memberships = new Set(data.memberships.map((link) => `${link.projectId}\0${link.itemId}`));
  const serviceGroups = data.serviceGroups.map((group) => ({ ...group, projectIds: group.projectIds.filter((id) => projectIds.has(id)) })).filter((group) => group.projectIds.length);
  const groups = new Map(serviceGroups.map((group) => [group.id, group]));
  return { ...data, serviceGroups, serviceMemberships: data.serviceMemberships!.filter((link) => itemIds.has(link.itemId) && groups.get(link.groupId)?.projectIds.some((id) => memberships.has(`${id}\0${link.itemId}`))) };
}
