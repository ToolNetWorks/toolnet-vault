import type { VaultItemType } from "@/core/vault/schema/types";
import type { VaultTab } from "./tabs";

export type VaultAction = "create" | "import" | "generate";
export interface NavigationTarget {
  module?: VaultItemType;
  itemId?: string;
  action?: VaultAction;
  returnTab: VaultTab;
}

export function canQuickCreate(type: VaultItemType, schema: number, v2Write: boolean, v3Write = false): boolean {
  if (type === "totp") return true;
  return schema === 3 ? v3Write : schema === 2 && v2Write;
}
