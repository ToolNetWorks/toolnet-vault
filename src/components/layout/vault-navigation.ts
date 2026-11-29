import type { VaultItemType } from "@/core/vault/schema/types";
import type { VaultTab } from "./tabs";

export type VaultAction = "create" | "import" | "generate";
export interface NavigationTarget {
  module?: VaultItemType;
  itemId?: string;
  action?: VaultAction;
  returnTab: VaultTab;
}

export function canQuickCreate(type: VaultItemType, schema: number, v2Write: boolean): boolean {
  if (type === "totp") return true;
  return schema === 2 && v2Write;
}
