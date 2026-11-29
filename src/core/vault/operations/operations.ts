import {
  MAX_ITEMS,
} from "../schema/limits";

import type {
  NewVaultItem,
  VaultDataV2,
  VaultItem,
  VaultItemMetadata,
} from "../schema/types";

import {
  randomBytes,
} from "@/core/crypto/random";

import {
  validateVaultData,
  validateVaultItem,
} from "../validation/validate";

export type VaultItemPatch =
  Partial<Omit<VaultItemMetadata, "createdAt">> &
  Record<string, unknown>;

function newId(): string {
  return Array.from(randomBytes(16))
    .map((byte) =>
      byte.toString(16).padStart(2, "0"),
    )
    .join("");
}

function finish(data: VaultDataV2): VaultDataV2 {
  const next: VaultDataV2 = {
    version: 2,
    items: data.items,
  };
  validateVaultData(next);
  return next;
}

export function createItem(
  data: VaultDataV2,
  input: NewVaultItem,
): VaultDataV2 {
  validateVaultData(data);

  if (data.items.length >= MAX_ITEMS) {
    throw new Error("Đã đạt giới hạn mục Vault.");
  }

  const timestamp = Date.now();
  const item: VaultItem = {
    ...input,
    id: newId(),
    createdAt: timestamp,
    updatedAt: timestamp,
  } as VaultItem;

  validateVaultItem(item);

  return finish({
    version: 2,
    items: [...data.items, item],
  });
}

export function updateItem(
  data: VaultDataV2,
  id: string,
  patch: VaultItemPatch,
  updatedAt: number,
): VaultDataV2 {
  validateVaultData(data);

  const index = data.items.findIndex(
    (item) => item.id === id,
  );

  if (index < 0) {
    return finish(data);
  }

  const current = data.items[index];
  const item = {
    ...current,
    ...patch,
    id: current.id,
    type: current.type,
    createdAt: current.createdAt,
    updatedAt,
  } as VaultItem;

  validateVaultItem(item);

  const items = [...data.items];
  items[index] = item;

  return finish({ version: 2, items });
}

export function deleteItem(
  data: VaultDataV2,
  id: string,
): VaultDataV2 {
  validateVaultData(data);
  return finish({
    version: 2,
    items: data.items.filter(
      (item) => item.id !== id,
    ),
  });
}

export function toggleFavorite(
  data: VaultDataV2,
  id: string,
  updatedAt: number,
): VaultDataV2 {
  validateVaultData(data);

  const index = data.items.findIndex(
    (item) => item.id === id,
  );

  if (index < 0) {
    return finish(data);
  }

  const current = data.items[index];
  const items = [...data.items];
  items[index] = {
    ...current,
    favorite: !current.favorite,
    updatedAt,
  } as VaultItem;

  return finish({ version: 2, items });
}

export function upsertTotpAccount(
  data: VaultDataV2,
  account: VaultItem & { type: "totp" },
): VaultDataV2 {
  validateVaultData(data);
  validateVaultItem(account);

  const index = data.items.findIndex(
    (item) => item.id === account.id,
  );

  if (index >= 0 && data.items[index].type !== "totp") {
    throw new Error(
      "ID này đã được dùng cho loại mục khác.",
    );
  }

  if (index < 0 && data.items.length >= MAX_ITEMS) {
    throw new Error("Đã đạt giới hạn tài khoản.");
  }

  const items = [...data.items];
  if (index >= 0) {
    items[index] = account;
  } else {
    items.push(account);
  }

  return finish({ version: 2, items });
}

export function removeTotpAccount(
  data: VaultDataV2,
  id: string,
): VaultDataV2 {
  return deleteItem(data, id);
}
