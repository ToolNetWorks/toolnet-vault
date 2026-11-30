import type { NewVaultItem, VaultDataV3 } from "../schema/types";
import { createItemV3 } from "../operations/v3";
import { validateV3Data } from "../validation/validate";
import { cleanServiceMemberships } from "../services/cleanup";

/** Apply a whole selection in one candidate; never copy or alter credentials. */
export function changeProjectItems(
  data: VaultDataV3,
  projectId: string,
  add: readonly string[],
  remove: readonly string[] = [],
  now = Date.now(),
): VaultDataV3 {
  validateV3Data(data);
  if (!data.projects.some((project) => project.id === projectId)) {
    throw new Error("Project không tồn tại.");
  }
  const additions = new Set(add);
  const removals = new Set(remove);
  const itemIds = new Set(data.items.map((item) => item.id));
  for (const id of [...additions, ...removals]) {
    if (!itemIds.has(id)) throw new Error("Mục không còn tồn tại trong Vault.");
    if (additions.has(id) && removals.has(id)) throw new Error("Lựa chọn liên kết không hợp lệ.");
  }
  const memberships = data.memberships.filter((link) =>
    link.projectId !== projectId || !removals.has(link.itemId));
  const linked = new Set(memberships.filter((link) => link.projectId === projectId).map((link) => link.itemId));
  for (const itemId of additions) {
    if (!linked.has(itemId)) memberships.push({ projectId, itemId });
  }
  const next: VaultDataV3 = {
    ...data,
    memberships,
    projects: data.projects.map((project) => project.id === projectId ? { ...project, updatedAt: now } : project),
  };
  const cleaned = cleanServiceMemberships(next);
  validateV3Data(cleaned);
  return cleaned;
}

/** Creation and membership reach the encrypted commit together, by stable ID. */
export function createItemInProject(data: VaultDataV3, input: NewVaultItem, projectId: string): VaultDataV3 {
  const next = createItemV3(data, { ...input, project: "" });
  return changeProjectItems(next, projectId, [next.items[next.items.length - 1].id]);
}
