import {
  createItem as createItemOperation,
  deleteItem as deleteItemOperation,
  toggleFavorite as toggleFavoriteOperation,
  updateItem as updateItemOperation,
  type VaultItemPatch,
} from "./operations/operations";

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
  VaultData,
  VaultDataV2,
  VaultItem,
  VaultItemFor,
  VaultItemType,
} from "./schema/types";

export interface VaultControllerDeps {
  read: () => VaultDataV2 | null;
  write: (data: VaultData) => Promise<boolean>;
  canUse: () => boolean;
  isBusy: () => boolean;
  migrateToV2: () => Promise<boolean>;
}

export function createVaultController(
  source: VaultControllerDeps | (() => VaultControllerDeps),
) {
  const resolve = (): VaultControllerDeps =>
    typeof source === "function" ? source() : source;

  function current(): VaultDataV2 | null {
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
    ): Promise<VaultItem | null> => {
      const data = current();
      if (!data || resolve().isBusy()) return null;

      const next = createItemOperation(data, input);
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

      const next = updateItemOperation(
        data,
        id,
        patch,
        Date.now(),
      );

      return resolve().write(next);
    },

    deleteItem: async (
      id: string,
    ): Promise<boolean> => {
      const data = current();
      if (!data || resolve().isBusy()) return false;
      if (!getItemById(data, id)) return false;

      return resolve().write(
        deleteItemOperation(data, id),
      );
    },

    toggleFavorite: async (
      id: string,
    ): Promise<boolean> => {
      const data = current();
      if (!data || resolve().isBusy()) return false;
      if (!getItemById(data, id)) return false;

      return resolve().write(
        toggleFavoriteOperation(
          data,
          id,
          Date.now(),
        ),
      );
    },

    migrateToV2: async (): Promise<boolean> =>
      resolve().migrateToV2(),
  };
}
