import {
  MAX_PROJECT_MEMBERSHIPS,
  MAX_PROJECTS,
} from "../schema/limits";

import type {
  NewProject,
  Project,
  ProjectPatch,
  ProjectMembership,
  VaultDataV3,
} from "../schema/types";

import { newVaultId } from "../operations/id";
import { validateV3Data } from "../validation/validate";
import { cleanServiceMemberships } from "../services/cleanup";

function finish(data: VaultDataV3): VaultDataV3 {
  const cleaned = cleanServiceMemberships(data);
  validateV3Data(cleaned);
  return cleaned;
}

export function createProject(
  data: VaultDataV3,
  input: NewProject,
  now = Date.now(),
): VaultDataV3 {
  validateV3Data(data);
  if (data.projects.length >= MAX_PROJECTS) {
    throw new Error("Đã đạt giới hạn Project.");
  }

  const project: Project = {
    ...input,
    id: newVaultId(),
    createdAt: now,
    updatedAt: now,
  };

  return finish({
    ...data,
    projects: [...data.projects, project],
  });
}

export function updateProject(
  data: VaultDataV3,
  id: string,
  patch: ProjectPatch,
  updatedAt = Date.now(),
): VaultDataV3 {
  validateV3Data(data);
  const index = data.projects.findIndex((project) => project.id === id);
  if (index < 0) return finish(data);

  const current = data.projects[index];
  const project = {
    ...current,
    ...patch,
    id: current.id,
    createdAt: current.createdAt,
    updatedAt,
  } as Project;
  const projects = [...data.projects];
  projects[index] = project;
  return finish({ ...data, projects });
}

export function archiveProject(
  data: VaultDataV3,
  id: string,
  archived = true,
  updatedAt = Date.now(),
): VaultDataV3 {
  return updateProject(data, id, { archived }, updatedAt);
}

export function deleteProject(
  data: VaultDataV3,
  id: string,
): VaultDataV3 {
  validateV3Data(data);
  return finish({
    ...data,
    projects: data.projects.filter((project) => project.id !== id),
    memberships: data.memberships.filter((membership) => membership.projectId !== id),
  });
}

export function addItemToProject(
  data: VaultDataV3,
  projectId: string,
  itemId: string,
): VaultDataV3 {
  validateV3Data(data);
  if (!data.projects.some((project) => project.id === projectId)) {
    throw new Error("Project không tồn tại.");
  }
  if (!data.items.some((item) => item.id === itemId)) {
    throw new Error("Item không tồn tại.");
  }
  if (data.memberships.some((membership) =>
    membership.projectId === projectId && membership.itemId === itemId)) {
    throw new Error("Item đã thuộc Project.");
  }
  if (data.memberships.length >= MAX_PROJECT_MEMBERSHIPS) {
    throw new Error("Đã đạt giới hạn membership Project.");
  }

  const membership: ProjectMembership = { projectId, itemId };
  return finish({
    ...data,
    memberships: [...data.memberships, membership],
  });
}

export function removeItemFromProject(
  data: VaultDataV3,
  projectId: string,
  itemId: string,
): VaultDataV3 {
  validateV3Data(data);
  return finish({
    ...data,
    memberships: data.memberships.filter((membership) =>
      !(membership.projectId === projectId && membership.itemId === itemId)),
  });
}
