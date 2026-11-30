import {
  createItem as createItemOperation,
  deleteItem as deleteItemOperation,
  toggleFavorite as toggleFavoriteOperation,
  updateItem as updateItemOperation,
  type VaultItemPatch,
} from "./operations/operations";

import {
  createItemV3 as createProjectItemOperation,
  updateItemV3 as updateProjectItemOperation,
  deleteItemV3 as deleteProjectItemOperation,
  toggleFavoriteV3 as toggleProjectItemFavoriteOperation,
} from "./operations/v3";

import {
  addItemToProject as addItemToProjectOperation,
  archiveProject as archiveProjectOperation,
  createProject as createProjectOperation,
  deleteProject as deleteProjectOperation,
  removeItemFromProject as removeItemFromProjectOperation,
  updateProject as updateProjectOperation,
} from "./projects/operations";
import { changeProjectItems, createItemInProject } from "./projects/workspace";
import { saveServiceGroup, deleteServiceGroup, changeServiceItems, createRelatedItem, transferProjectItem, type RelatedCreation } from "./services/operations";
import type { NewServiceGroup } from "./schema/types";

import {
  getItemProjects as getItemProjectsSelector,
  getProjectById as getProjectByIdSelector,
  getProjectItems as getProjectItemsSelector,
  getProjects as getProjectsSelector,
} from "./projects/selectors";

import {
  createItemRelationship as createItemRelationshipOperation,
  removeItemRelationship as removeItemRelationshipOperation,
} from "./relationships/operations";

import {
  getRelatedItems as getRelatedItemsSelector,
} from "./relationships/selectors";

import {
  countByType,
  filterByCategory,
  filterByProject,
  filterByTags,
  getItemsByType,
  getItemById,
  getTotpItems,
  searchItems,
} from "./selectors/selectors";

import type {
  NewVaultItem,
  NewProject,
  Project,
  ProjectPatch,
  ItemRelationship,
  ItemRelationshipType,
  VaultDataWithItems,
  VaultItem,
  VaultItemFor,
  VaultItemType,
} from "./schema/types";

export interface VaultControllerDeps {
  read: () => VaultDataWithItems | null;
  write: (data: VaultDataWithItems) => Promise<boolean>;
  canUse: () => boolean;
  isBusy: () => boolean;
  migrateToV2: () => Promise<boolean>;
  migrateToV3?: () => Promise<boolean>;
}

