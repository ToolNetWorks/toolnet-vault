import type {
  Project,
  VaultDataV3,
  VaultItem,
} from "../schema/types";

export function getProjects(data: VaultDataV3): Project[] {
  return [...data.projects];
}

export function getProjectById(
  data: VaultDataV3,
  id: string,
): Project | undefined {
  return data.projects.find((project) => project.id === id);
}

export function getProjectItems(
  data: VaultDataV3,
  projectId: string,
): VaultItem[] {
  const itemIds = new Set(
    data.memberships
      .filter((membership) => membership.projectId === projectId)
      .map((membership) => membership.itemId),
  );
  return data.items.filter((item) => itemIds.has(item.id));
}

export function getItemProjects(
  data: VaultDataV3,
  itemId: string,
): Project[] {
  const projectIds = new Set(
    data.memberships
      .filter((membership) => membership.itemId === itemId)
      .map((membership) => membership.projectId),
  );
  return data.projects.filter((project) => projectIds.has(project.id));
}