export function createVaultController(
  source: VaultControllerDeps | (() => VaultControllerDeps),
) {
  const resolve = (): VaultControllerDeps =>
    typeof source === "function" ? source() : source;

  function current(): VaultDataWithItems | null {
    const deps = resolve();
    if (!deps.canUse()) return null;
    return deps.read();
  }

  return {
    getItemsByType: <T extends VaultItemType>(
      type: T,
    ): VaultItemFor<T>[] => {
      const data = resolve().read();
      if (!data) return [];
      return getItemsByType(data, type);
    },

    getItemById: (id: string): VaultItem | undefined => {
      const data = resolve().read();
      if (!data) return undefined;
      return getItemById(data, id);
    },

    getTotpItems: () => {
      const data = resolve().read();
      return data ? getTotpItems(data) : [];
    },

    searchItems: (query: string): VaultItem[] => {
      const data = resolve().read();
      return data ? searchItems(data, query) : [];
    },

    filterByCategory: (
      category: string,
    ): VaultItem[] => {
      const data = resolve().read();
      return data
        ? filterByCategory(data, category)
        : [];
    },

    filterByProject: (project: string): VaultItem[] => {
      const data = resolve().read();
      return data
        ? filterByProject(data, project)
        : [];
    },

    filterByTags: (tags: string[]): VaultItem[] => {
      const data = resolve().read();
      return data ? filterByTags(data, tags) : [];
    },

    countByType: () => {
      const data = resolve().read();
      return countByType(
        data ?? { version: 2, items: [] },
      );
    },

    createItem: async (
      input: NewVaultItem,
      projectId?: string,
    ): Promise<VaultItem | null> => {
      const data = current();
      if (!data || resolve().isBusy()) return null;

       if (projectId && data.version !== 3) return null;
       const next = data.version === 3 && projectId
         ? createItemInProject(data, input, projectId)
         : data.version === 3
         ? createProjectItemOperation(data, input)
         : createItemOperation(data, input);
      const created =
        next.items[next.items.length - 1];

      return (await resolve().write(next))
        ? created
        : null;
    },

    updateItem: async (
      id: string,
      patch: VaultItemPatch,
    ): Promise<boolean> => {
      const data = current();
      if (!data || resolve().isBusy()) return false;
      if (!getItemById(data, id)) return false;

       const next = data.version === 3
         ? updateProjectItemOperation(data, id, patch, Date.now())
         : updateItemOperation(data, id, patch, Date.now());

      return resolve().write(next);
    },

    deleteItem: async (
      id: string,
    ): Promise<boolean> => {
      const data = current();
      if (!data || resolve().isBusy()) return false;
      if (!getItemById(data, id)) return false;

       return resolve().write(
         data.version === 3
           ? deleteProjectItemOperation(data, id)
           : deleteItemOperation(data, id),
       );
    },

    toggleFavorite: async (
      id: string,
    ): Promise<boolean> => {
      const data = current();
      if (!data || resolve().isBusy()) return false;
      if (!getItemById(data, id)) return false;

       return resolve().write(
         data.version === 3
           ? toggleProjectItemFavoriteOperation(data, id, Date.now())
           : toggleFavoriteOperation(data, id, Date.now()),
       );
    },

    getProjects: (): Project[] => {
      const data = resolve().read();
      return data?.version === 3 ? getProjectsSelector(data) : [];
    },

    getProjectById: (id: string): Project | undefined => {
      const data = resolve().read();
      return data?.version === 3
        ? getProjectByIdSelector(data, id)
        : undefined;
    },

    createProject: async (input: NewProject): Promise<Project | null> => {
      const data = current();
      if (!data || data.version !== 3 || resolve().isBusy()) return null;
      const next = createProjectOperation(data, input);
      const project = next.projects[next.projects.length - 1];
      return (await resolve().write(next)) ? project : null;
    },

    updateProject: async (
      id: string,
      patch: ProjectPatch,
    ): Promise<boolean> => {
      const data = current();
      if (!data || data.version !== 3 || resolve().isBusy()) return false;
      if (!getProjectByIdSelector(data, id)) return false;
      return resolve().write(updateProjectOperation(data, id, patch, Date.now()));
    },

    archiveProject: async (id: string, archived = true): Promise<boolean> => {
      const data = current();
      if (!data || data.version !== 3 || resolve().isBusy()) return false;
      if (!getProjectByIdSelector(data, id)) return false;
      return resolve().write(archiveProjectOperation(data, id, archived, Date.now()));
    },

    deleteProject: async (id: string): Promise<boolean> => {
      const data = current();
      if (!data || data.version !== 3 || resolve().isBusy()) return false;
      if (!getProjectByIdSelector(data, id)) return false;
      return resolve().write(deleteProjectOperation(data, id));
    },

    addItemToProject: async (projectId: string, itemId: string): Promise<boolean> => {
      const data = current();
      if (!data || data.version !== 3 || resolve().isBusy()) return false;
      return resolve().write(addItemToProjectOperation(data, projectId, itemId));
    },

    removeItemFromProject: async (projectId: string, itemId: string): Promise<boolean> => {
      const data = current();
      if (!data || data.version !== 3 || resolve().isBusy()) return false;
      return resolve().write(removeItemFromProjectOperation(data, projectId, itemId));
    },

    changeProjectItems: async (projectId: string, add: readonly string[], remove: readonly string[] = []): Promise<boolean> => {
      const data = current();
      if (!data || data.version !== 3 || resolve().isBusy()) return false;
      return resolve().write(changeProjectItems(data, projectId, add, remove));
    },

    getProjectItems: (projectId: string): VaultItem[] => {
      const data = resolve().read();
      return data?.version === 3 ? getProjectItemsSelector(data, projectId) : [];
    },

    getItemProjects: (itemId: string): Project[] => {
      const data = resolve().read();
      return data?.version === 3 ? getItemProjectsSelector(data, itemId) : [];
    },

    createItemRelationship: async (
      sourceId: string,
      targetId: string,
      type: ItemRelationshipType,
    ): Promise<ItemRelationship | null> => {
      const data = current();
      if (!data || data.version !== 3 || resolve().isBusy()) return null;
      const next = createItemRelationshipOperation(data, sourceId, targetId, type);
      const relationship = next.relationships[next.relationships.length - 1];
      return (await resolve().write(next)) ? relationship : null;
    },

    removeItemRelationship: async (
      sourceId: string,
      targetId: string,
      type: ItemRelationshipType,
    ): Promise<boolean> => {
      const data = current();
      if (!data || data.version !== 3 || resolve().isBusy()) return false;
      return resolve().write(removeItemRelationshipOperation(data, sourceId, targetId, type));
    },

    getRelatedItems: (itemId: string): VaultItem[] => {
      const data = resolve().read();
      return data?.version === 3 ? getRelatedItemsSelector(data, itemId) : [];
    },

    migrateToV2: async (): Promise<boolean> =>
      resolve().migrateToV2(),

    saveServiceGroup: async (input: NewServiceGroup, id?: string): Promise<boolean> => {
      const data = current();
      if (!data || data.version !== 3 || resolve().isBusy()) return false;
      return resolve().write(saveServiceGroup(data, input, id));
    },
    deleteServiceGroup: async (id: string): Promise<boolean> => {
      const data = current();
      if (!data || data.version !== 3 || resolve().isBusy()) return false;
      return resolve().write(deleteServiceGroup(data, id));
    },
    changeServiceItems: async (groupId: string, add: readonly string[], remove: readonly string[] = []): Promise<boolean> => {
      const data = current();
      if (!data || data.version !== 3 || resolve().isBusy()) return false;
      return resolve().write(changeServiceItems(data, groupId, add, remove));
    },
    transferProjectItem: async (itemId: string, targetId: string, sourceId?: string): Promise<boolean> => {
      const data = current();
      if (!data || data.version !== 3 || resolve().isBusy()) return false;
      return resolve().write(transferProjectItem(data, itemId, targetId, sourceId));
    },
    createRelatedItem: async (input: NewVaultItem, options: RelatedCreation): Promise<VaultItem | null> => {
      const data = current();
      if (!data || data.version !== 3 || resolve().isBusy()) return null;
      const next = createRelatedItem(data, input, options);
      return await resolve().write(next) ? next.items[next.items.length - 1] : null;
    },

    migrateToV3: async (): Promise<boolean> =>
      resolve().migrateToV3 ? resolve().migrateToV3!() : false,
  };
}
